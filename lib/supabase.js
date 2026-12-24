/**
 * SIGA - Cliente Supabase (Service Role para acesso seguro no servidor)
 */

const { createClient } = require('@supabase/supabase-js');

let cachedClient = null;
let cachedSignature = '';

function normalizeSupabaseUrl(rawUrl) {
  const cleaned = (rawUrl || '').trim().replace(/^["']|["']$/g, '');
  if (!cleaned) {
    throw new Error('Variável SUPABASE_URL não configurada.');
  }

  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch (e) {
    throw new Error('SUPABASE_URL inválida. Deve ser a Project URL no formato https://seu-id.supabase.co');
  }

  if (parsed.hostname === 'supabase.com' || parsed.hostname.endsWith('.supabase.com')) {
    const match = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
    const suggestion = match ? `https://${match[1]}.supabase.co` : 'https://seu-id.supabase.co';
    throw new Error(`Você colou a URL do painel (${parsed.hostname}). Use a Project URL da API: ${suggestion}`);
  }

  return parsed.origin;
}

function getSupabaseClient() {
  const rawUrl = process.env.SUPABASE_URL;
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/^["']|["']$/g, '');

  if (!rawUrl || !key) {
    throw new Error('Variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY não configuradas.');
  }

  const url = normalizeSupabaseUrl(rawUrl);
  const signature = `${url}|${key.slice(0, 12)}`;

  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  cachedSignature = signature;

  return cachedClient;
}

module.exports = {
  getSupabaseClient,
  normalizeSupabaseUrl
};
