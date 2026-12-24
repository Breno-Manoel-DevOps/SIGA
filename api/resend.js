/**
 * POST /api/resend
 * Reenvia manualmente a notificação de autorização via SMTP para o e-mail administrativo configurado.
 */

const { ADMIN_EMAIL, mapRowToPublic, resolveAppUrl } = require('../lib/constants');
const { getSupabaseClient } = require('../lib/supabase');
const { buildAuthorizationEmail, sendWithRetry } = require('../lib/email');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const supabase = getSupabaseClient();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const protocol = typeof body.protocol === 'string' ? body.protocol.trim().toUpperCase() : '';

    if (!protocol) {
      return res.status(400).json({ error: 'Informe o protocolo da reserva.' });
    }

    const { data: row, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('protocol', protocol)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Erro ao consultar reserva.' });
    }

    if (!row) {
      return res.status(404).json({ error: 'Reserva não encontrada.' });
    }

    if (row.status !== 'Pendente') {
      return res.status(400).json({ error: `Esta reserva já está com status "${row.status}".` });
    }

    const appUrl = resolveAppUrl(req);
    const emailPayload = buildAuthorizationEmail(row, appUrl);
    const emailResult = await sendWithRetry(emailPayload, 3);

    const { data: updatedRow } = await supabase
      .from('reservations')
      .update({
        email_status: emailResult.ok ? 'Enviado' : 'Falhou',
        email_attempts: (row.email_attempts || 0) + emailResult.attempts,
        email_error: emailResult.ok ? null : emailResult.error,
        email_sent_at: emailResult.ok ? new Date().toISOString() : row.email_sent_at
      })
      .eq('id', row.id)
      .select('*')
      .single();

    if (!emailResult.ok) {
      return res.status(502).json({
        ok: false,
        error: 'Não foi possível enviar o e-mail no momento. Verifique as configurações de envio.',
        details: emailResult.error,
        reservation: mapRowToPublic(updatedRow || row)
      });
    }

    return res.status(200).json({
      ok: true,
      adminEmail: ADMIN_EMAIL,
      message: `E-mail de solicitação reenviado com sucesso para ${ADMIN_EMAIL}.`,
      reservation: mapRowToPublic(updatedRow || row)
    });
  } catch (err) {
    console.error('Erro no POST /api/resend:', err);
    return res.status(500).json({ error: 'Erro interno ao reenviar notificação.' });
  }
};
