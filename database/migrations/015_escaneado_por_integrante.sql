-- ========================================================
-- MIGRACIÓN 015
-- Cada integrante presenta su propio formato (Nota 2 del PAT-04-F-002): el
-- escaneado firmado pasa a ser de un integrante, no del registro.
-- El escaneado existente se asigna a quien lo subió; si no se puede saber, al autor.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE pat_scans ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id) ON DELETE CASCADE;

UPDATE pat_scans sc
SET student_id = COALESCE(
    (SELECT m.student_id FROM pat_members m JOIN students s ON s.id = m.student_id
     WHERE m.registration_id = sc.registration_id AND s.user_id = sc.uploaded_by AND m.status <> 'DECLINED'
     LIMIT 1),
    (SELECT r.student_id FROM pat_registrations r WHERE r.id = sc.registration_id)
)
WHERE sc.student_id IS NULL;

ALTER TABLE pat_scans ALTER COLUMN student_id SET NOT NULL;
ALTER TABLE pat_scans DROP CONSTRAINT IF EXISTS pat_scans_pkey;
ALTER TABLE pat_scans ADD CONSTRAINT pat_scans_pkey PRIMARY KEY (registration_id, student_id);

COMMIT;
