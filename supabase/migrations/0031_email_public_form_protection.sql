-- EMAIL-6: durable, privacy-preserving rate limit for the public form endpoint.
BEGIN;

CREATE TABLE IF NOT EXISTS public.email_form_submission_window (
  form_id         uuid NOT NULL REFERENCES public.email_form (id) ON DELETE CASCADE,
  fingerprint     text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
  window_started  timestamptz NOT NULL,
  attempts        integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  rejected_at     timestamptz,
  PRIMARY KEY (form_id, fingerprint, window_started)
);

ALTER TABLE public.email_form_submission_window ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_form_submission_window FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.reserve_email_form_submission(
  p_form_id uuid,
  p_fingerprint text,
  p_limit integer DEFAULT 10,
  p_window_seconds integer DEFAULT 60
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_window timestamptz;
  v_attempts integer;
BEGIN
  IF p_fingerprint !~ '^[a-f0-9]{64}$' OR p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid_rate_limit_input';
  END IF;
  v_window := to_timestamp(
    floor(extract(epoch FROM clock_timestamp()) / p_window_seconds) * p_window_seconds
  );
  INSERT INTO public.email_form_submission_window (
    form_id, fingerprint, window_started, attempts
  ) VALUES (p_form_id, p_fingerprint, v_window, 1)
  ON CONFLICT (form_id, fingerprint, window_started)
  DO UPDATE SET attempts = email_form_submission_window.attempts + 1
  RETURNING attempts INTO v_attempts;

  IF v_attempts > p_limit THEN
    UPDATE public.email_form_submission_window
       SET rejected_at = COALESCE(rejected_at, clock_timestamp())
     WHERE form_id = p_form_id
       AND fingerprint = p_fingerprint
       AND window_started = v_window;
    RETURN false;
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_email_form_submission(uuid, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_email_form_submission(uuid, text, integer, integer) TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_form_submission_window TO service_role;

COMMIT;
