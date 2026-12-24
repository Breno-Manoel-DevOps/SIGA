/**
 * SIGA - Sistema Integrado de Gestão de Ambientes
 * Listagem dos 7 Ambientes e Status em Tempo Real
 * Instituto Consenso - Convergência em Saúde
 */

class SigaRooms {
  constructor() {
    this.rooms = SIGA_ROOMS;
    this.isLoading = false;
    this.loadError = null;
  }

  getRoomIconSvg(iconType) {
    switch (iconType) {
      case 'briefcase':
        return `<i data-lucide="briefcase" class="w-6 h-6 text-[#151E3B]"></i>`;
      case 'users':
        return `<i data-lucide="users" class="w-6 h-6 text-[#151E3B]"></i>`;
      case 'users-round':
        return `<i data-lucide="users-round" class="w-6 h-6 text-[#151E3B]"></i>`;
      case 'focus':
        return `<i data-lucide="target" class="w-6 h-6 text-[#151E3B]"></i>`;
      case 'mic':
        return `<i data-lucide="mic" class="w-6 h-6 text-purple-700"></i>`;
      case 'presentation':
        return `<i data-lucide="tv" class="w-6 h-6 text-amber-600"></i>`;
      case 'sun':
        return `<i data-lucide="sun" class="w-6 h-6 text-orange-600"></i>`;
      default:
        return `<i data-lucide="building" class="w-6 h-6 text-[#151E3B]"></i>`;
    }
  }

  async loadAndRender(showSuccessToast = false) {
    this.isLoading = true;
    this.loadError = null;
    this.render();

    try {
      await store.fetchReservations();
      this.isLoading = false;
      this.render();
      if (showSuccessToast) {
        window.app.showToast('info', 'Status dos ambientes atualizado com sucesso.');
      }
    } catch (err) {
      this.isLoading = false;
      this.loadError = err.message || SIGA_MESSAGES.MSG03;
      this.render();
    }
  }

