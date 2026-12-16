/**
 * SIGA - Validação das Regras de Negócio no Servidor
 */

const {
  SIGA_ROOMS,
  SIGA_MESSAGES,
  getBrazilEpochMs,
  getBrazilNowParts,
  parseDateTimeAsBrazilEpochMs
} = require('./constants');

function timeStringToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function validateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateReservationPayload(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: SIGA_MESSAGES.MSG04 };
  }

  const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
  const eventName = typeof body.eventName === 'string' ? body.eventName.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
  const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '';
  const participants = parseInt(body.participants, 10);
  const requesterName = typeof body.requesterName === 'string' ? body.requesterName.trim() : '';
  const requesterEmail = typeof body.requesterEmail === 'string' ? body.requesterEmail.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const resources = body.resources && typeof body.resources === 'object' ? {
    videoconferencia: Boolean(body.resources.videoconferencia),
    gravacao: Boolean(body.resources.gravacao),
    transmissao: Boolean(body.resources.transmissao)
  } : { videoconferencia: false, gravacao: false, transmissao: false };

  // 1. Campos obrigatórios
  if (!roomId || !eventName || !date || !startTime || !endTime || !requesterName || !requesterEmail || isNaN(participants)) {
    return { valid: false, error: SIGA_MESSAGES.MSG04 };
  }

  // 2. Ambiente existe
  const room = SIGA_ROOMS.find(r => r.id === roomId);
  if (!room) {
    return { valid: false, error: 'Ambiente selecionado é inválido.' };
  }

  // 3. E-mail válido
  if (!validateEmail(requesterEmail)) {
    return { valid: false, field: 'requesterEmail', error: SIGA_MESSAGES.MSG13 };
  }

  // 4. Data e horário válidos em America/Sao_Paulo
  const startEpochMs = parseDateTimeAsBrazilEpochMs(date, startTime);
  const endEpochMs = parseDateTimeAsBrazilEpochMs(date, endTime);
  if (startEpochMs === null || endEpochMs === null) {
    return { valid: false, error: 'Data ou horário informado é inválido.' };
  }

  const nowEpochMs = getBrazilEpochMs();

  // 5. Não pode estar no passado
  if (startEpochMs < nowEpochMs) {
    return { valid: false, field: 'startTime', error: SIGA_MESSAGES.MSG05 };
  }

  // 6. Horário de funcionamento: 07:00 às 23:59
  if (startTime < '07:00' || startTime > '23:59' || endTime < '07:00' || endTime > '23:59') {
    return { valid: false, field: 'startTime', error: SIGA_MESSAGES.MSG07 };
  }

  // 7. Fim posterior ao início
  if (timeStringToMinutes(endTime) <= timeStringToMinutes(startTime)) {
    return { valid: false, field: 'endTime', error: SIGA_MESSAGES.MSG06 };
  }

  // 8. Antecedência mínima (30 min Salas 1-4; 24h Auditório, Varanda e Podcast)
  const diffMinutes = Math.floor((startEpochMs - nowEpochMs) / (1000 * 60));
  if (diffMinutes < room.minNoticeMinutes) {
    const noticeMsg = ['sala-1', 'sala-2', 'sala-3', 'sala-4'].includes(roomId)
      ? SIGA_MESSAGES.MSG08
      : SIGA_MESSAGES.MSG09;
    return { valid: false, field: 'startTime', error: noticeMsg };
  }

  // 9. Capacidade (1 <= participantes <= capacidade máxima)
  if (participants < 1) {
    return { valid: false, field: 'participants', error: 'O número de participantes deve ser de no mínimo 1.' };
  }
  if (participants > room.capacity) {
    return { valid: false, field: 'participants', error: SIGA_MESSAGES.MSG11(room.name, room.capacity) };
  }

  // 10. Recursos permitidos para o ambiente
  const invalidResources = [];
  if (resources.videoconferencia && !room.resources.videoconferencia) invalidResources.push('Videoconferência');
  if (resources.gravacao && !room.resources.gravacao) invalidResources.push('Gravação ao vivo');
  if (resources.transmissao && !room.resources.transmissao) invalidResources.push('Transmissão');

  if (invalidResources.length > 0) {
    return { valid: false, field: 'resources', error: SIGA_MESSAGES.MSG12(invalidResources.join(', '), room.name) };
  }

  const brazilNow = getBrazilNowParts();

  return {
    valid: true,
    protocolYear: brazilNow.year,
    data: {
      roomId,
      eventName: eventName.slice(0, 180),
      date,
      startTime,
      endTime,
      participants,
      resources,
      requesterName: requesterName.slice(0, 120),
      requesterEmail: requesterEmail.slice(0, 160),
      notes: notes.slice(0, 1000)
    }
  };
}

module.exports = {
  validateReservationPayload
};
