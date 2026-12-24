/**
 * SIGA - Serviço de Envio de E-mails Reais via Nodemailer (SMTP)
 * Utiliza as variáveis SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS e ADMIN_EMAIL.
 */

const nodemailer = require('nodemailer');
const { ADMIN_EMAIL, SIGA_ROOMS, formatDateTimeBR } = require('./constants');

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatResourcesLabel(resources) {
  if (!resources) return 'Nenhum recurso adicional';
  const list = [];
  if (resources.videoconferencia) list.push('Videoconferência');
  if (resources.gravacao) list.push('Gravação ao vivo');
  if (resources.transmissao) list.push('Transmissão');
  return list.length > 0 ? list.join(', ') : 'Nenhum recurso adicional';
}

function formatDateBR(dateStr) {
  if (!dateStr || !dateStr.includes('-')) return dateStr || '';
  return dateStr.split('-').reverse().join('/');
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = parseInt(process.env.SMTP_PORT || '465', 10);
  const secureEnv = process.env.SMTP_SECURE;
  const secure = secureEnv !== undefined
    ? String(secureEnv).toLowerCase() === 'true'
    : port === 465;

  return { host, port, secure, user, pass };
}

function createTransporter() {
  const cfg = getSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    return null;
  }

  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000
  });
}

async function verifySmtpConnection() {
  const transporter = createTransporter();
  if (!transporter) {
    return {
      configured: false,
      connected: false,
      error: 'Variáveis SMTP_USER e SMTP_PASS não configuradas.'
    };
  }

  try {
    await transporter.verify();
    return { configured: true, connected: true, error: null };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err?.message || 'Falha ao autenticar no servidor SMTP.'
    };
  }
}

function buildAuthorizationEmail(reservation, appUrl) {
  const room = SIGA_ROOMS.find(r => r.id === reservation.room_id) || {
    name: reservation.room_id,
    location: 'Instituto Consenso',
    capacity: reservation.participants
  };

  const approveUrl = `${appUrl}/decisao?token=${encodeURIComponent(reservation.decision_token)}&acao=aprovar`;
  const rejectUrl = `${appUrl}/decisao?token=${encodeURIComponent(reservation.decision_token)}&acao=recusar`;
  const logoUrl = `${appUrl}/assets/logo.png`;
  const resourcesText = formatResourcesLabel(reservation.resources);
  const notesText = reservation.notes && reservation.notes.trim() ? reservation.notes.trim() : 'Sem observações';

  const subject = `[SIGA · ${reservation.protocol}] Solicitação de Reserva: ${reservation.event_name}`;

  const html = `
  <!DOCTYPE html>
  <html lang="pt-BR">
  <head><meta charset="UTF-8"></head>
  <body style="margin:0;padding:24px;background-color:#F1F5F9;font-family:Inter,Arial,Helvetica,sans-serif;color:#1E293B;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
      <tr>
        <td style="background:#151E3B;padding:24px 28px;color:#FFFFFF;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td>
                <img src="${escapeHtml(logoUrl)}" alt="Instituto Consenso" height="40" style="display:block;height:40px;width:auto;">
              </td>
              <td align="right" style="vertical-align:middle;">
                <span style="display:inline-block;background:#F6A723;color:#0E1428;font-weight:800;font-size:11px;padding:5px 12px;border-radius:999px;letter-spacing:0.5px;">
                  AGUARDANDO AUTORIZAÇÃO
                </span>
              </td>
            </tr>
          </table>
          <h1 style="margin:18px 0 4px 0;font-size:20px;font-weight:800;color:#FFFFFF;">
            Nova Solicitação de Reserva de Ambiente
          </h1>
          <p style="margin:0;font-size:13px;color:#CBD5E1;">
            Protocolo: <strong style="color:#F6A723;font-family:monospace;">${escapeHtml(reservation.protocol)}</strong>
          </p>
        </td>
      </tr>

      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 18px 0;font-size:14px;line-height:1.5;color:#334155;">
            Uma nova solicitação de reserva foi registrada no <strong>SIGA</strong> e aguarda sua aprovação ou recusa.
          </p>

          <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:22px;">
            <tr>
              <td style="padding:14px 18px;border-bottom:1px solid #E2E8F0;width:36%;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Evento</td>
              <td style="padding:14px 18px;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A;font-weight:700;">${escapeHtml(reservation.event_name)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Ambiente</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;font-weight:600;">${escapeHtml(room.name)} (${escapeHtml(room.location)})</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Data e Horário</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;font-weight:600;">${escapeHtml(formatDateBR(reservation.reservation_date))} · ${escapeHtml(reservation.start_time)} às ${escapeHtml(reservation.end_time)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Responsável</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">
                <strong>${escapeHtml(reservation.requester_name)}</strong><br>
                <span style="color:#475569;">${escapeHtml(reservation.requester_email)}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Participantes</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(reservation.participants)} pessoas (capacidade máx.: ${escapeHtml(room.capacity)})</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Recursos</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(resourcesText)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Observações</td>
              <td style="padding:12px 18px;font-size:13px;color:#334155;">${escapeHtml(notesText)}</td>
            </tr>
          </table>

          <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:18px;text-align:center;">
            <p style="margin:0 0 14px 0;font-size:13px;color:#92400E;font-weight:600;">
              Utilize os botões abaixo para decidir diretamente (sem necessidade de login):
            </p>
            <table cellpadding="0" cellspacing="0" style="margin:0 auto;">
              <tr>
                <td style="padding:0 6px;">
                  <a href="${escapeHtml(approveUrl)}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:12px 22px;border-radius:10px;">
                    ✓ Aprovar Reserva
                  </a>
                </td>
                <td style="padding:0 6px;">
                  <a href="${escapeHtml(rejectUrl)}" style="display:inline-block;background:#DC2626;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:12px 22px;border-radius:10px;">
                    ✕ Recusar Reserva
                  </a>
                </td>
              </tr>
            </table>
          </div>
        </td>
      </tr>

      <tr>
        <td style="background:#F8FAFC;padding:16px 28px;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
          SIGA – Sistema Integrado de Gestão de Ambientes · Instituto Consenso
        </td>
      </tr>
    </table>
  </body>
  </html>`;

  const text = [
    `SIGA - Nova Solicitação de Reserva (${reservation.protocol})`,
    `Evento: ${reservation.event_name}`,
    `Ambiente: ${room.name} (${room.location})`,
    `Data e Horário: ${formatDateBR(reservation.reservation_date)} das ${reservation.start_time} às ${reservation.end_time}`,
    `Responsável: ${reservation.requester_name} (${reservation.requester_email})`,
    `Participantes: ${reservation.participants}`,
    `Recursos: ${resourcesText}`,
    `Observações: ${notesText}`,
    '',
    `Aprovar reserva: ${approveUrl}`,
    `Recusar reserva: ${rejectUrl}`
  ].join('\n');

  return { to: ADMIN_EMAIL, subject, html, text };
}

