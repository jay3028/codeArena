import express, { Router } from "express";
import { config } from "../config.js";
import { pool } from "../db.js";
import { parseId } from "../ids.js";
import { enqueue } from "../queue.js";
import { rateLimit } from "../rate-limit.js";

export const submissionsRouter = Router();

const MAX_CODE_BYTES = 64 * 1024;
const limitSubmits = rateLimit(config.submitRatePerMinute, 60_000);

// The body limit is larger than the code limit because JSON escaping adds bytes.
submissionsRouter.post("/", limitSubmits, express.json({ limit: "200kb" }), async (req, res) => {
  const { problem_id: problemId, language, code } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof problemId !== "number" || parseId(String(problemId)) === null) {
    res.status(400).json({ error: "problem_id must be a positive integer" });
    return;
  }
  if (language !== "cpp" && language !== "python") {
    res.status(400).json({ error: 'language must be "cpp" or "python"' });
    return;
  }
  // PostgreSQL text cannot hold a NUL character.
  if (typeof code !== "string" || code.trim() === "" || code.includes("\0")) {
    res.status(400).json({ error: "code must be non-empty text" });
    return;
  }
  if (Buffer.byteLength(code) > MAX_CODE_BYTES) {
    res.status(413).json({ error: "code must be at most 64 KB" });
    return;
  }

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
    `INSERT INTO submissions (problem_id, language, source_code)
     SELECT $1::int, $2, $3
      WHERE EXISTS (SELECT 1 FROM test_cases WHERE problem_id = $1::int)
     RETURNING id`,
    [problemId, language, code],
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

submissionsRouter.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Submission id must be a positive integer" });
    return;
  }

  // Source code is left out: with no user accounts, anyone can read any id.
  const { rows } = await pool.query(
    `SELECT id, problem_id, language, status, verdict, runtime_ms, failed_test,
            message, created_at
       FROM submissions
      WHERE id = $1`,
    [id],
  );
  if (rows.length === 0) {
    res.status(404).json({ error: "Submission not found" });
    return;
  }
  res.json(rows[0]);
});
