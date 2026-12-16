/**
 * GET /api/health
 * Verifica conexão com Supabase e configuração do envio de e-mails (Resend).
 */

const { ADMIN_EMAIL, getBrazilNowParts } = require('../lib/constants');
const { getSupabaseClient } = require('../lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  let supabaseConnected = false;
  let dbError = null;

  if (supabaseConfigured) {
    try {
      const supabase = getSupabaseClient();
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

  const p = getBrazilNowParts();
  const serverTimeBrazil = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;

  return res.status(supabaseConnected ? 200 : 503).json({
    ok: supabaseConnected && resendConfigured,
    supabaseConfigured,
    supabaseConnected,
    resendConfigured,
    adminEmail: ADMIN_EMAIL,
    serverTimeBrazil,
    dbError
  });
};
