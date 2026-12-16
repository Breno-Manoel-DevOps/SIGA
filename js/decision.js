/**
 * SIGA - Sistema Integrado de Gestão de Ambientes
 * Tela de Autorização por Link de E-mail (Sem Login)
 * Instituto Consenso - Convergência em Saúde
 */

class SigaDecision {
  constructor() {
    this.currentToken = null;
    this.currentAction = null;
    this.isLoading = false;
    this.isSubmitting = false;
    this.payload = null;
  }

  async loadFromUrl(token, action) {
    this.currentToken = token;
    this.currentAction = action;
    this.payload = null;

    if (!this.currentToken) {
      this.isLoading = false;
      this.render();
      return;
    }

    this.isLoading = true;
    this.render();

    try {
      this.payload = await store.fetchDecisionByToken(this.currentToken);
    } catch (err) {
      this.payload = { ok: false, status: 500, error: 'Erro ao conectar ao servidor.' };
    } finally {
      this.isLoading = false;
      this.render();
    }
  }

  render() {
    const container = document.getElementById('decision-view-container');
    if (!container) return;

    if (!this.currentToken) {
      container.innerHTML = this.renderErrorCard(
        'Link de Autorização Ausente',
        'Acesse esta página diretamente pelo botão "Aprovar Reserva" ou "Recusar Reserva" no e-mail enviado para Contato@institutoconsenso.org.br.',
        'help-circle'
      );
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (this.isLoading) {
      container.innerHTML = `
        <div class="max-w-xl mx-auto bg-white rounded-3xl p-12 border border-slate-200 shadow-sm text-center text-slate-500 text-sm flex flex-col items-center gap-3">
          <div class="w-8 h-8 border-4 border-slate-200 border-t-[#151E3B] rounded-full animate-spin"></div>
          <span>Validando link de autorização...</span>
        </div>
      `;
      return;
    }

    const data = this.payload || {};

    if (data.errorCode === 'INVALID_TOKEN' || data.status === 404) {
      container.innerHTML = this.renderErrorCard(
        'Link Inválido ou Inexistente',
        SIGA_MESSAGES.MSG21 + ' Este link de segurança não foi localizado.',
        'shield-alert'
      );
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (data.errorCode === 'EXPIRED' || data.status === 410) {
      const res = data.reservation;
      const details = res ? ` O evento estava previsto para ${res.date.split('-').reverse().join('/')} às ${res.startTime}.` : '';
      container.innerHTML = this.renderErrorCard(
        'Solicitação Expirada',
        SIGA_MESSAGES.MSG22 + details,
        'clock'
      );
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (!data.ok || !data.reservation) {
      container.innerHTML = this.renderErrorCard(
        'Erro ao Carregar Solicitação',
        data.error || 'Não foi possível carregar os dados desta reserva. Tente novamente.',
        'alert-triangle'
      );
      if (window.lucide) lucide.createIcons();
      return;
    }

    const res = data.reservation;
    const room = SIGA_ROOMS.find(r => r.id === res.roomId) || { name: res.roomId };

    if (data.alreadyDecided || res.status !== 'Pendente') {
      const decidedDateFormatted = res.decidedAt
        ? new Date(res.decidedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
        : 'Data não registrada';
      const isApproved = res.status === 'Aprovada';
      const isRejected = res.status === 'Recusada';

      container.innerHTML = `
        <div class="max-w-2xl mx-auto bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm text-center">
          <div class="w-16 h-16 ${isApproved ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'} rounded-2xl flex items-center justify-center mx-auto mb-4">
            <i data-lucide="${isApproved ? 'check-circle' : 'x-circle'}" class="w-8 h-8"></i>
          </div>

          <span class="inline-block px-3 py-1 rounded-full text-xs font-bold ${isApproved ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-800'} mb-2">
            Status Atual: ${escapeHtml(res.status)}
          </span>

          <h3 class="text-xl font-bold text-slate-900 mb-2">
            Decisão Registrada
          </h3>

          <p class="text-sm text-slate-600 mb-6">
            ${escapeHtml(data.message || SIGA_MESSAGES.MSG20(res.decidedBy || SIGA_APPROVER_EMAIL, decidedDateFormatted))}
          </p>

          ${isRejected && res.rejectionReason ? `
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-left text-xs mb-6">
              <span class="font-bold text-slate-700 block mb-1">Motivo da Recusa Registrado:</span>
              <p class="text-slate-600 italic">"${escapeHtml(res.rejectionReason)}"</p>
            </div>
          ` : ''}

          <div class="flex flex-wrap justify-center gap-3">
            <button 
              onclick="window.app.navigateToCalendar('${escapeHtml(res.roomId)}', '${escapeHtml(res.date)}')"
              class="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-2"
            >
              <i data-lucide="calendar" class="w-4 h-4"></i>
              Ver no Calendário
            </button>
            <button 
              onclick="window.app.navigateToSearch('${escapeHtml(res.protocol)}')"
              class="px-5 py-2.5 rounded-xl bg-[#151E3B] text-white text-xs font-bold hover:bg-[#1E294B] transition-colors inline-flex items-center gap-2"
            >
              <i data-lucide="search" class="w-4 h-4 text-[#F6A723]"></i>
              Consultar Protocolo
            </button>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    container.innerHTML = `
      <div class="max-w-3xl mx-auto">
        <!-- Banner de Autenticação Segura -->
        <div class="mb-6 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              IC
            </div>
            <div>
              <div class="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                <i data-lucide="shield-check" class="w-4 h-4 text-emerald-600"></i>
                Acesso Seguro de Autorização
              </div>
              <div class="text-xs text-emerald-800">
                Caixa autorizadora: <strong>${SIGA_APPROVER_EMAIL}</strong>
              </div>
            </div>
          </div>
          <span class="text-[11px] font-mono text-emerald-700 bg-white/80 px-2.5 py-1 rounded border border-emerald-200 self-start sm:self-center">
            Protocolo ${escapeHtml(res.protocol)}
          </span>
        </div>

        <!-- Card Principal da Solicitação -->
        <div class="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden mb-6">
          <div class="p-6 md:p-8 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 mb-2">
                <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                Aguardando Decisão
              </span>
              <h2 class="text-2xl font-bold text-slate-900">
                ${escapeHtml(res.eventName)}
              </h2>
              <p class="text-xs text-slate-500 mt-1">
                Protocolo: <strong class="font-mono text-slate-700">${escapeHtml(res.protocol)}</strong> · Registrado em ${new Date(res.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
              </p>
            </div>

            <div class="md:text-right">
              <span class="text-xs text-slate-400 block uppercase font-bold">Ambiente</span>
              <span class="text-lg font-black text-[#151E3B]">${escapeHtml(room.name)}</span>
            </div>
          </div>

          <div class="p-6 md:p-8 space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div class="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span class="font-bold text-slate-500 uppercase tracking-wider block mb-2">Data e Horários</span>
                <div class="text-sm font-semibold text-slate-800 mb-1">
                  ${escapeHtml(res.date.split('-').reverse().join('/'))}
                </div>
                <div class="text-slate-600">
                  Das <strong>${escapeHtml(res.startTime)}</strong> às <strong>${escapeHtml(res.endTime)}</strong>
                </div>
              </div>

              <div class="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span class="font-bold text-slate-500 uppercase tracking-wider block mb-2">Responsável & Lotação</span>
                <div class="text-sm font-semibold text-slate-800 mb-1">
                  ${escapeHtml(res.requesterName)}
                </div>
                <div class="text-slate-600">
                  ${escapeHtml(res.requesterEmail || res.requesterEmailMasked || '')} · <strong>${res.participants} pessoas</strong>
                </div>
              </div>
            </div>

            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Recursos Multimídia Solicitados:
              </span>
              <div class="flex flex-wrap gap-2">
                ${res.resources?.videoconferencia ? `
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                    <i data-lucide="video" class="w-3.5 h-3.5"></i> Videoconferência
                  </span>
                ` : ''}
                ${res.resources?.gravacao ? `
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                    <i data-lucide="disc" class="w-3.5 h-3.5"></i> Gravação ao Vivo
                  </span>
                ` : ''}
                ${res.resources?.transmissao ? `
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                    <i data-lucide="radio" class="w-3.5 h-3.5"></i> Transmissão Online
                  </span>
                ` : ''}
                ${!res.resources?.videoconferencia && !res.resources?.gravacao && !res.resources?.transmissao ? `
                  <span class="text-xs text-slate-400 italic">Nenhum recurso audiovisual adicional solicitado.</span>
                ` : ''}
              </div>
            </div>

            ${res.notes ? `
              <div>
                <span class="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Observações do Solicitante:
                </span>
                <p class="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  ${escapeHtml(res.notes)}
                </p>
              </div>
            ` : ''}

            <div>
              <label for="decided-by-name" class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Responsável pela Decisão (Opcional)
              </label>
              <input
                type="text"
                id="decided-by-name"
                placeholder="Ex.: Cíntia / Administração (padrão: Administração)"
                class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#151E3B]"
              />
            </div>

            <div id="rejection-form-container" class="${this.currentAction === 'recusar' ? '' : 'hidden'} bg-rose-50/60 border border-rose-200 p-5 rounded-2xl">
              <label for="rejection-reason" class="block text-xs font-bold text-rose-950 uppercase tracking-wider mb-1">
                Motivo da Recusa (Obrigatório) *
              </label>
              <textarea 
                id="rejection-reason" 
                rows="3" 
                placeholder="Descreva o motivo para recusa da reserva..."
                class="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
              ></textarea>
              <p class="text-[11px] text-rose-800 mt-1">
                O motivo informado será registrado e enviado no comprovante de decisão para ${SIGA_APPROVER_EMAIL}.
              </p>
            </div>
          </div>

          <div class="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div class="text-xs text-slate-500 flex items-center gap-1.5">
              <i data-lucide="info" class="w-4 h-4 text-slate-400"></i>
              Ao confirmar, o calendário público será atualizado imediatamente.
            </div>

            <div class="flex items-center gap-3 w-full sm:w-auto">
              <button 
                type="button" 
                id="decision-reject-btn"
                class="flex-1 sm:flex-none px-6 py-2.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <i data-lucide="x" class="w-4 h-4"></i>
                <span>Recusar Reserva</span>
              </button>

              <button 
                type="button" 
                id="decision-approve-btn"
                class="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <i data-lucide="check" class="w-4 h-4"></i>
                <span>Confirmar Aprovação</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
    if (window.lucide) lucide.createIcons();
  }

  bindEvents() {
    const approveBtn = document.getElementById('decision-approve-btn');
    const rejectBtn = document.getElementById('decision-reject-btn');
    const rejectionContainer = document.getElementById('rejection-form-container');
    const rejectionInput = document.getElementById('rejection-reason');
    const decidedByInput = document.getElementById('decided-by-name');

    if (approveBtn) {
      approveBtn.onclick = () => {
        const decidedBy = decidedByInput ? decidedByInput.value.trim() : '';
        this.executeDecision('aprovar', null, decidedBy);
      };
    }

    if (rejectBtn) {
      rejectBtn.onclick = () => {
        if (rejectionContainer.classList.contains('hidden')) {
          rejectionContainer.classList.remove('hidden');
          if (rejectionInput) rejectionInput.focus();
          window.app.showToast('info', 'Por favor, informe o motivo da recusa.');
          return;
        }

        const reason = rejectionInput ? rejectionInput.value.trim() : '';
        if (!reason) {
          window.app.showToast('error', SIGA_MESSAGES.MSG19);
          if (rejectionInput) rejectionInput.focus();
          return;
        }

        const decidedBy = decidedByInput ? decidedByInput.value.trim() : '';
        this.executeDecision('recusar', reason, decidedBy);
      };
    }
  }

  async executeDecision(action, rejectionReason, decidedBy) {
    if (this.isSubmitting) return;
    this.isSubmitting = true;

    const approveBtn = document.getElementById('decision-approve-btn');
    const rejectBtn = document.getElementById('decision-reject-btn');
    if (approveBtn) approveBtn.disabled = true;
    if (rejectBtn) rejectBtn.disabled = true;

    try {
      const result = await store.submitDecision({
        token: this.currentToken,
        action,
        rejectionReason,
        decidedBy
      });

      if (!result.ok) {
        window.app.showToast('error', result.error || 'Não foi possível registrar a decisão.');
        if (result.reservation) {
          this.payload = {
            ok: true,
            status: result.status,
            errorCode: result.errorCode,
            alreadyDecided: result.errorCode === 'ALREADY_DECIDED',
            message: result.error,
            reservation: result.reservation
          };
        } else {
          this.payload = result;
        }
        this.render();
        return;
      }

      if (action === 'aprovar') {
        window.app.showToast('success', result.message);
      } else {
        window.app.showToast('info', result.message);
      }

      if (result.warning) {
        window.app.showToast('warning', result.warning);
      }

      this.payload = {
        ok: true,
        alreadyDecided: true,
        reservation: result.reservation,
        message: result.message
      };
      this.render();
    } catch (err) {
      window.app.showToast('error', 'Erro de conexão ao registrar decisão.');
      if (approveBtn) approveBtn.disabled = false;
      if (rejectBtn) rejectBtn.disabled = false;
    } finally {
      this.isSubmitting = false;
    }
  }

  renderErrorCard(title, message, icon) {
    return `
      <div class="max-w-xl mx-auto bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center">
        <div class="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <i data-lucide="${icon || 'alert-triangle'}" class="w-7 h-7"></i>
        </div>
        <h3 class="text-lg font-bold text-slate-900 mb-2">${escapeHtml(title)}</h3>
        <p class="text-xs text-slate-500 mb-6 leading-relaxed">${escapeHtml(message)}</p>
        <button 
          onclick="window.app.navigateToCalendar()"
          class="px-5 py-2.5 rounded-xl bg-[#151E3B] text-white text-xs font-bold hover:bg-[#1E294B] transition-colors"
        >
          Voltar ao Calendário Público
        </button>
      </div>
    `;
  }
}
