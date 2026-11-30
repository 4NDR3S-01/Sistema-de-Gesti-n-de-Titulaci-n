-- ========================================================
-- MIGRACIÓN 010
-- Formato PAT-04-F-002 V3 (modelo entregado por la Comisión):
--  * Solo tres modalidades: «Artículo científico», «Sistematización de experiencias» y
--    «Desarrollo o Implementación de proceso, producto, servicio, patente, software.»
--    (la lista vive en src/lib/pat-options.ts). Los registros con otra modalidad la
--    conservan, pero al editarlos deberán elegir una vigente.
--  * La opción de aprobación sigue siendo TIC o Unidad de Titulación; el «Examen de
--    carácter complexivo» es una fila fija del PDF, no una opción.
-- Es idempotente.
-- ========================================================

BEGIN;

UPDATE pat_registrations
SET modality = 'Artículo científico'
WHERE modality = 'Escritura de Artículo Científico o Capítulo de Libro';

-- Por si una base llegó a guardar el complexivo como opción, vuelve a las dos del formato.
ALTER TABLE pat_registrations DROP CONSTRAINT IF EXISTS chk_pat_approval_option;
UPDATE pat_registrations
SET approval_option = 'Unidad de Titulación'
WHERE approval_option NOT IN ('Trabajo de Integración Curricular', 'Unidad de Titulación');
ALTER TABLE pat_registrations ADD CONSTRAINT chk_pat_approval_option
    CHECK (approval_option IN ('Trabajo de Integración Curricular', 'Unidad de Titulación'));

COMMIT;
