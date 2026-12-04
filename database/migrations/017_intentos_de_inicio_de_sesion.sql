CREATE TABLE IF NOT EXISTS login_attempts (
    attempt_key VARCHAR(70) PRIMARY KEY,
    failures INTEGER NOT NULL CHECK (failures > 0),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS login_attempts_expires_at_idx ON login_attempts (expires_at);
