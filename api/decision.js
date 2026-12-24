/**
 * /api/decision
 * GET  -> Valida token de decisão e retorna os dados da reserva sem alterar estado
 * POST -> Aprova ou recusa a reserva atomicamente e envia e-mail de registro para Contato@institutoconsenso.org.br
 */

const {
  ADMIN_EMAIL,
  SIGA_MESSAGES,
  getBrazilEpochMs,
  parseDateTimeAsBrazilEpochMs,
  formatDateTimeBR,
  mapRowToAdminView,
  resolveAppUrl
} = require('../lib/constants');
const { getSupabaseClient } = require('../lib/supabase');
const { buildDecisionRecordEmail, sendWithRetry } = require('../lib/email');

module.exports = async function handler(req, res) {
  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  if (req.method === 'GET') {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      if (!token) {
        return res.status(400).json({ errorCode: 'INVALID_TOKEN', error: SIGA_MESSAGES.MSG21 });
      }

      const { data: row, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('decision_token', token)
        .maybeSingle();

      if (error) {
        console.error('Erro ao validar token:', error);
        return res.status(500).json({ error: 'Erro ao consultar solicitação.' });
      }

      if (!row) {
        return res.status(404).json({ errorCode: 'INVALID_TOKEN', error: SIGA_MESSAGES.MSG21 });
      }

      // Verifica expiração automática caso o horário de início já tenha passado
      if (row.status === 'Pendente') {
        const startEpoch = parseDateTimeAsBrazilEpochMs(row.reservation_date, row.start_time);
        const nowEpoch = getBrazilEpochMs();
        if (startEpoch !== null && startEpoch < nowEpoch) {
          const { data: expiredRow } = await supabase
            .from('reservations')
            .update({
              status: 'Expirada',
              decided_at: new Date().toISOString(),
              notes: row.notes
                ? `${row.notes} [Expirada automaticamente: horário de início ultrapassado]`
                : '[Expirada automaticamente: horário de início ultrapassado]'
            })
            .eq('id', row.id)
            .eq('status', 'Pendente')
            .select('*')
            .single();

          return res.status(410).json({
            errorCode: 'EXPIRED',
            error: SIGA_MESSAGES.MSG22,
            reservation: mapRowToAdminView(expiredRow || row)
          });
        }
      }

      if (row.status === 'Expirada') {
        return res.status(410).json({
          errorCode: 'EXPIRED',
          error: SIGA_MESSAGES.MSG22,
          reservation: mapRowToAdminView(row)
        });
      }

      if (row.status !== 'Pendente') {
        return res.status(200).json({
          alreadyDecided: true,
          message: SIGA_MESSAGES.MSG20(row.decided_by || ADMIN_EMAIL, formatDateTimeBR(row.decided_at)),
          reservation: mapRowToAdminView(row)
        });
      }

      return res.status(200).json({
        alreadyDecided: false,
        adminEmail: ADMIN_EMAIL,
        reservation: mapRowToAdminView(row)
      });
    } catch (err) {
      console.error('Erro inesperado no GET /api/decision:', err);
      return res.status(500).json({ error: 'Erro ao carregar solicitação.' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
      const rejectionReason = typeof body.rejectionReason === 'string' ? body.rejectionReason.trim() : '';
      const decidedBy = typeof body.decidedBy === 'string' ? body.decidedBy.trim().slice(0, 120) : '';

      if (!token) {
        return res.status(400).json({ errorCode: 'INVALID_TOKEN', error: SIGA_MESSAGES.MSG21 });
      }

      if (action === 'recusar' && !rejectionReason) {
        return res.status(400).json({ errorCode: 'MISSING_REASON', error: SIGA_MESSAGES.MSG19 });
      }

      const { data: rpcResult, error: rpcError } = await supabase.rpc('decide_reservation_atomic', {
        p_token: token,
        p_action: action,
        p_decided_by: decidedBy || `Administração (${ADMIN_EMAIL})`,
        p_rejection_reason: rejectionReason || null
      });

      if (rpcError) {
        console.error('Erro RPC decide_reservation_atomic:', rpcError);
        return res.status(500).json({ error: 'Não foi possível registrar a decisão.' });
      }

      if (rpcResult?.error_code === 'INVALID_TOKEN') {
        return res.status(404).json({ errorCode: 'INVALID_TOKEN', error: SIGA_MESSAGES.MSG21 });
      }

      if (rpcResult?.error_code === 'EXPIRED') {
        return res.status(410).json({
          errorCode: 'EXPIRED',
          error: SIGA_MESSAGES.MSG22,
          reservation: mapRowToAdminView(rpcResult.reservation)
        });
      }

      if (rpcResult?.error_code === 'MISSING_REASON') {
        return res.status(400).json({ errorCode: 'MISSING_REASON', error: SIGA_MESSAGES.MSG19 });
      }

      if (rpcResult?.error_code === 'INVALID_ACTION') {
        return res.status(400).json({ errorCode: 'INVALID_ACTION', error: 'Ação inválida.' });
      }

      if (rpcResult?.error_code === 'ALREADY_DECIDED') {
        const existing = rpcResult.reservation;
        return res.status(409).json({
          errorCode: 'ALREADY_DECIDED',
          error: SIGA_MESSAGES.MSG20(existing?.decided_by || ADMIN_EMAIL, formatDateTimeBR(existing?.decided_at)),
          reservation: mapRowToAdminView(existing)
        });
      }

      let decidedRow = rpcResult?.reservation;
      if (!decidedRow) {
        return res.status(500).json({ error: 'Erro ao confirmar decisão.' });
      }

      // Envia e-mail de registro da decisão para Contato@institutoconsenso.org.br
      const appUrl = resolveAppUrl(req);
      const emailPayload = buildDecisionRecordEmail(decidedRow, appUrl);
      const emailResult = await sendWithRetry(emailPayload, 3);

      const { data: updatedRow } = await supabase
        .from('reservations')
        .update({
          decision_email_status: emailResult.ok ? 'Enviado' : 'Falhou',
          decision_email_error: emailResult.ok ? null : emailResult.error,
          decision_email_sent_at: emailResult.ok ? new Date().toISOString() : null
        })
        .eq('id', decidedRow.id)
        .select('*')
        .single();

      if (updatedRow) {
        decidedRow = updatedRow;
      }

      const outcomeMessage = decidedRow.status === 'Aprovada'
        ? SIGA_MESSAGES.MSG17(decidedRow.protocol)
        : SIGA_MESSAGES.MSG18(decidedRow.protocol);

      return res.status(200).json({
        ok: true,
        adminEmail: ADMIN_EMAIL,
        decisionEmailSent: emailResult.ok,
        decisionEmailError: emailResult.ok ? null : emailResult.error,
        message: outcomeMessage,
        warning: emailResult.ok ? null : SIGA_MESSAGES.MSG23,
        reservation: mapRowToAdminView(decidedRow)
      });
    } catch (err) {
      console.error('Erro inesperado no POST /api/decision:', err);
      return res.status(500).json({ error: 'Erro interno ao registrar decisão.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
};
