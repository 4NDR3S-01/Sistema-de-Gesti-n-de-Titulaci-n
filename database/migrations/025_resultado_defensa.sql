-- Resultado de la defensa: nota de cada integrante, segunda defensa y acta con número único.
BEGIN;

CREATE SEQUENCE IF NOT EXISTS acta_number_seq;

-- Un resultado por integrante y por defensa (la primera y las de recuperación).
-- Guarda una copia del tribunal y de las reglas usadas: si luego se reprograma o cambian
-- las reglas, el acta ya emitida no cambia.
CREATE TABLE IF NOT EXISTS defense_results (
    id SERIAL PRIMARY KEY,
    registration_id INTEGER NOT NULL REFERENCES pat_registrations(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    attempt SMALLINT NOT NULL CHECK (attempt BETWEEN 1 AND 5),
    outcome VARCHAR(10) NOT NULL CHECK (outcome IN ('APPROVED', 'FAILED', 'ABSENT', 'WITHDRAWN')),
    written_grade NUMERIC(4, 2) CHECK (written_grade BETWEEN 0 AND 10),
    oral_president NUMERIC(4, 2) CHECK (oral_president BETWEEN 0 AND 10),
    oral_member_one NUMERIC(4, 2) CHECK (oral_member_one BETWEEN 0 AND 10),
    oral_member_two NUMERIC(4, 2) CHECK (oral_member_two BETWEEN 0 AND 10),
    oral_grade NUMERIC(4, 2),
    final_grade NUMERIC(4, 2),
    written_weight SMALLINT NOT NULL,
    pass_grade NUMERIC(4, 2) NOT NULL,
    defense_date DATE NOT NULL,
    defense_time TIME NOT NULL,
    place VARCHAR(200),
    tutor VARCHAR(150),
    president VARCHAR(150),
    member_one VARCHAR(150),
    member_two VARCHAR(150),
    observations TEXT,
    acta_number VARCHAR(30) UNIQUE,
    recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (registration_id, student_id, attempt),
    -- Con nota solo si se presentó; sin nota si faltó o desistió.
    CHECK (
        (outcome IN ('APPROVED', 'FAILED') AND written_grade IS NOT NULL AND oral_president IS NOT NULL
            AND oral_member_one IS NOT NULL AND oral_member_two IS NOT NULL AND final_grade IS NOT NULL)
        OR (outcome IN ('ABSENT', 'WITHDRAWN') AND final_grade IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_defense_results_student ON defense_results(student_id);

DROP TRIGGER IF EXISTS update_defense_results_updated_at ON defense_results;
CREATE TRIGGER update_defense_results_updated_at
    BEFORE UPDATE ON defense_results
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- La web y la app se actualizan solas cuando se registra una nota.
DROP TRIGGER IF EXISTS sync_version ON defense_results;
CREATE TRIGGER sync_version AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON defense_results
    FOR EACH STATEMENT EXECUTE FUNCTION bump_sync_version();

COMMIT;
