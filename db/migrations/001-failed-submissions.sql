-- Lets the worker give up on a submission it repeatedly cannot judge.
-- Safe to run more than once. New databases get this from schema.sql.
BEGIN;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE submissions DROP CONSTRAINT IF EXISTS submissions_status_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_status_check
  CHECK (status IN ('PENDING', 'RUNNING', 'DONE', 'FAILED'));
COMMIT;
