# SIGA – Sistema Integrado de Gestão de Ambientes
## Produção · Instituto Consenso (Convergência em Saúde)

![Logo Instituto Consenso](assets/logo.png)

---

## 📌 1. Visão Geral

O **SIGA (Sistema Integrado de Gestão de Ambientes)** gerencia as reservas dos **7 espaços físicos** do **Instituto Consenso**, com persistência em banco de dados PostgreSQL (**Supabase**), APIs serverless na **Vercel** e envio de notificações e links de autorização via **Resend** diretamente para **`Contato@institutoconsenso.org.br`**.

---

## 🏛️ 2. Ambientes Gerenciados

| Ambiente | Capacidade Máxima | Antecedência Mínima | Videoconferência | Gravação ao Vivo | Transmissão |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Sala 1** | 20 pessoas | 30 minutos | Sim | Não | Não |
| **Sala 2** | 10 pessoas | 30 minutos | Sim | Não | Não |
| **Sala 3** | 5 pessoas | 30 minutos | Sim | Não | Não |
| **Sala 4** | 5 pessoas | 30 minutos | Não | Não | Não |
| **Sala de Podcast** | 4 pessoas | 24 horas | Não | Não | Não |
| **Auditório** | 70 pessoas | 24 horas | Sim | Sim | Sim |
| **Varanda Externa** | 70 pessoas | 24 horas | Não | Não | Não |

---

## ⚙️ 3. Arquitetura de Produção

- **Frontend:** HTML5, Tailwind CSS, Lucide Icons e JavaScript ES6+ modular.
- **Backend (Vercel Serverless Functions em `api/`):**
  - `GET /api/reservations` — lista reservas públicas e consulta por protocolo (`?protocol=SIGA-AAAA-NNN`).
  - `POST /api/reservations` — valida regras de negócio (horário de Brasília), verifica conflito atomicamente, gera protocolo único e dispara o e-mail de autorização para `Contato@institutoconsenso.org.br`.
  - `GET /api/decision` & `POST /api/decision` — validação segura por token único e aprovação/recusa sem login com disparo de comprovante por e-mail.
  - `POST /api/resend` — reenvio manual de notificação para reservas pendentes.
  - `GET /api/health` — diagnóstico de conexão com Supabase e Resend.
- **Banco de Dados:** Supabase (PostgreSQL) com funções atômicas (`create_reservation_atomic` e `decide_reservation_atomic`) para evitar reservas simultâneas conflitantes.
- **E-mails:** Resend enviando para `Contato@institutoconsenso.org.br`.

---

## 🚀 4. Configuração para Colocar no Ar (Passo a Passo)

### Passo 1: Criar o Banco no Supabase
1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto.
2. No menu lateral, entre em **SQL Editor** ➔ **New query**.
3. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](supabase/schema.sql), cole no editor e clique em **Run**.
4. Vá em **Project Settings** ➔ **API** e copie:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret** (`SUPABASE_SERVICE_ROLE_KEY`)

### Passo 2: Configurar o Envio de E-mails no Resend
1. Acesse [resend.com](https://resend.com) e crie sua conta.
2. Gere uma chave em **API Keys** (`RESEND_API_KEY`).
3. Em **Domains**, adicione e valide o domínio `institutoconsenso.org.br` (inserindo os registros DNS SPF/DKIM) para poder enviar usando `siga@institutoconsenso.org.br` para `Contato@institutoconsenso.org.br`.
   > **Nota:** Enquanto o domínio não estiver verificado no DNS, o Resend permite testar apenas enviando de `onboarding@resend.dev` para o e-mail cadastrado na própria conta Resend.

### Passo 3: Variáveis de Ambiente na Vercel
No painel do projeto na **Vercel** ➔ **Settings** ➔ **Environment Variables**, cadastre:

| Variável | Valor |
| :--- | :--- |
| `SUPABASE_URL` | URL do seu projeto no Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave `service_role` do Supabase |
| `RESEND_API_KEY` | Sua API Key do Resend |
| `EMAIL_FROM` | `SIGA Instituto Consenso <siga@institutoconsenso.org.br>` |
| `ADMIN_EMAIL` | `Contato@institutoconsenso.org.br` |

Após salvar as variáveis, faça um **Redeploy** na Vercel (ou push na branch `main`) e acesse `/api/health` no seu domínio para confirmar `"ok": true`.