  render() {
    const container = document.getElementById('rooms-view-container');
    if (!container) return;

    const now = store.getNow();
    const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dateFormatted = now.toLocaleDateString('pt-BR');

    let contentHtml = '';
    if (this.isLoading) {
      contentHtml = `
        <div class="bg-white rounded-2xl border border-slate-200 py-16 text-center text-slate-500 text-sm flex flex-col items-center justify-center gap-3">
          <div class="w-8 h-8 border-4 border-slate-200 border-t-[#151E3B] rounded-full animate-spin"></div>
          <span>Consultando disponibilidade em tempo real...</span>
        </div>
      `;
    } else if (this.loadError) {
      contentHtml = `
        <div class="bg-white rounded-2xl border border-slate-200 py-14 text-center px-4">
          <div class="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <i data-lucide="wifi-off" class="w-6 h-6"></i>
          </div>
          <p class="text-sm font-semibold text-slate-800 mb-2">${escapeHtml(SIGA_MESSAGES.MSG03)}</p>
          <p class="text-xs text-slate-500 mb-2">Os cards não são exibidos para evitar informações de ocupação incorretas.</p>
          ${this.loadError !== SIGA_MESSAGES.MSG03 ? `
            <p class="text-[11px] font-mono bg-rose-50 text-rose-700 border border-rose-200 rounded-xl px-3 py-2 mb-4 max-w-md mx-auto break-words">${escapeHtml(this.loadError)}</p>
          ` : '<div class="mb-4"></div>'}
          <button id="rooms-retry-btn" class="px-5 py-2.5 bg-[#151E3B] hover:bg-[#1E294B] text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-2">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            Tentar novamente
          </button>
        </div>
      `;
    } else {
      contentHtml = `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          ${this.rooms.map(room => {
            const statusInfo = SigaRules.getRoomCurrentStatus(room.id);
            const isFree = statusInfo.status === 'Livre';

            return `
              <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group">
                <div class="p-5">
                  <div class="flex items-start justify-between gap-3 mb-3">
                    <div class="p-3 bg-slate-100 rounded-xl group-hover:scale-105 transition-transform">
                      ${this.getRoomIconSvg(room.id === 'sala-1' ? 'briefcase' : room.id === 'sala-2' ? 'users' : room.id === 'sala-3' ? 'users-round' : room.id === 'sala-4' ? 'focus' : room.id === 'sala-podcast' ? 'mic' : room.id === 'auditorio' ? 'presentation' : 'sun')}
                    </div>
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${isFree ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                      <span class="w-2 h-2 rounded-full ${isFree ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
                      ${statusInfo.status.toUpperCase()} AGORA
                    </span>
                  </div>

                  <h3 class="text-lg font-bold text-slate-900 group-hover:text-[#151E3B] transition-colors">
                    ${escapeHtml(room.name)}
                  </h3>
                  <p class="text-xs text-slate-500 font-medium mt-0.5">
                    ${escapeHtml(room.category)} • ${escapeHtml(room.location)}
                  </p>

                  <p class="text-xs text-slate-600 mt-3 line-clamp-2">
                    ${escapeHtml(room.description)}
                  </p>

                  <div class="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                    <div class="bg-slate-50 p-2 rounded-lg">
                      <div class="text-[10px] text-slate-400 uppercase font-semibold">Capacidade Máx.</div>
                      <div class="text-sm font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                        <i data-lucide="users" class="w-3.5 h-3.5 text-slate-500"></i>
                        ${room.capacity} pessoas
                      </div>
                    </div>

                    <div class="bg-slate-50 p-2 rounded-lg">
                      <div class="text-[10px] text-slate-400 uppercase font-semibold">Antecedência Mín.</div>
                      <div class="text-sm font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                        <i data-lucide="clock" class="w-3.5 h-3.5 text-slate-500"></i>
                        ${room.minNoticeLabel}
                      </div>
                    </div>
                  </div>

                  <div class="mt-4">
                    <div class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Recursos Inclusos:</div>
                    <div class="flex flex-wrap gap-1.5">
                      ${room.resources.videoconferencia ? `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          <i data-lucide="video" class="w-3 h-3"></i>
                          Videoconferência
                        </span>
                      ` : ''}

                      ${room.resources.gravacao ? `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                          <i data-lucide="disc" class="w-3 h-3"></i>
                          Gravação ao Vivo
                        </span>
                      ` : ''}

                      ${room.resources.transmissao ? `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                          <i data-lucide="radio" class="w-3 h-3"></i>
                          Transmissão
                        </span>
                      ` : ''}

                      ${!room.resources.videoconferencia && !room.resources.gravacao && !room.resources.transmissao ? `
                        <span class="text-xs text-slate-400 italic">
                          Sem recursos multimídia adicionais
                        </span>
                      ` : ''}
                    </div>
                  </div>
                </div>

                <div class="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
                  <button 
                    type="button"
                    data-action="view-calendar-room"
                    data-room-id="${room.id}"
                    class="flex-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors flex items-center justify-center gap-1"
                    title="Filtrar calendário para este ambiente"
                  >
                    <i data-lucide="calendar" class="w-3.5 h-3.5 text-slate-500"></i>
                    Ver Agenda
                  </button>

                  <button 
                    type="button"
                    data-action="book-room-card"
                    data-room-id="${room.id}"
                    class="flex-1 px-3 py-2 text-xs font-bold text-white bg-[#151E3B] hover:bg-[#1E294B] rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1"
                    title="Iniciar formulário de reserva para ${escapeHtml(room.name)}"
                  >
                    <i data-lucide="plus" class="w-3.5 h-3.5 text-[#F6A723]"></i>
                    Reservar
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    container.innerHTML = `
      <div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 class="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <i data-lucide="layout-grid" class="w-6 h-6 text-[#F6A723]"></i>
              Ambientes do Instituto Consenso
            </h2>
            <p class="text-sm text-slate-500 mt-1">
              Consulte a disponibilidade em tempo real, capacidade máxima e recursos multimídia dos 7 espaços fixos.
            </p>
          </div>

          <div class="flex items-center gap-3">
            <div class="text-xs text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-xs">
              <span class="text-slate-400">Horário de Brasília:</span>
              <strong class="text-slate-800 ml-1">${dateFormatted} às ${timeFormatted}</strong>
            </div>

            <button 
              id="rooms-refresh-btn" 
              class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-xs transition-colors"
              title="Recalcular status atual dos 7 ambientes"
            >
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-slate-500"></i>
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        ${contentHtml}
      </div>
    `;

    this.bindEvents();
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  bindEvents() {
    const refreshBtn = document.getElementById('rooms-refresh-btn');
    if (refreshBtn) {
      refreshBtn.onclick = () => this.loadAndRender(true);
    }

    const retryBtn = document.getElementById('rooms-retry-btn');
    if (retryBtn) {
      retryBtn.onclick = () => this.loadAndRender(false);
    }

    document.querySelectorAll('[data-action="view-calendar-room"]').forEach(btn => {
      btn.onclick = () => {
        const roomId = btn.getAttribute('data-room-id');
        window.app.navigateToCalendar(roomId);
      };
    });

    document.querySelectorAll('[data-action="book-room-card"]').forEach(btn => {
      btn.onclick = () => {
        const roomId = btn.getAttribute('data-room-id');
        window.app.openBookingForm({ roomId });
      };
    });
  }
}
