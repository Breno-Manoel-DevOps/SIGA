/**
 * SIGA - Constantes institucionais e mapeadores do Backend
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || process.env.SMTP_USER || 'Contato@institutoconsenso.org.br';

const SIGA_ROOMS = [
  {
    id: 'sala-1',
    name: 'Sala 1',
    category: 'Reunião Executiva',
    capacity: 20,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    location: 'Ala Norte - 1º Andar',
    resources: { videoconferencia: true, gravacao: false, transmissao: false }
  },
  {
    id: 'sala-2',
    name: 'Sala 2',
    category: 'Alinhamento & Comitês',
    capacity: 10,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    location: 'Ala Norte - 1º Andar',
    resources: { videoconferencia: true, gravacao: false, transmissao: false }
  },
  {
    id: 'sala-3',
    name: 'Sala 3',
    category: 'Grupos de Estudo & Atendimento',
    capacity: 5,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    location: 'Ala Sul - Térreo',
    resources: { videoconferencia: true, gravacao: false, transmissao: false }
  },
  {
    id: 'sala-4',
    name: 'Sala 4',
    category: 'Trabalho Focado & Atendimento',
    capacity: 5,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    location: 'Ala Sul - Térreo',
    resources: { videoconferencia: false, gravacao: false, transmissao: false }
  },
  {
    id: 'sala-podcast',
    name: 'Sala de Podcast',
    category: 'Estúdio de Produção de Mídia',
    capacity: 4,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    location: 'Subsolo Multimídia',
    resources: { videoconferencia: false, gravacao: false, transmissao: false }
  },
  {
    id: 'auditorio',
    name: 'Auditório',
    category: 'Eventos Solenes & Simpósios',
    capacity: 70,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    location: 'Bloco Central - Térreo',
    resources: { videoconferencia: true, gravacao: true, transmissao: true }
  },
  {
    id: 'varanda-externa',
    name: 'Varanda Externa',
    category: 'Convivência & Networking',
    capacity: 70,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    location: 'Área Externa - Jardim',
    resources: { videoconferencia: false, gravacao: false, transmissao: false }
  }
];

const SIGA_MESSAGES = {
  MSG01: 'Não foi possível carregar o calendário. Tente novamente.',
  MSG02: 'Nenhuma reserva neste dia. Todos os ambientes estão livres.',
  MSG03: 'Não foi possível carregar os ambientes. Tente novamente.',
  MSG04: 'Por favor, preencha todos os campos obrigatórios.',
  MSG05: 'A data e o horário da reserva não podem estar no passado.',
  MSG06: 'O horário de fim deve ser posterior ao horário de início.',
  MSG07: 'As reservas devem ocorrer entre 07:00 e 23:59.',
  MSG08: 'Para as Salas 1, 2, 3 e 4, a reserva deve ser feita com no mínimo 30 minutos de antecedência.',
  MSG09: 'Para o Auditório, a Varanda Externa e a Sala de Podcast, a reserva deve ser feita com no mínimo 24 horas de antecedência.',
  MSG10: 'O ambiente já está reservado neste período. Escolha outro horário.',
  MSG11: (roomName, max) => `O ambiente ${roomName} comporta no máximo ${max} pessoas.`,
  MSG12: (resource, roomName) => `O recurso "${resource}" não está disponível no ambiente ${roomName}.`,
  MSG13: 'Informe um e-mail válido.',
  MSG14: (protocol) => `Solicitação registrada! Protocolo ${protocol}. Aguarde a liberação pela administração e acompanhe a situação no calendário.`,
  MSG15: 'Solicitação registrada, mas o e-mail de autorização não pôde ser enviado automaticamente. Você pode tentar reenviar.',
  MSG16: 'Não foi possível registrar a solicitação. Tente novamente.',
  MSG17: (protocol) => `Reserva ${protocol} aprovada com sucesso.`,
  MSG18: (protocol) => `Reserva ${protocol} recusada. O horário foi liberado.`,
  MSG19: 'Informe o motivo da recusa.',
  MSG20: (adminName, dateTime) => `Esta solicitação já foi analisada por ${adminName} em ${dateTime}.`,
  MSG21: 'Link inválido.',
  MSG22: 'Esta solicitação expirou, pois o horário de início já passou.',
  MSG23: 'Decisão registrada, mas o e-mail de confirmação não pôde ser enviado.'
};

function getBrazilNowParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const p of formatter.formatToParts(date)) {
    if (p.type !== 'literal') {
      parts[p.type] = parseInt(p.value, 10);
    }
  }
  // Intl com hour12: false pode retornar 24 à meia-noite em algumas engines
  if (parts.hour === 24) parts.hour = 0;
  return parts;
}

function getBrazilEpochMs(date = new Date()) {
  const p = getBrazilNowParts(date);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

function getBrazilDateString(date = new Date()) {
  const p = getBrazilNowParts(date);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function parseDateTimeAsBrazilEpochMs(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!dateMatch || !timeMatch) return null;
  const [, y, m, d] = dateMatch.map(Number);
  const [, hh, mm] = timeMatch.map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt.getTime();
}

function formatDateTimeBR(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [user, domain] = email.split('@');
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}***@${domain}`;
}

function mapRowToPublic(row) {
  if (!row) return null;
  return {
    protocol: row.protocol,
    roomId: row.room_id,
    eventName: row.event_name,
    date: row.reservation_date,
    startTime: row.start_time,
    endTime: row.end_time,
    participants: row.participants,
    resources: row.resources || { videoconferencia: false, gravacao: false, transmissao: false },
    requesterName: row.requester_name,
    requesterEmailMasked: maskEmail(row.requester_email),
    notes: row.notes || '',
    status: row.status,
    createdAt: row.created_at,
    decidedBy: row.decided_by || null,
    decidedAt: row.decided_at || null,
    rejectionReason: row.rejection_reason || null,
    emailStatus: row.email_status || 'Pendente'
  };
}

function mapRowToAdminView(row) {
  if (!row) return null;
  return {
    ...mapRowToPublic(row),
    requesterEmail: row.requester_email
  };
}

function resolveAppUrl(req) {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || process.env.VERCEL_URL || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

module.exports = {
  ADMIN_EMAIL,
  SIGA_ROOMS,
  SIGA_MESSAGES,
  getBrazilNowParts,
  getBrazilEpochMs,
  getBrazilDateString,
  parseDateTimeAsBrazilEpochMs,
  formatDateTimeBR,
  mapRowToPublic,
  mapRowToAdminView,
  resolveAppUrl
};
