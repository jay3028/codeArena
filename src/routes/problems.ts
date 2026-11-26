import { Router } from "express";
import { pool } from "../db.js";
import { parseId } from "../ids.js";

export const problemsRouter = Router();

problemsRouter.get("/", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, title, time_limit_ms, memory_limit_mb
       FROM problems
      ORDER BY id`,
  );
  res.json(rows);
});

problemsRouter.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Problem id must be a positive integer" });
    return;
  }

  const problem = await pool.query(
    `SELECT id, title, statement, time_limit_ms, memory_limit_mb
       FROM problems
      WHERE id = $1`,
    [id],
  );
  if (problem.rows.length === 0) {
    res.status(404).json({ error: "Problem not found" });
    return;
  }

  // The is_sample filter keeps hidden test data out of the API. Never remove it.
  const samples = await pool.query(
    `SELECT input, expected_output
       FROM test_cases
      WHERE problem_id = $1 AND is_sample
      ORDER BY position`,
    [id],
  );

  res.json({ ...problem.rows[0], samples: samples.rows });
});
