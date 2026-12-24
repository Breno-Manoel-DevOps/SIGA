/**
 * GET /api/health
 * Verifica conexão com Supabase e autenticação SMTP (Nodemailer).
 */

const { ADMIN_EMAIL, getBrazilNowParts } = require('../lib/constants');
const { getSupabaseClient } = require('../lib/supabase');
const { verifySmtpConnection } = require('../lib/email');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  let supabaseConnected = false;
  let supabaseHost = null;
  let dbError = null;

  if (supabaseConfigured) {
    try {
      const supabase = getSupabaseClient();
      try {
        supabaseHost = new URL((process.env.SUPABASE_URL || '').trim()).hostname;
      } catch (e) {}
      const { error } = await supabase.from('reservations').select('id').limit(1);
      if (error) {
        dbError = error.message;
      } else {
        supabaseConnected = true;
      }
    } catch (err) {
      dbError = err.message;
    }
  }

  const smtpCheck = await verifySmtpConnection();

  const p = getBrazilNowParts();
  const serverTimeBrazil = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;

  return res.status(supabaseConnected ? 200 : 503).json({
    ok: supabaseConnected && smtpCheck.connected,
    supabaseConfigured,
    supabaseConnected,
    supabaseHost,
    smtpConfigured: smtpCheck.configured,
    smtpConnected: smtpCheck.connected,
    smtpError: smtpCheck.error,
    smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtpUser: process.env.SMTP_USER || null,
    adminEmail: ADMIN_EMAIL,
    serverTimeBrazil,
    dbError
  });
};
