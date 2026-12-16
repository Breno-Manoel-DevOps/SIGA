/**
 * SIGA - Sistema Integrado de Gestão de Ambientes
 * Aplicação Principal e Roteador (Produção)
 * Instituto Consenso - Convergência em Saúde
 */

class SigaApp {
  constructor() {
    this.calendar = new SigaCalendar();
    this.rooms = new SigaRooms();
    this.booking = new SigaBooking();
    this.decision = new SigaDecision();
    this.search = new SigaSearch();
  }

  init() {
    this.setupNavigation();
    window.addEventListener('popstate', () => this.handleRoute());
    window.addEventListener('hashchange', () => this.handleRoute());
    this.handleRoute();
  }

  setupNavigation() {
    document.querySelectorAll('[data-nav-target]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.getAttribute('data-nav-target');
        this.navigateTo(`/${target}`);
      });
    });
  }

  navigateTo(urlPath) {
    if (window.location.protocol === 'file:') {
      window.location.hash = urlPath.replace(/^\//, '');
    } else {
      window.history.pushState({}, '', urlPath);
      this.handleRoute();
    }
  }

  parseRoute() {
    if (window.location.hash && window.location.hash.length > 1) {
      const rawHash = window.location.hash.slice(1).replace(/^\//, '');
      const [path, queryString] = rawHash.split('?');
      return { path: path || 'calendario', params: new URLSearchParams(queryString || '') };
    }

    const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
    const path = rawPath || 'calendario';
    return { path, params: new URLSearchParams(window.location.search || '') };
  }

  async handleRoute() {
    const { path, params } = this.parseRoute();

    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));

    document.querySelectorAll('[data-nav-target]').forEach(link => {
      const target = link.getAttribute('data-nav-target');
      if (target === path) {
        link.classList.add('active-nav-item');
      } else {
        link.classList.remove('active-nav-item');
      }
    });

    switch (path) {
      case 'calendario':
        document.getElementById('view-calendario')?.classList.remove('hidden');
        if (params.get('sala')) {
          this.calendar.selectedRoomFilter = params.get('sala');
        }
        if (params.get('data')) {
          const [y, m, d] = params.get('data').split('-').map(Number);
          if (y && m && d) {
            this.calendar.selectedDate = new Date(y, m - 1, d);
          }
        }
        await this.calendar.loadAndRender();
        break;

      case 'ambientes':
        document.getElementById('view-ambientes')?.classList.remove('hidden');
        await this.rooms.loadAndRender();
        break;

      case 'nova-reserva':
        document.getElementById('view-nova-reserva')?.classList.remove('hidden');
        if (params.get('sala')) this.booking.formData.roomId = params.get('sala');
        if (params.get('data')) this.booking.formData.date = params.get('data');
        if (params.get('inicio')) this.booking.formData.startTime = params.get('inicio');
        if (params.get('fim')) this.booking.formData.endTime = params.get('fim');
        await this.booking.loadAndRender();
        break;

      case 'consultar':
        document.getElementById('view-consultar')?.classList.remove('hidden');
        if (params.get('protocolo')) {
          await this.search.setProtocol(params.get('protocolo'));
        } else {
          this.search.render();
        }
        break;

      case 'decisao':
        document.getElementById('view-decisao')?.classList.remove('hidden');
        await this.decision.loadFromUrl(params.get('token'), params.get('acao'));
        break;

      default:
        document.getElementById('view-calendario')?.classList.remove('hidden');
        await this.calendar.loadAndRender();
        break;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  navigateToCalendar(roomId = null, dateStr = null) {
    let url = '/calendario';
    const params = [];
    if (roomId) params.push(`sala=${encodeURIComponent(roomId)}`);
    if (dateStr) params.push(`data=${encodeURIComponent(dateStr)}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    this.navigateTo(url);
  }

  openBookingForm(initialData = {}) {
    this.booking.setInitialValues(initialData);
    let url = '/nova-reserva';
    const params = [];
    if (initialData.roomId) params.push(`sala=${encodeURIComponent(initialData.roomId)}`);
    if (initialData.date) params.push(`data=${encodeURIComponent(initialData.date)}`);
    if (initialData.startTime) params.push(`inicio=${encodeURIComponent(initialData.startTime)}`);
    if (initialData.endTime) params.push(`fim=${encodeURIComponent(initialData.endTime)}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    this.navigateTo(url);
  }

  navigateToSearch(protocol = null) {
    let url = '/consultar';
    if (protocol) url += `?protocolo=${encodeURIComponent(protocol)}`;
    this.navigateTo(url);
  }

  showToast(type, message) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast flex items-start gap-3 p-4 rounded-2xl bg-white border shadow-lg text-xs font-medium text-slate-800';

    let iconHtml = '';
    let borderClass = 'border-slate-200';

    if (type === 'success') {
      iconHtml = '<i data-lucide="check-circle" class="w-5 h-5 text-emerald-600 shrink-0"></i>';
      borderClass = 'border-emerald-300 bg-emerald-50/40';
    } else if (type === 'error') {
      iconHtml = '<i data-lucide="alert-octagon" class="w-5 h-5 text-rose-600 shrink-0"></i>';
      borderClass = 'border-rose-300 bg-rose-50/40';
    } else if (type === 'warning') {
      iconHtml = '<i data-lucide="alert-triangle" class="w-5 h-5 text-amber-500 shrink-0"></i>';
      borderClass = 'border-amber-300 bg-amber-50/40';
    } else {
      iconHtml = '<i data-lucide="info" class="w-5 h-5 text-blue-600 shrink-0"></i>';
      borderClass = 'border-blue-300 bg-blue-50/40';
    }

    toast.className += ` ${borderClass}`;
    toast.innerHTML = `
      ${iconHtml}
      <div class="flex-1">${escapeHtml(message)}</div>
      <button class="text-slate-400 hover:text-slate-600 ml-2">&times;</button>
    `;

    const closeBtn = toast.querySelector('button');
    closeBtn.onclick = () => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    };

    container.appendChild(toast);
    if (window.lucide) lucide.createIcons();

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  }

  showModal(htmlContent) {
    const modalContainer = document.getElementById('app-modal-container');
    if (!modalContainer) return;

    modalContainer.innerHTML = `
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden transform">
          ${htmlContent}
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  }

  closeModal() {
    const modalContainer = document.getElementById('app-modal-container');
    if (modalContainer) {
      modalContainer.innerHTML = '';
    }
  }

  showReservationModal(res) {
    const room = SIGA_ROOMS.find(r => r.id === res.roomId) || { name: res.roomId };
    const isApproved = res.status === 'Aprovada';

    this.showModal(`
      <div class="p-6 md:p-8">
        <div class="flex items-start justify-between gap-4 mb-4">
          <div>
            <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isApproved ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'} mb-1">
              ${escapeHtml(res.status)}
            </span>
            <h3 class="text-xl font-bold text-slate-900">${escapeHtml(res.eventName)}</h3>
            <p class="text-xs text-slate-500 font-mono">${escapeHtml(res.protocol)}</p>
          </div>
          <button onclick="window.app.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">&times;</button>
        </div>

        <div class="space-y-3 text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl mb-6">
          <div class="flex justify-between">
            <span class="text-slate-400">Ambiente:</span>
            <strong class="text-slate-800">${escapeHtml(room.name)}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Data:</span>
            <strong class="text-slate-800">${escapeHtml(res.date.split('-').reverse().join('/'))}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Horário:</span>
            <strong class="text-slate-800">${escapeHtml(res.startTime)} às ${escapeHtml(res.endTime)}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Responsável:</span>
            <strong class="text-slate-800">${escapeHtml(res.requesterName)}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Participantes:</span>
            <strong class="text-slate-800">${res.participants} pessoas</strong>
          </div>
          ${res.notes ? `
            <div class="pt-2 border-t border-slate-200">
              <span class="text-slate-400 block mb-0.5">Observações:</span>
              <p class="text-slate-700 italic">${escapeHtml(res.notes)}</p>
            </div>
          ` : ''}
        </div>

        <div class="flex justify-end gap-2">
          <button 
            type="button" 
            onclick="window.app.closeModal()"
            class="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Fechar
          </button>
          <button 
            type="button" 
            onclick="window.app.closeModal(); window.app.navigateToSearch('${escapeHtml(res.protocol)}')"
            class="px-4 py-2 bg-[#151E3B] text-white rounded-xl text-xs font-bold hover:bg-[#1E294B]"
          >
            Ver Detalhes do Protocolo
          </button>
        </div>
      </div>
    `);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new SigaApp();
  window.app.init();
});
