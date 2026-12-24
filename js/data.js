/**
 * SIGA - Sistema Integrado de Gestão de Ambientes
 * Estruturas de Dados, Mensagens e Cliente da API de Produção
 * Instituto Consenso - Convergência em Saúde
 */

let SIGA_APPROVER_EMAIL = 'Administração do Sistema';

const SIGA_ROOMS = [
  {
    id: 'sala-1',
    name: 'Sala 1',
    category: 'Reunião Executiva',
    capacity: 20,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    resources: {
      videoconferencia: true,
      gravacao: false,
      transmissao: false
    },
    description: 'Espaço executivo climatizado com mesa de conferência, monitor e sistema de áudio.',
    location: 'Ala Norte - 1º Andar',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  {
    id: 'sala-2',
    name: 'Sala 2',
    category: 'Alinhamento & Comitês',
    capacity: 10,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    resources: {
      videoconferencia: true,
      gravacao: false,
      transmissao: false
    },
    description: 'Sala planejada para reuniões departamentais, bancas e comitês de projetos.',
    location: 'Ala Norte - 1º Andar',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200'
  },
  {
    id: 'sala-3',
    name: 'Sala 3',
    category: 'Grupos de Estudo & Atendimento',
    capacity: 5,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    resources: {
      videoconferencia: true,
      gravacao: false,
      transmissao: false
    },
    description: 'Ambiente dinâmico para reuniões rápidas, atendimentos individuais e tutorias.',
    location: 'Ala Sul - Térreo',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  {
    id: 'sala-4',
    name: 'Sala 4',
    category: 'Trabalho Focado & Atendimento',
    capacity: 5,
    minNoticeMinutes: 30,
    minNoticeLabel: '30 minutos',
    resources: {
      videoconferencia: false,
      gravacao: false,
      transmissao: false
    },
    description: 'Sala de trabalho focado e atendimento direto, com mesa de trabalho e isolamento acústico leve.',
    location: 'Ala Sul - Térreo',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200'
  },
  {
    id: 'sala-podcast',
    name: 'Sala de Podcast',
    category: 'Estúdio de Produção de Mídia',
    capacity: 4,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    resources: {
      videoconferencia: false,
      gravacao: false,
      transmissao: false
    },
    description: 'Estúdio com revestimento acústico profissional, 4 microfones direcionais e fones de monitoramento.',
    location: 'Subsolo Multimídia',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200'
  },
  {
    id: 'auditorio',
    name: 'Auditório',
    category: 'Eventos Solenes & Simpósios',
    capacity: 70,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    resources: {
      videoconferencia: true,
      gravacao: true,
      transmissao: true
    },
    description: 'Auditório master com poltronas ergonômicas, palco, cabine técnica e sistema completo de transmissão.',
    location: 'Bloco Central - Térreo',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  {
    id: 'varanda-externa',
    name: 'Varanda Externa',
    category: 'Convivência & Networking',
    capacity: 70,
    minNoticeMinutes: 1440,
    minNoticeLabel: '24 horas',
    resources: {
      videoconferencia: false,
      gravacao: false,
      transmissao: false
    },
    description: 'Espaço arejado ao ar livre, integrado ao jardim do Instituto, ideal para coffee breaks e recepções.',
    location: 'Área Externa - Jardim',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200'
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
  MSG15: 'Solicitação registrada, mas o e-mail para a administração não pôde ser enviado. Você pode tentar reenviar.',
  MSG16: 'Não foi possível registrar a solicitação. Tente novamente.',
  MSG17: (protocol) => `Reserva ${protocol} aprovada com sucesso.`,
  MSG18: (protocol) => `Reserva ${protocol} recusada. O horário foi liberado.`,
  MSG19: 'Informe o motivo da recusa.',
  MSG20: (adminName, dateTime) => `Esta solicitação já foi analisada por ${adminName} em ${dateTime}.`,
  MSG21: 'Link inválido.',
  MSG22: 'Esta solicitação expirou, pois o horário de início já passou.',
  MSG23: 'Decisão registrada, mas o e-mail de confirmação não pôde ser enviado.'
};

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class SigaStore {
  constructor() {
    this.reservations = [];
    this.loaded = false;
    this.loadError = null;
  }

  getBrazilNowParts(date = new Date()) {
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
    if (parts.hour === 24) parts.hour = 0;
    return parts;
  }

  getNow() {
    const p = this.getBrazilNowParts(new Date());
    return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }

  getBrazilDateString(date = new Date()) {
    const p = this.getBrazilNowParts(date);
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  }

  getBrazilEpochMs(date = new Date()) {
    const p = this.getBrazilNowParts(date);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }

  getReservations() {
    return this.reservations;
  }

  async parseJsonResponse(response, fallbackError) {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await response.text().catch(() => '');
      throw new Error(`${fallbackError} (Resposta inválida HTTP ${response.status} do servidor)`);
    }
    const payload = await response.json().catch(() => null);
    if (!payload) {
      throw new Error(`${fallbackError} (Erro ao ler JSON HTTP ${response.status})`);
    }
    return payload;
  }

  async fetchReservations() {
    this.loadError = null;
    try {
      const response = await fetch('/api/reservations', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-store'
      });

      const payload = await this.parseJsonResponse(response, SIGA_MESSAGES.MSG01);
      if (!response.ok) {
        const msg = payload.details ? `${payload.error || SIGA_MESSAGES.MSG01} — ${payload.details}` : (payload.error || SIGA_MESSAGES.MSG01);
        throw new Error(msg);
      }

      if (payload.adminEmail) {
        SIGA_APPROVER_EMAIL = payload.adminEmail;
      }
      this.reservations = Array.isArray(payload.reservations) ? payload.reservations : [];
      this.loaded = true;
      return this.reservations;
    } catch (err) {
      this.loadError = err.message || SIGA_MESSAGES.MSG01;
      throw err;
    }
  }

  async fetchReservationByProtocol(protocol) {
    const clean = (protocol || '').trim().toUpperCase();
    const response = await fetch(`/api/reservations?protocol=${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    });

    const payload = await response.json().catch(() => ({}));
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(payload.error || 'Erro ao consultar protocolo.');
    }

    return payload.reservation || null;
  }

  async createReservation(data) {
    const response = await fetch('/api/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(data)
    });

    const payload = await this.parseJsonResponse(response, SIGA_MESSAGES.MSG16);
    if (!response.ok) {
      const err = new Error(payload.error || SIGA_MESSAGES.MSG16);
      err.status = response.status;
      err.details = payload.details || null;
      throw err;
    }

    if (payload.adminEmail) {
      SIGA_APPROVER_EMAIL = payload.adminEmail;
    }
    if (payload.reservation) {
      this.reservations.push(payload.reservation);
    }

    return payload;
  }

  async resendNotification(protocol) {
    const response = await fetch('/api/resend', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ protocol })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || 'Não foi possível reenviar o e-mail.');
    }

    if (payload.adminEmail) {
      SIGA_APPROVER_EMAIL = payload.adminEmail;
    }
    return payload;
  }

  async fetchDecisionByToken(token) {
    const response = await fetch(`/api/decision?token=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    });

    const payload = await response.json().catch(() => ({}));
    if (payload.adminEmail) {
      SIGA_APPROVER_EMAIL = payload.adminEmail;
    }
    return { status: response.status, ok: response.ok, ...payload };
  }

  async submitDecision({ token, action, rejectionReason, decidedBy }) {
    const response = await fetch('/api/decision', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ token, action, rejectionReason, decidedBy })
    });

    const payload = await response.json().catch(() => ({}));
    if (payload.adminEmail) {
      SIGA_APPROVER_EMAIL = payload.adminEmail;
    }
    return { status: response.status, ok: response.ok, ...payload };
  }

  findByProtocol(protocol) {
    const clean = (protocol || '').trim().toUpperCase();
    return this.reservations.find(r => r.protocol.toUpperCase() === clean) || null;
  }
}

const store = new SigaStore();
