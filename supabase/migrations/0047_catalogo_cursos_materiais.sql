-- Migration 0047 — Structured courses and private course materials
-- Story 1.6: course profile, modules, versioned materials and Storage policies.

BEGIN;

CREATE TABLE IF NOT EXISTS public.curso (
  id                 uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  codigo             text UNIQUE,
  nome               text NOT NULL CHECK (length(trim(nome)) > 0),
  objetivo           text,
  publico_alvo       text,
  pre_requisitos     text,
  carga_horaria      numeric(8,2) CHECK (carga_horaria IS NULL OR carga_horaria > 0),
  ementa             text,
  resultados_esperados text,
  observacoes        text,
  ativo              boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.oferta
  ADD COLUMN IF NOT EXISTS curso_id uuid REFERENCES public.curso(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_oferta_curso_id ON public.oferta(curso_id)
  WHERE curso_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.curso_modulo (
  id             uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  curso_id       uuid NOT NULL REFERENCES public.curso(id) ON DELETE CASCADE,
  ordem          integer NOT NULL CHECK (ordem >= 1),
  titulo         text NOT NULL CHECK (length(trim(titulo)) > 0),
  descricao      text,
  carga_horaria  numeric(8,2) CHECK (carga_horaria IS NULL OR carga_horaria > 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curso_modulo_ordem_unica UNIQUE (curso_id, ordem)
);

CREATE INDEX IF NOT EXISTS idx_curso_modulo_curso_ordem
  ON public.curso_modulo(curso_id, ordem);

CREATE TABLE IF NOT EXISTS public.curso_material_tipo (
  slug        text PRIMARY KEY CHECK (slug = lower(slug) AND length(trim(slug)) > 0),
  nome        text NOT NULL,
  ativo       boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.curso_material_tipo(slug, nome) VALUES
  ('apostila', 'Apostila'),
  ('slides', 'Slides'),
  ('exercicios', 'Exercícios'),
  ('gabarito', 'Gabarito'),
  ('plano_de_aula', 'Plano de aula'),
  ('material_de_apoio', 'Material de apoio'),
  ('outro', 'Outro')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.curso_material (
  id             uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  curso_id       uuid NOT NULL REFERENCES public.curso(id) ON DELETE CASCADE,
  logical_key    text NOT NULL CHECK (length(trim(logical_key)) > 0),
  tipo_slug      text NOT NULL REFERENCES public.curso_material_tipo(slug) ON DELETE RESTRICT,
  titulo         text NOT NULL CHECK (length(trim(titulo)) > 0),
  nome_original  text NOT NULL,
  storage_path   text NOT NULL UNIQUE,
  mime_type      text NOT NULL,
  tamanho_bytes  bigint NOT NULL CHECK (tamanho_bytes >= 0),
  sha256         char(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  origem         text NOT NULL DEFAULT 'upload' CHECK (origem IN ('upload', 'gerado')),
  versao         integer NOT NULL CHECK (versao >= 1),
  vigente        boolean NOT NULL DEFAULT true,
  created_by     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  archived_at    timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_curso_material_vigente_unica
  ON public.curso_material(curso_id, logical_key) WHERE vigente;
CREATE INDEX IF NOT EXISTS idx_curso_material_curso_tipo
  ON public.curso_material(curso_id, tipo_slug, created_at DESC);

DROP TRIGGER IF EXISTS trg_curso_updated_at ON public.curso;
CREATE TRIGGER trg_curso_updated_at BEFORE UPDATE ON public.curso
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_curso_modulo_updated_at ON public.curso_modulo;
CREATE TRIGGER trg_curso_modulo_updated_at BEFORE UPDATE ON public.curso_modulo
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.curso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso FORCE ROW LEVEL SECURITY;
ALTER TABLE public.curso_modulo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso_modulo FORCE ROW LEVEL SECURITY;
ALTER TABLE public.curso_material_tipo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso_material_tipo FORCE ROW LEVEL SECURITY;
ALTER TABLE public.curso_material ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso_material FORCE ROW LEVEL SECURITY;

-- RLS decides which gestor rows are visible; table privileges make the
-- authenticated CRUD contract reachable through PostgREST.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.curso,
  public.curso_modulo,
  public.curso_material_tipo,
  public.curso_material
TO authenticated, service_role;

DROP POLICY IF EXISTS curso_all_gestor ON public.curso;
CREATE POLICY curso_all_gestor ON public.curso FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS curso_modulo_all_gestor ON public.curso_modulo;
CREATE POLICY curso_modulo_all_gestor ON public.curso_modulo FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS curso_material_tipo_all_gestor ON public.curso_material_tipo;
CREATE POLICY curso_material_tipo_all_gestor ON public.curso_material_tipo FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS curso_material_all_gestor ON public.curso_material;
CREATE POLICY curso_material_all_gestor ON public.curso_material FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

INSERT INTO storage.buckets(id, name, public)
VALUES ('catalogo-materiais', 'catalogo-materiais', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS catalogo_materials_select_gestor ON storage.objects;
CREATE POLICY catalogo_materials_select_gestor ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'catalogo-materiais' AND public.is_gestor_interno());
DROP POLICY IF EXISTS catalogo_materials_insert_gestor ON storage.objects;
CREATE POLICY catalogo_materials_insert_gestor ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'catalogo-materiais' AND public.is_gestor_interno());
DROP POLICY IF EXISTS catalogo_materials_update_gestor ON storage.objects;
CREATE POLICY catalogo_materials_update_gestor ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'catalogo-materiais' AND public.is_gestor_interno())
  WITH CHECK (bucket_id = 'catalogo-materiais' AND public.is_gestor_interno());
DROP POLICY IF EXISTS catalogo_materials_delete_gestor ON storage.objects;
CREATE POLICY catalogo_materials_delete_gestor ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'catalogo-materiais' AND public.is_gestor_interno());

CREATE OR REPLACE FUNCTION public.registrar_versao_curso_material(
  p_curso_id uuid,
  p_logical_key text,
  p_tipo_slug text,
  p_titulo text,
  p_nome_original text,
  p_storage_path text,
  p_mime_type text,
  p_tamanho_bytes bigint,
  p_sha256 text,
  p_origem text DEFAULT 'upload'
)
RETURNS public.curso_material
LANGUAGE plpgsql
AS $$
DECLARE
  v_material public.curso_material;
  v_lock_key bigint;
BEGIN
  IF NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'curso_material_not_authorized';
  END IF;
  IF p_storage_path NOT LIKE 'cursos/' || p_curso_id::text || '/%' THEN
    RAISE EXCEPTION 'curso_material_invalid_storage_path';
  END IF;

  v_lock_key := hashtextextended(p_curso_id::text || ':' || p_logical_key, 0);
  PERFORM pg_advisory_xact_lock(v_lock_key);

  UPDATE public.curso_material
     SET vigente = false, archived_at = now()
   WHERE curso_id = p_curso_id AND logical_key = p_logical_key AND vigente;

  INSERT INTO public.curso_material(
    curso_id, logical_key, tipo_slug, titulo, nome_original, storage_path,
    mime_type, tamanho_bytes, sha256, origem, versao, vigente, created_by
  )
  SELECT
    p_curso_id, p_logical_key, p_tipo_slug, p_titulo, p_nome_original, p_storage_path,
    p_mime_type, p_tamanho_bytes, p_sha256, p_origem,
    COALESCE(MAX(versao), 0) + 1, true, auth.uid()
    FROM public.curso_material
   WHERE curso_id = p_curso_id AND logical_key = p_logical_key;

  SELECT * INTO v_material FROM public.curso_material WHERE storage_path = p_storage_path;
  RETURN v_material;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_versao_curso_material(uuid, text, text, text, text, text, text, bigint, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_versao_curso_material(uuid, text, text, text, text, text, text, bigint, text, text) TO authenticated;

COMMIT;
