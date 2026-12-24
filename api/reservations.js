/**
 * /api/reservations
 * GET  -> Lista reservas públicas (ou consulta por ?protocol=SIGA-AAAA-NNN)
 * POST -> Valida regras de negócio, grava atomicamente no Supabase e envia e-mail via SMTP
 */

const crypto = require('crypto');
const {
  ADMIN_EMAIL,
  SIGA_MESSAGES,
  getBrazilEpochMs,
  parseDateTimeAsBrazilEpochMs,
  mapRowToPublic,
  resolveAppUrl
} = require('../lib/constants');
const { validateReservationPayload } = require('../lib/rules');
const { getSupabaseClient } = require('../lib/supabase');
const { buildAuthorizationEmail, sendWithRetry } = require('../lib/email');

async function expireStalePendingReservations(supabase, rows) {
  const nowEpoch = getBrazilEpochMs();
  const staleIds = [];

  for (const row of rows) {
    if (row.status === 'Pendente') {
      const startEpoch = parseDateTimeAsBrazilEpochMs(row.reservation_date, row.start_time);
      if (startEpoch !== null && startEpoch < nowEpoch) {
        staleIds.push(row.id);
        row.status = 'Expirada';
      }
    }
  }

  if (staleIds.length > 0) {
    await supabase
      .from('reservations')
      .update({
        status: 'Expirada',
        decided_at: new Date().toISOString()
      })
      .in('id', staleIds)
      .eq('status', 'Pendente');
  }
}

module.exports = async function handler(req, res) {
  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  if (req.method === 'GET') {
    try {
      const protocol = typeof req.query.protocol === 'string' ? req.query.protocol.trim().toUpperCase() : '';

      if (protocol) {
        const { data, error } = await supabase
          .from('reservations')
          .select('*')
          .eq('protocol', protocol)
          .maybeSingle();

        if (error) {
          console.error('Erro ao buscar protocolo:', error);
          return res.status(500).json({ error: 'Erro ao consultar protocolo.' });
        }

        if (!data) {
          return res.status(404).json({ error: 'Protocolo não encontrado.' });
        }

        await expireStalePendingReservations(supabase, [data]);
        return res.status(200).json({ reservation: mapRowToPublic(data) });
      }

      let query = supabase
        .from('reservations')
        .select('*')
        .order('reservation_date', { ascending: true })
        .order('start_time', { ascending: true });

      if (typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) {
        query = query.eq('reservation_date', req.query.date);
      } else if (typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)) {
        const [y, m] = req.query.month.split('-').map(Number);
        const startDate = `${req.query.month}-01`;
        const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const endDate = `${req.query.month}-${String(lastDay).padStart(2, '0')}`;
        query = query.gte('reservation_date', startDate).lte('reservation_date', endDate);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Erro ao listar reservas:', error);
        return res.status(500).json({
          error: SIGA_MESSAGES.MSG01,
          details: error.message
        });
      }

      const rows = data || [];
      await expireStalePendingReservations(supabase, rows);

      return res.status(200).json({
        reservations: rows.map(mapRowToPublic),
        adminEmail: ADMIN_EMAIL,
        serverNowIso: new Date().toISOString()
      });
    } catch (err) {
      console.error('Erro inesperado no GET /api/reservations:', err);
      return res.status(500).json({ error: SIGA_MESSAGES.MSG01 });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const validation = validateReservationPayload(body);

      if (!validation.valid) {
        return res.status(400).json({
          error: validation.error,
          field: validation.field || null
        });
      }

      const d = validation.data;
      const decisionToken = crypto.randomBytes(32).toString('hex');

      const { data: rpcResult, error: rpcError } = await supabase.rpc('create_reservation_atomic', {
        p_room_id: d.roomId,
        p_event_name: d.eventName,
        p_reservation_date: d.date,
        p_start_time: d.startTime,
        p_end_time: d.endTime,
        p_participants: d.participants,
        p_resources: d.resources,
        p_requester_name: d.requesterName,
        p_requester_email: d.requesterEmail,
        p_notes: d.notes,
        p_decision_token: decisionToken,
        p_protocol_year: validation.protocolYear
      });

      if (rpcError) {
        console.error('Erro RPC create_reservation_atomic:', rpcError);
        return res.status(500).json({
          error: SIGA_MESSAGES.MSG16,
          details: rpcError.message
        });
      }

      if (rpcResult?.conflict) {
        return res.status(409).json({
          error: SIGA_MESSAGES.MSG10,
          details: `Conflito com "${rpcResult.conflicting_event}" (${rpcResult.conflicting_start} às ${rpcResult.conflicting_end} - ${rpcResult.conflicting_status})`
        });
      }

      let createdRow = rpcResult?.reservation;
      if (!createdRow) {
        return res.status(500).json({ error: SIGA_MESSAGES.MSG16 });
      }

      // Envia e-mail real de solicitação para Contato@institutoconsenso.org.br
      const appUrl = resolveAppUrl(req);
      const emailPayload = buildAuthorizationEmail(createdRow, appUrl);
      const emailResult = await sendWithRetry(emailPayload, 3);

      const emailUpdate = {
        email_status: emailResult.ok ? 'Enviado' : 'Falhou',
        email_attempts: emailResult.attempts,
        email_error: emailResult.ok ? null : emailResult.error,
        email_sent_at: emailResult.ok ? new Date().toISOString() : null
      };

      const { data: updatedRow } = await supabase
        .from('reservations')
        .update(emailUpdate)
        .eq('id', createdRow.id)
        .select('*')
        .single();

      if (updatedRow) {
        createdRow = updatedRow;
      }

      return res.status(201).json({
        reservation: mapRowToPublic(createdRow),
        adminEmail: ADMIN_EMAIL,
        emailSent: emailResult.ok,
        emailError: emailResult.ok ? null : emailResult.error,
        message: emailResult.ok
          ? SIGA_MESSAGES.MSG14(createdRow.protocol)
          : SIGA_MESSAGES.MSG15
      });
    } catch (err) {
      console.error('Erro inesperado no POST /api/reservations:', err);
      return res.status(500).json({ error: SIGA_MESSAGES.MSG16 });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
};
