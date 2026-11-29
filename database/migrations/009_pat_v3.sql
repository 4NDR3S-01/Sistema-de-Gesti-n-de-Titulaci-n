-- ========================================================
-- MIGRACIÓN 009
-- Formato PAT-04-F-002 versión 3:
--  * Opciones de aprobación: Trabajo de Integración Curricular / Unidad de Titulación.
--  * Línea de investigación, título del tutor y articulaciones como texto.
--  * La propuesta (800-1.200 palabras) se guarda en "problem".
--  * Discapacidad múltiple y NEE en extra_data.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE pat_registrations ADD COLUMN IF NOT EXISTS research_line VARCHAR(150);
ALTER TABLE pat_registrations ADD COLUMN IF NOT EXISTS requested_tutor_title VARCHAR(200);
ALTER TABLE pat_registrations ADD COLUMN IF NOT EXISTS articulation_details JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Modalidad y propuesta no aplican a la Unidad de Titulación.
ALTER TABLE pat_registrations ALTER COLUMN modality DROP NOT NULL;
ALTER TABLE pat_registrations ALTER COLUMN problem DROP NOT NULL;

ALTER TABLE pat_registrations DROP CONSTRAINT IF EXISTS chk_pat_approval_option;
UPDATE pat_registrations
SET approval_option = 'Unidad de Titulación'
WHERE approval_option <> 'Trabajo de Integración Curricular';
ALTER TABLE pat_registrations ADD CONSTRAINT chk_pat_approval_option
    CHECK (approval_option IN ('Trabajo de Integración Curricular', 'Unidad de Titulación'));

-- Las casillas de articulación antiguas pasan a claves vacías que el estudiante completa.
UPDATE pat_registrations r
SET articulation_details = (
    SELECT COALESCE(jsonb_object_agg(a, ''), '{}'::jsonb)
    FROM unnest(r.articulations) AS a
    WHERE a IN ('investigacion', 'vinculacion', 'docencia')
)
WHERE r.articulation_details = '{}'::jsonb AND cardinality(r.articulations) > 0;

-- Discapacidad única -> lista de discapacidades con los nombres del V3.
UPDATE pat_members
SET extra_data = (extra_data - 'disabilityType' - 'disabilityDegree')
    || jsonb_build_object('disabilities', jsonb_build_array(jsonb_build_object(
         'type', CASE extra_data->>'disabilityType'
                   WHEN 'Psicológica' THEN 'Psicosocial'
                   WHEN 'Lengua' THEN 'Lenguaje'
                   WHEN 'Otras' THEN 'Múltiple'
                   ELSE extra_data->>'disabilityType'
                 END,
         'degree', COALESCE(NULLIF(extra_data->>'disabilityDegree', '')::int, 1))))
WHERE COALESCE(extra_data->>'disabilityType', '') <> '';

-- Campos que el V3 ya no trae.
UPDATE pat_members
SET extra_data = extra_data - 'curso' - 'votingCertificate' - 'disabilityType' - 'disabilityDegree'
WHERE extra_data ?| ARRAY['curso', 'votingCertificate', 'disabilityType', 'disabilityDegree'];

COMMIT;
