# SIGA – Sistema Integrado de Gestão de Ambientes
## Produção · Instituto Consenso (Convergência em Saúde)

![Logo Instituto Consenso](assets/logo.png)

---

## 📌 1. Visão Geral

O **SIGA (Sistema Integrado de Gestão de Ambientes)** gerencia as reservas dos **7 espaços físicos** do **Instituto Consenso**, com persistência em banco de dados PostgreSQL (**Supabase**), APIs serverless na **Vercel** e envio de notificações e links de autorização via **Nodemailer (SMTP)**.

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
  - `POST /api/reservations` — valida regras de negócio (horário de Brasília), verifica conflito atomicamente, gera protocolo único e dispara o e-mail de autorização via SMTP.
  - `GET /api/decision` & `POST /api/decision` — validação segura por token único e aprovação/recusa sem login com disparo de comprovante por e-mail.
  - `POST /api/resend` — reenvio manual de notificação para reservas pendentes.
  - `GET /api/health` — diagnóstico de conexão com Supabase e autenticação SMTP (Nodemailer).
- **Banco de Dados:** Supabase (PostgreSQL) com funções atômicas (`create_reservation_atomic` e `decide_reservation_atomic`) para evitar reservas simultâneas conflitantes.
- **E-mails:** Nodemailer via SMTP (compatível com Gmail + Senha de App, Outlook, Titan, etc., sem depender de acesso ao DNS do domínio).

---

## 🚀 4. Configuração para Colocar no Ar (Passo a Passo)

### Passo 1: Criar o Banco no Supabase
1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto.
2. No menu lateral, entre em **SQL Editor** ➔ **New query**.
3. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](supabase/schema.sql), cole no editor e clique em **Run**.
4. Vá em **Project Settings** ➔ **API** e copie:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret** (`SUPABASE_SERVICE_ROLE_KEY`)

### Passo 2: Criar um E-mail Dedicado para o Sistema (Gmail + Senha de App)
1. Crie uma conta Gmail gratuita exclusiva para o sistema (ex.: `siga.institutoconsenso@gmail.com`).
2. Acesse **Gerenciar sua Conta do Google** ➔ **Segurança** e ative a **Verificação em duas etapas**.
3. Após ativar, pesquise por **"Senhas de app"** (ou acesse `myaccount.google.com/apppasswords`), dê o nome `SIGA` e gere a senha de 16 caracteres.

### Passo 3: Variáveis de Ambiente na Vercel
No painel do projeto na **Vercel** ➔ **Settings** ➔ **Environment Variables**, cadastre:

| Variável | Valor |
| :--- | :--- |
| `SUPABASE_URL` | URL do seu projeto no Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave `service_role` do Supabase |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` |
| `SMTP_USER` | O e-mail criado (ex.: `siga.institutoconsenso@gmail.com`) |
| `SMTP_PASS` | A senha de app de 16 caracteres (sem espaços) |
| `EMAIL_FROM` | `SIGA Instituto Consenso <siga.institutoconsenso@gmail.com>` |
| `ADMIN_EMAIL` | E-mail que receberá os pedidos de aprovação (pode ser o próprio `siga.institutoconsenso@gmail.com` ou `Contato@institutoconsenso.org.br`) |

> **Observação:** Remova a variável antiga `RESEND_API_KEY` caso ainda esteja cadastrada na Vercel.

Após salvar as variáveis, faça um **Redeploy** na Vercel (ou push na branch `main`) e acesse `/api/health` no seu domínio para confirmar `"ok": true` e `"smtpConnected": true`.
