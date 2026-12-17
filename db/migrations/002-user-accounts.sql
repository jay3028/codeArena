-- User accounts, and who made each submission. Safe to run more than once.
-- New databases get this from schema.sql.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id            integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      text        NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,30}$'),
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- Names that differ only in case are the same name.
CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users (lower(username));
-- Empty for submissions made before there were accounts.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS submissions_user_idx ON submissions (user_id, id DESC);
COMMIT;
