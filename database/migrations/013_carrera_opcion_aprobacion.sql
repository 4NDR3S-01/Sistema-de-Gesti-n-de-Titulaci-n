-- ========================================================
-- MIGRACIÓN 013
-- Opción de aprobación por carrera y examen de carácter complexivo:
--  * Cada carrera define la opción de sus estudiantes (fila 1 del formato):
--    Software → Unidad de Titulación; Tecnologías de la Información → Trabajo de
--    Integración Curricular.
--  * Cada carrera indica si ofrece el «Examen de carácter complexivo».
--  * Un registro puede tener cualquiera de las tres opciones.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE careers
    ADD COLUMN IF NOT EXISTS approval_option VARCHAR(100) NOT NULL DEFAULT 'Trabajo de Integración Curricular';
ALTER TABLE careers
    ADD COLUMN IF NOT EXISTS offers_complexivo BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE careers DROP CONSTRAINT IF EXISTS chk_career_approval_option;
ALTER TABLE careers ADD CONSTRAINT chk_career_approval_option
    CHECK (approval_option IN ('Trabajo de Integración Curricular', 'Unidad de Titulación'));

UPDATE careers SET approval_option = 'Unidad de Titulación'
WHERE name = 'Software' AND approval_option <> 'Unidad de Titulación';

ALTER TABLE pat_registrations DROP CONSTRAINT IF EXISTS chk_pat_approval_option;
ALTER TABLE pat_registrations ADD CONSTRAINT chk_pat_approval_option
    CHECK (approval_option IN ('Trabajo de Integración Curricular', 'Unidad de Titulación',
                               'Examen de carácter complexivo'));

COMMIT;
