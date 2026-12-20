-- What each user has solved, bookmarked and studied, kept so that it follows them
-- to other browsers and devices. Safe to run more than once.
-- New databases get this from schema.sql.
BEGIN;
CREATE TABLE IF NOT EXISTS user_progress (
  user_id    integer     PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  -- The browser's progress, as it keeps it. The server does not read inside it.
  data       jsonb       NOT NULL,
  -- Goes up by one on every save. A save that names an older version is refused.
  version    integer     NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
