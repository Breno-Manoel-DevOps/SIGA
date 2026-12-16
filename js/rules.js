/**
 * SIGA - Sistema Integrado de Gestão de Ambientes
 * Regras de Negócio e Validações (alinhadas ao horário de Brasília)
 * Instituto Consenso - Convergência em Saúde
 */

const SigaRules = {
  parseDateTimeAsBrazilEpochMs(dateStr, timeStr) {
    if (!dateStr || !timeStr) return null;
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (!year || !month || !day || isNaN(hours) || isNaN(minutes)) return null;
    return Date.UTC(year, month - 1, day, hours, minutes, 0);
  },

  minutesToTimeString(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },

  timeStringToMinutes(timeStr) {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h * 60) + m;
  },

  validateOperatingHours(startTime, endTime) {
    const minTime = '07:00';
    const maxTime = '23:59';
    if (startTime < minTime || startTime > maxTime) return false;
    if (endTime < minTime || endTime > maxTime) return false;
    return true;
  },

  validateNotInPast(dateStr, startTimeStr, nowEpochMs = store.getBrazilEpochMs()) {
    const startEpoch = this.parseDateTimeAsBrazilEpochMs(dateStr, startTimeStr);
    if (startEpoch === null) return false;
    return startEpoch >= nowEpochMs;
  },

  validateEndAfterStart(startTime, endTime) {
    if (!startTime || !endTime) return false;
    return this.timeStringToMinutes(endTime) > this.timeStringToMinutes(startTime);
  },

  validateMinimumNotice(roomId, dateStr, startTimeStr, nowEpochMs = store.getBrazilEpochMs()) {
    const room = SIGA_ROOMS.find(r => r.id === roomId);
    if (!room) return { valid: false, error: 'Ambiente não encontrado.' };

    const startEpoch = this.parseDateTimeAsBrazilEpochMs(dateStr, startTimeStr);
    if (startEpoch === null) return { valid: false, error: 'Data ou horário inválido.' };

    const diffMinutes = Math.floor((startEpoch - nowEpochMs) / (1000 * 60));

    if (diffMinutes < room.minNoticeMinutes) {
      const error = ['sala-1', 'sala-2', 'sala-3', 'sala-4'].includes(roomId)
        ? SIGA_MESSAGES.MSG08
        : SIGA_MESSAGES.MSG09;
      return {
        valid: false,
        error,
        diffMinutes,
        requiredMinutes: room.minNoticeMinutes
      };
    }

    return { valid: true };
  },

  validateCapacity(roomId, participants) {
    const room = SIGA_ROOMS.find(r => r.id === roomId);
    if (!room) return { valid: false, error: 'Ambiente inválido.' };

    const count = parseInt(participants, 10);
    if (isNaN(count) || count < 1) {
      return { valid: false, error: 'O número de participantes deve ser de no mínimo 1.' };
    }

    if (count > room.capacity) {
      return {
        valid: false,
        error: SIGA_MESSAGES.MSG11(room.name, room.capacity)
      };
    }

    return { valid: true };
  },

  validateResources(roomId, requestedResources) {
    const room = SIGA_ROOMS.find(r => r.id === roomId);
    if (!room) return { valid: false, error: 'Ambiente inválido.' };

    const invalidResources = [];
    if (requestedResources.videoconferencia && !room.resources.videoconferencia) {
      invalidResources.push('Videoconferência');
    }
    if (requestedResources.gravacao && !room.resources.gravacao) {
      invalidResources.push('Gravação ao vivo');
    }
    if (requestedResources.transmissao && !room.resources.transmissao) {
      invalidResources.push('Transmissão');
    }

    if (invalidResources.length > 0) {
      return {
        valid: false,
        invalidResources,
        error: SIGA_MESSAGES.MSG12(invalidResources.join(', '), room.name)
      };
    }

    return { valid: true };
  },

  validateEmail(email) {
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  },

  checkTimeConflict(roomId, dateStr, startTimeStr, endTimeStr, ignoreProtocol = null) {
    const allReservations = store.getReservations();
    const newStart = this.timeStringToMinutes(startTimeStr);
    const newEnd = this.timeStringToMinutes(endTimeStr);

    for (const res of allReservations) {
      if (ignoreProtocol && res.protocol === ignoreProtocol) continue;
      if (res.roomId !== roomId) continue;
      if (res.date !== dateStr) continue;
      if (res.status !== 'Pendente' && res.status !== 'Aprovada') continue;

      const existingStart = this.timeStringToMinutes(res.startTime);
      const existingEnd = this.timeStringToMinutes(res.endTime);

      if (newStart < existingEnd && newEnd > existingStart) {
        return {
          hasConflict: true,
          conflictingReservation: res,
          error: SIGA_MESSAGES.MSG10,
          details: `Conflito com "${res.eventName}" (${res.startTime} às ${res.endTime} - ${res.status})`
        };
      }
    }

    return { hasConflict: false };
  },

  validateReservationForm(data) {
    if (!data.roomId || !data.eventName?.trim() || !data.date || !data.startTime || !data.endTime || !data.requesterName?.trim() || !data.requesterEmail?.trim() || !data.participants) {
      return { valid: false, generalError: SIGA_MESSAGES.MSG04 };
    }

    if (!this.validateEmail(data.requesterEmail)) {
      return { valid: false, field: 'requesterEmail', error: SIGA_MESSAGES.MSG13 };
    }

    if (!this.validateNotInPast(data.date, data.startTime)) {
      return { valid: false, field: 'startTime', error: SIGA_MESSAGES.MSG05 };
    }

    if (!this.validateOperatingHours(data.startTime, data.endTime)) {
      return { valid: false, field: 'startTime', error: SIGA_MESSAGES.MSG07 };
    }

    if (!this.validateEndAfterStart(data.startTime, data.endTime)) {
      return { valid: false, field: 'endTime', error: SIGA_MESSAGES.MSG06 };
    }

    const noticeCheck = this.validateMinimumNotice(data.roomId, data.date, data.startTime);
    if (!noticeCheck.valid) {
      return { valid: false, field: 'startTime', error: noticeCheck.error };
    }

    const capCheck = this.validateCapacity(data.roomId, data.participants);
    if (!capCheck.valid) {
      return { valid: false, field: 'participants', error: capCheck.error };
    }

    const resCheck = this.validateResources(data.roomId, data.resources || {});
    if (!resCheck.valid) {
      return { valid: false, field: 'resources', error: resCheck.error };
    }

    const conflictCheck = this.checkTimeConflict(data.roomId, data.date, data.startTime, data.endTime);
    if (conflictCheck.hasConflict) {
      return { valid: false, field: 'timeRange', error: conflictCheck.error, details: conflictCheck.details };
    }

    return { valid: true };
  },

  getRoomCurrentStatus(roomId) {
    const parts = store.getBrazilNowParts();
    const todayStr = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
    const currentMinutes = (parts.hour * 60) + parts.minute;

    const reservations = store.getReservations();
    const active = reservations.find(r => {
      if (r.roomId !== roomId || r.date !== todayStr) return false;
      if (r.status !== 'Aprovada' && r.status !== 'Pendente') return false;

      const start = SigaRules.timeStringToMinutes(r.startTime);
      const end = SigaRules.timeStringToMinutes(r.endTime);

      return currentMinutes >= start && currentMinutes < end;
    });

    if (active) {
      return {
        status: 'Ocupado',
        colorClass: 'badge-aprovada',
        reservation: active,
        message: `Ocupado por "${active.eventName}" até às ${active.endTime} (${active.status})`
      };
    }

    return {
      status: 'Livre',
      colorClass: 'badge-livre',
      reservation: null,
      message: 'Disponível para reservas neste horário'
    };
  }
};
