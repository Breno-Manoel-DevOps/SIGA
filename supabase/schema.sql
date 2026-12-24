-- =============================================================================
-- SIGA - Sistema Integrado de Gestão de Ambientes (Instituto Consenso)
-- Schema SQL para Supabase (PostgreSQL)
-- Execute este script completo no SQL Editor do Supabase (uma única vez).
-- =============================================================================

-- 1. Tabela principal de reservas
CREATE TABLE IF NOT EXISTS public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol text NOT NULL UNIQUE,
  room_id text NOT NULL,
  event_name text NOT NULL,
  reservation_date date NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  participants integer NOT NULL CHECK (participants >= 1 AND participants <= 70),
  resources jsonb NOT NULL DEFAULT '{"videoconferencia":false,"gravacao":false,"transmissao":false}'::jsonb,
  requester_name text NOT NULL,
  requester_email text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Aprovada', 'Recusada', 'Expirada')),
  decision_token text NOT NULL UNIQUE,
  decided_by text,
  decided_at timestamptz,
  rejection_reason text,
  email_status text NOT NULL DEFAULT 'Pendente' CHECK (email_status IN ('Pendente', 'Enviado', 'Falhou')),
  email_error text,
  email_attempts integer NOT NULL DEFAULT 0,
  email_sent_at timestamptz,
  decision_email_status text CHECK (decision_email_status IN ('Pendente', 'Enviado', 'Falhou')),
  decision_email_error text,
  decision_email_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabela de controle sequencial de protocolos por ano (SIGA-AAAA-NNN)
CREATE TABLE IF NOT EXISTS public.protocol_counters (
  year integer PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0
);

-- 3. Índices de performance
CREATE INDEX IF NOT EXISTS idx_reservations_date_room_status
  ON public.reservations (reservation_date, room_id, status);

CREATE INDEX IF NOT EXISTS idx_reservations_protocol
  ON public.reservations (protocol);

CREATE INDEX IF NOT EXISTS idx_reservations_token
  ON public.reservations (decision_token);

-- 4. Segurança: Habilita Row Level Security (acesso exclusivo via Backend / Service Role)
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.protocol_counters ENABLE ROW LEVEL SECURITY;

-- 5. Função atômica para validar conflito de horário, gerar protocolo único e inserir reserva
CREATE OR REPLACE FUNCTION public.create_reservation_atomic(
  p_room_id text,
  p_event_name text,
  p_reservation_date date,
  p_start_time text,
  p_end_time text,
  p_participants integer,
  p_resources jsonb,
  p_requester_name text,
  p_requester_email text,
  p_notes text,
  p_decision_token text,
  p_protocol_year integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conflict public.reservations%ROWTYPE;
  v_seq integer;
  v_protocol text;
  v_created public.reservations%ROWTYPE;
BEGIN
  -- Serializa verificações concorrentes para o mesmo ambiente e data
  PERFORM pg_advisory_xact_lock(hashtext(p_room_id || ':' || p_reservation_date::text));

  -- Verifica se existe reserva Pendente ou Aprovada sobreposta no mesmo ambiente/data
  -- Reservas adjacentes (ex.: 10:00-11:00 e 11:00-12:00) são permitidas (estrito < e >)
  SELECT *
  INTO v_conflict
  FROM public.reservations
  WHERE room_id = p_room_id
    AND reservation_date = p_reservation_date
    AND status IN ('Pendente', 'Aprovada')
    AND p_start_time::time < end_time::time
    AND p_end_time::time > start_time::time
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'conflict', true,
      'conflicting_event', v_conflict.event_name,
      'conflicting_start', v_conflict.start_time,
      'conflicting_end', v_conflict.end_time,
      'conflicting_status', v_conflict.status
    );
  END IF;

  -- Incrementa sequencial do ano apenas quando não há conflito (não consome protocolo em falha)
  INSERT INTO public.protocol_counters (year, last_seq)
  VALUES (p_protocol_year, 1)
  ON CONFLICT (year) DO UPDATE
  SET last_seq = public.protocol_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  v_protocol := 'SIGA-' || p_protocol_year::text || '-' || lpad(v_seq::text, 3, '0');

  INSERT INTO public.reservations (
    protocol,
    room_id,
    event_name,
    reservation_date,
    start_time,
    end_time,
    participants,
    resources,
    requester_name,
    requester_email,
    notes,
    status,
    decision_token
  )
  VALUES (
    v_protocol,
    p_room_id,
    p_event_name,
    p_reservation_date,
    p_start_time,
    p_end_time,
    p_participants,
    COALESCE(p_resources, '{"videoconferencia":false,"gravacao":false,"transmissao":false}'::jsonb),
    p_requester_name,
    p_requester_email,
    COALESCE(p_notes, ''),
    'Pendente',
    p_decision_token
  )
  RETURNING * INTO v_created;

  RETURN jsonb_build_object(
    'conflict', false,
    'reservation', to_jsonb(v_created)
  );
END;
$$;

-- 6. Função atômica para aprovar, recusar ou expirar uma reserva pelo token
CREATE OR REPLACE FUNCTION public.decide_reservation_atomic(
  p_token text,
  p_action text,
  p_decided_by text,
  p_rejection_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.reservations%ROWTYPE;
  v_start_ts timestamptz;
  v_new_status text;
BEGIN
  SELECT *
  INTO v_row
  FROM public.reservations
  WHERE decision_token = p_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error_code', 'INVALID_TOKEN');
  END IF;

  IF v_row.status <> 'Pendente' THEN
    RETURN jsonb_build_object(
      'error_code', 'ALREADY_DECIDED',
      'reservation', to_jsonb(v_row)
    );
  END IF;

  v_start_ts := ((v_row.reservation_date::text || ' ' || v_row.start_time || ':00')::timestamp AT TIME ZONE 'America/Sao_Paulo');

  IF v_start_ts < now() THEN
    UPDATE public.reservations
    SET status = 'Expirada',
        decided_at = now(),
        notes = CASE
          WHEN notes = '' THEN '[Expirada automaticamente: horário de início ultrapassado]'
          ELSE notes || ' [Expirada automaticamente: horário de início ultrapassado]'
        END
    WHERE id = v_row.id
    RETURNING * INTO v_row;

    RETURN jsonb_build_object(
      'error_code', 'EXPIRED',
      'reservation', to_jsonb(v_row)
    );
  END IF;

  IF p_action = 'recusar' AND COALESCE(trim(p_rejection_reason), '') = '' THEN
    RETURN jsonb_build_object('error_code', 'MISSING_REASON');
  END IF;

  IF p_action = 'aprovar' THEN
    v_new_status := 'Aprovada';
  ELSIF p_action = 'recusar' THEN
    v_new_status := 'Recusada';
  ELSE
    RETURN jsonb_build_object('error_code', 'INVALID_ACTION');
  END IF;

  UPDATE public.reservations
  SET status = v_new_status,
      decided_by = COALESCE(NULLIF(trim(p_decided_by), ''), 'Administração (Contato@institutoconsenso.org.br)'),
      decided_at = now(),
      rejection_reason = CASE WHEN v_new_status = 'Recusada' THEN trim(p_rejection_reason) ELSE NULL END
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'error_code', NULL,
    'reservation', to_jsonb(v_row)
  );
END;
$$;

-- 7. Permissões explícitas para o backend (role service_role)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.reservations TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.protocol_counters TO service_role;
GRANT EXECUTE ON FUNCTION public.create_reservation_atomic(text, text, date, text, text, integer, jsonb, text, text, text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.decide_reservation_atomic(text, text, text, text) TO service_role;
