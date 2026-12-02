-- ========================================================
-- MIGRACIÓN 014
-- Los datos informativos del formato pasan al perfil del estudiante:
--  * students.personal_data: lo que llena el estudiante (nacimiento, nacionalidad,
--    estado civil, residencia, discapacidad y NEE).
--  * students.parallel y students.academic_period: los registra secretaría.
--    El nivel se sigue derivando del semestre de la ficha.
--  * pat_members.extra_data queda como copia congelada al enviar el registro.
-- Se copian los datos del registro más reciente de cada estudiante.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE students ADD COLUMN IF NOT EXISTS personal_data JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE students ADD COLUMN IF NOT EXISTS parallel VARCHAR(10);
ALTER TABLE students ADD COLUMN IF NOT EXISTS academic_period VARCHAR(10);

WITH latest AS (
    SELECT DISTINCT ON (m.student_id) m.student_id, m.extra_data
    FROM pat_members m
    WHERE m.extra_data <> '{}'::jsonb
    ORDER BY m.student_id, m.id DESC
)
UPDATE students s
SET personal_data = CASE
        WHEN s.personal_data = '{}'::jsonb
        THEN l.extra_data - 'level' - 'parallel' - 'academicPeriod' - 'identity'
        ELSE s.personal_data
    END,
    parallel = COALESCE(s.parallel, NULLIF(l.extra_data->>'parallel', '')),
    academic_period = COALESCE(s.academic_period, NULLIF(l.extra_data->>'academicPeriod', ''))
FROM latest l
WHERE l.student_id = s.id;

COMMIT;
