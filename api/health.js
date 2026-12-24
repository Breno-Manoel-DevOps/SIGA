/**
 * GET /api/health
 * Verifica conexão com Supabase e autenticação SMTP (Nodemailer).
 */

const { ADMIN_EMAIL, getBrazilNowParts } = require('../lib/constants');
const { getSupabaseClient, normalizeSupabaseUrl } = require('../lib/supabase');
const { verifySmtpConnection } = require('../lib/email');

function detectSupabaseKeyType(rawKey) {
  const key = (rawKey || '').trim().replace(/^["']|["']$/g, '');
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'publishable (INCORRETA: use a Secret / service_role)';
  if (key.startsWith('sb_secret_')) return 'secret';

  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      if (payload && payload.role) {
        return payload.role === 'anon'
          ? 'anon (INCORRETA: use a service_role)'
          : payload.role;
      }
    } catch (e) {}
  }

  return 'unknown';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const supabaseKeyType = detectSupabaseKeyType(process.env.SUPABASE_SERVICE_ROLE_KEY);
  let supabaseConnected = false;
  let supabaseHost = null;
  let dbError = null;

  if (supabaseConfigured) {
    try {
      const normalizedUrl = normalizeSupabaseUrl(process.env.SUPABASE_URL);
      supabaseHost = new URL(normalizedUrl).hostname;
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

  const smtpCheck = await verifySmtpConnection();

  const p = getBrazilNowParts();
  const serverTimeBrazil = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;

  return res.status(supabaseConnected ? 200 : 503).json({
    ok: supabaseConnected && smtpCheck.connected,
    supabaseConfigured,
    supabaseConnected,
    supabaseHost,
    supabaseKeyType,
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
