// Reads hidden test data. For the judge only: never import this from the API.
import { pool } from "../db.js";
import type { RunLimits } from "../sandbox/program.js";
import type { TestCase } from "./judge.js";

export interface JudgingData {
  limits: RunLimits;
  tests: TestCase[];
}

export async function loadJudgingData(problemId: number): Promise<JudgingData | null> {
  const problem = await pool.query<RunLimits>(
    `SELECT time_limit_ms AS "timeLimitMs", memory_limit_mb AS "memoryLimitMb"
       FROM problems
      WHERE id = $1`,
    [problemId],
  );
  const limits = problem.rows[0];
  if (!limits) return null;

  const tests = await pool.query<TestCase>(
    `SELECT input, expected_output AS "expectedOutput"
       FROM test_cases
      WHERE problem_id = $1
      ORDER BY position`,
    [problemId],
  );
  return { limits, tests: tests.rows };
}
