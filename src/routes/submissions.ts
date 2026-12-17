import express, { Router } from "express";
import { requireUser, type User } from "../auth.js";
import { config } from "../config.js";
import { pool } from "../db.js";
import { parseId } from "../ids.js";
import { enqueue } from "../queue.js";
import { rateLimit } from "../rate-limit.js";
import { readSource } from "./source.js";

export const submissionsRouter = Router();

const limitSubmits = rateLimit(config.submitRatePerMinute, 60_000, "Too many submissions, try again later");
const HISTORY_LIMIT = 50;

// The body limit is larger than the code limit because JSON escaping adds bytes.
submissionsRouter.post("/", requireUser, limitSubmits, express.json({ limit: "200kb" }), async (req, res) => {
  const source = readSource(req.body);
  if ("error" in source) {
    res.status(source.status).json({ error: source.error });
    return;
  }
  const { problemId, language, code } = source;

  // Soft cap: requests arriving together can pass it by a few.
  const backlog = await pool.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM submissions WHERE status IN ('PENDING', 'RUNNING')",
  );
  if (backlog.rows[0]!.count >= config.maxPendingSubmissions) {
    res.status(503).set("Retry-After", "30").json({ error: "The judge queue is full, try again later" });
    return;
  }

  // A problem without tests cannot be judged, so it does not accept submissions.
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO submissions (problem_id, language, source_code, user_id)
     SELECT $1::int, $2, $3, $4
      WHERE EXISTS (SELECT 1 FROM test_cases WHERE problem_id = $1::int)
     RETURNING id`,
    [problemId, language, code, (res.locals.user as User).id],
  );
  const submission = rows[0];
  if (!submission) {
    res.status(404).json({ error: "Problem not found" });
    return;
  }

  // Not awaited, so the reply never waits for Redis. If this fails, the row is
  // already saved and the worker's sweeper queues it later.
  enqueue(submission.id).catch((err: Error) => {
    console.error(`Could not queue submission ${submission.id}: ${err.message}`);
  });

  res.status(202).location(`/submissions/${submission.id}`).json({ id: submission.id });
});

// The signed-in user's latest submissions, newest first.
submissionsRouter.get("/", requireUser, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.problem_id, p.title, s.language, s.status, s.verdict,
            s.runtime_ms, s.failed_test, s.message, s.created_at
       FROM submissions s
       JOIN problems p ON p.id = s.problem_id
      WHERE s.user_id = $1
      ORDER BY s.id DESC
      LIMIT $2`,
    [(res.locals.user as User).id, HISTORY_LIMIT],
  );
  res.json(rows);
});

// What the signed-in user's finished submissions add up to, one row a problem.
// Compilation errors are left out of the tries, but counted on their own.
submissionsRouter.get("/stats", requireUser, async (_req, res) => {
  const { rows } = await pool.query(
    `WITH mine AS (
       SELECT problem_id, verdict, created_at,
              -- Which try this was, not counting code that did not compile.
              count(*) FILTER (WHERE verdict <> 'COMPILATION_ERROR')
                OVER (PARTITION BY problem_id ORDER BY id) AS try
         FROM submissions
        WHERE user_id = $1 AND status = 'DONE'
     )
     SELECT m.problem_id, p.title,
            count(*) FILTER (WHERE verdict <> 'COMPILATION_ERROR')::int AS attempts,
            (min(try) FILTER (WHERE verdict = 'ACCEPTED'))::int AS attempts_to_accept,
            count(*) FILTER (WHERE verdict = 'WRONG_ANSWER')::int AS wrong_answer,
            count(*) FILTER (WHERE verdict = 'TIME_LIMIT_EXCEEDED')::int AS time_limit,
            count(*) FILTER (WHERE verdict = 'RUNTIME_ERROR')::int AS runtime_error,
            count(*) FILTER (WHERE verdict = 'COMPILATION_ERROR')::int AS compile_error,
            min(created_at) FILTER (WHERE verdict = 'ACCEPTED') AS first_accepted_at,
            max(created_at) AS last_at
       FROM mine m
       JOIN problems p ON p.id = m.problem_id
      GROUP BY m.problem_id, p.title
      ORDER BY m.problem_id`,
    [(res.locals.user as User).id],
  );
  res.json(rows);
});

// When the signed-in user's recent submissions were judged, and how they ended,
// for the weekly chart. Which week each belongs to is worked out in the browser,
// so that it uses the user's own time zone.
const ACTIVITY_DAYS = 90;
submissionsRouter.get("/activity", requireUser, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT created_at AS at, verdict
       FROM submissions
      WHERE user_id = $1 AND status = 'DONE'
        AND created_at > now() - make_interval(days => $2)
      ORDER BY id
      LIMIT 5000`,
    [(res.locals.user as User).id, ACTIVITY_DAYS],
  );
  res.json(rows);
});

submissionsRouter.get("/:id", requireUser, async (req, res) => {
  const id = parseId(String(req.params.id));
  if (id === null) {
    res.status(400).json({ error: "Submission id must be a positive integer" });
    return;
  }

  // Another user's id answers like one that does not exist.
  const { rows } = await pool.query(
    `SELECT id, problem_id, language, source_code, status, verdict, runtime_ms,
            failed_test, message, created_at
       FROM submissions
      WHERE id = $1 AND user_id = $2`,
    [id, (res.locals.user as User).id],
  );
  if (rows.length === 0) {
    res.status(404).json({ error: "Submission not found" });
    return;
  }
  res.json(rows[0]);
});
