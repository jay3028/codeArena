CREATE TABLE problems (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title           text    NOT NULL UNIQUE,
  statement       text    NOT NULL,
  time_limit_ms   integer NOT NULL DEFAULT 2000 CHECK (time_limit_ms > 0),
  memory_limit_mb integer NOT NULL DEFAULT 256  CHECK (memory_limit_mb > 0)
);

-- Rows with is_sample = false are hidden: only the judge worker may read them.
CREATE TABLE test_cases (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id      integer NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
  input           text    NOT NULL,
  expected_output text    NOT NULL,
  is_sample       boolean NOT NULL DEFAULT false,
  position        integer NOT NULL CHECK (position > 0),
  UNIQUE (problem_id, position)
);

CREATE TABLE users (
  id            integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      text        NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,30}$'),
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- Names that differ only in case are the same name.
CREATE UNIQUE INDEX users_username_idx ON users (lower(username));

CREATE TABLE submissions (
  id          integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id  integer     NOT NULL REFERENCES problems (id),
  -- Empty for submissions made before there were accounts.
  user_id     integer     REFERENCES users (id) ON DELETE CASCADE,
  language    text        NOT NULL CHECK (language IN ('cpp', 'python')),
  source_code text        NOT NULL,
  status      text        NOT NULL DEFAULT 'PENDING'
                          -- FAILED: the judge itself could not process it.
                          CHECK (status IN ('PENDING', 'RUNNING', 'DONE', 'FAILED')),
  attempts    integer     NOT NULL DEFAULT 0,
  verdict     text        CHECK (verdict IN (
                            'ACCEPTED',
                            'WRONG_ANSWER',
                            'TIME_LIMIT_EXCEEDED',
                            'RUNTIME_ERROR',
                            'COMPILATION_ERROR'
                          )),
  runtime_ms  integer     CHECK (runtime_ms >= 0),
  failed_test integer     CHECK (failed_test > 0),
  message     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  -- A verdict exists exactly when judging has finished.
  CHECK ((status = 'DONE') = (verdict IS NOT NULL))
);

CREATE INDEX submissions_problem_created_idx ON submissions (problem_id, created_at);
CREATE INDEX submissions_user_idx ON submissions (user_id, id DESC);

-- What each user has solved, bookmarked and studied, so that it follows them to
-- other browsers and devices.
CREATE TABLE user_progress (
  user_id    integer     PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  -- The browser's progress, as it keeps it. The server does not read inside it.
  data       jsonb       NOT NULL,
  -- Goes up by one on every save. A save that names an older version is refused.
  version    integer     NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