function buildDecisionRecordEmail(reservation, appUrl) {
  const room = SIGA_ROOMS.find(r => r.id === reservation.room_id) || {
    name: reservation.room_id,
    location: 'Instituto Consenso'
  };

  const isApproved = reservation.status === 'Aprovada';
  const badgeBg = isApproved ? '#059669' : '#DC2626';
  const badgeText = isApproved ? 'RESERVA APROVADA' : 'RESERVA RECUSADA';
  const logoUrl = `${appUrl}/assets/logo.png`;
  const resourcesText = formatResourcesLabel(reservation.resources);
  const notesText = reservation.notes && reservation.notes.trim() ? reservation.notes.trim() : 'Sem observações';

  const subject = `[SIGA · ${reservation.protocol}] Decisão Registrada: ${reservation.status} - ${reservation.event_name}`;

  const html = `
  <!DOCTYPE html>
  <html lang="pt-BR">
  <head><meta charset="UTF-8"></head>
  <body style="margin:0;padding:24px;background-color:#F1F5F9;font-family:Inter,Arial,Helvetica,sans-serif;color:#1E293B;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
      <tr>
        <td style="background:#151E3B;padding:24px 28px;color:#FFFFFF;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td>
                <img src="${escapeHtml(logoUrl)}" alt="Instituto Consenso" height="40" style="display:block;height:40px;width:auto;">
              </td>
              <td align="right" style="vertical-align:middle;">
                <span style="display:inline-block;background:${badgeBg};color:#FFFFFF;font-weight:800;font-size:11px;padding:5px 12px;border-radius:999px;letter-spacing:0.5px;">
                  ${badgeText}
                </span>
              </td>
            </tr>
          </table>
          <h1 style="margin:18px 0 4px 0;font-size:20px;font-weight:800;color:#FFFFFF;">
            Registro Oficial de Decisão
          </h1>
          <p style="margin:0;font-size:13px;color:#CBD5E1;">
            Protocolo: <strong style="color:#F6A723;font-family:monospace;">${escapeHtml(reservation.protocol)}</strong>
          </p>
        </td>
      </tr>

      <tr>
        <td style="padding:28px;">
          <div style="background:${isApproved ? '#ECFDF5' : '#FEF2F2'};border:1px solid ${isApproved ? '#A7F3D0' : '#FECACA'};border-radius:12px;padding:16px;margin-bottom:20px;">
            <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:${isApproved ? '#065F46' : '#991B1B'};">
              Resultado: ${escapeHtml(reservation.status)}
            </p>
            <p style="margin:0;font-size:12px;color:${isApproved ? '#047857' : '#B91C1C'};">
              Decidido por <strong>${escapeHtml(reservation.decided_by || ADMIN_EMAIL)}</strong> em <strong>${escapeHtml(formatDateTimeBR(reservation.decided_at))}</strong>.
            </p>
            ${!isApproved && reservation.rejection_reason ? `
              <p style="margin:10px 0 0 0;font-size:12px;color:#7F1D1D;background:#FFFFFF;padding:10px 12px;border-radius:8px;border:1px solid #FECACA;">
                <strong>Motivo da recusa:</strong> ${escapeHtml(reservation.rejection_reason)}
              </p>
            ` : ''}
          </div>

          <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;width:36%;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Evento</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;font-weight:700;">${escapeHtml(reservation.event_name)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Ambiente</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(room.name)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Data e Horário</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(formatDateBR(reservation.reservation_date))} · ${escapeHtml(reservation.start_time)} às ${escapeHtml(reservation.end_time)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Responsável</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(reservation.requester_name)} (${escapeHtml(reservation.requester_email)})</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Participantes</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(reservation.participants)} pessoas</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Recursos</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(resourcesText)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Observações</td>
              <td style="padding:12px 18px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">${escapeHtml(notesText)}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;color:#64748B;font-weight:700;text-transform:uppercase;">Solicitado em</td>
              <td style="padding:12px 18px;font-size:13px;color:#334155;">${escapeHtml(formatDateTimeBR(reservation.created_at))}</td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="background:#F8FAFC;padding:16px 28px;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
          SIGA – Sistema Integrado de Gestão de Ambientes · Instituto Consenso
        </td>
      </tr>
    </table>
  </body>
  </html>`;

  const text = [
    `SIGA - Registro de Decisão (${reservation.protocol})`,
    `Resultado: ${reservation.status}`,
    `Decidido por: ${reservation.decided_by || ADMIN_EMAIL} em ${formatDateTimeBR(reservation.decided_at)}`,
    !isApproved && reservation.rejection_reason ? `Motivo da recusa: ${reservation.rejection_reason}` : null,
    `Evento: ${reservation.event_name}`,
    `Ambiente: ${room.name}`,
    `Data e Horário: ${formatDateBR(reservation.reservation_date)} das ${reservation.start_time} às ${reservation.end_time}`,
    `Responsável: ${reservation.requester_name} (${reservation.requester_email})`,
    `Participantes: ${reservation.participants}`,
    `Recursos: ${resourcesText}`,
    `Observações: ${notesText}`,
    `Solicitado em: ${formatDateTimeBR(reservation.created_at)}`
  ].filter(Boolean).join('\n');

  return { to: ADMIN_EMAIL, subject, html, text };
}

async function sendWithRetry(payload, maxAttempts = 3) {
  const transporter = createTransporter();
  if (!transporter) {
    return {
      ok: false,
      attempts: 0,
      error: 'Variáveis SMTP_USER e SMTP_PASS não configuradas na Vercel.'
    };
  }

  const smtpUser = (process.env.SMTP_USER || '').trim();
  const from = (process.env.EMAIL_FROM || `SIGA Instituto Consenso <${smtpUser}>`).trim();
  let lastError = 'Erro desconhecido ao enviar e-mail via SMTP.';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const info = await transporter.sendMail({
        from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text
      });

      return {
        ok: true,
        attempts: attempt,
        messageId: info?.messageId || null
      };
    } catch (err) {
      lastError = err?.message || String(err);
    }

    if (attempt < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 400 * attempt));
    }
  }

  return { ok: false, attempts: maxAttempts, error: lastError };
}

module.exports = {
  verifySmtpConnection,
  buildAuthorizationEmail,
  buildDecisionRecordEmail,
  sendWithRetry
};
