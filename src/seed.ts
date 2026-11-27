import { pool } from "./db.js";
import { problems as more } from "./problems/index.js";
import { toSeed } from "./problems/kit.js";
import { problems as first } from "./seed-data.js";

const problems = [...first, ...more.map(toSeed)];

// Outside these ranges a problem cannot be judged properly: Docker, for one,
// refuses very small memory limits.
function checkLimits(title: string, timeLimitMs: number, memoryLimitMb: number): void {
  if (timeLimitMs < 100 || timeLimitMs > 10_000) {
    throw new Error(`${title}: time limit must be 100 to 10000 ms`);
  }
  if (memoryLimitMb < 16 || memoryLimitMb > 1024) {
    throw new Error(`${title}: memory limit must be 16 to 1024 MB`);
  }
}

// Safe to run again: problems are matched by title, so their ids (and any
// submissions pointing at them) survive, and their test cases are replaced.
// Problems removed from seed-data.ts stay in the database.
async function seed(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const problem of problems) {
      const timeLimitMs = problem.timeLimitMs ?? 2000;
      const memoryLimitMb = problem.memoryLimitMb ?? 256;
      checkLimits(problem.title, timeLimitMs, memoryLimitMb);
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO problems (title, statement, time_limit_ms, memory_limit_mb)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (title) DO UPDATE
           SET statement = EXCLUDED.statement,
               time_limit_ms = EXCLUDED.time_limit_ms,
               memory_limit_mb = EXCLUDED.memory_limit_mb
         RETURNING id`,
        [problem.title, problem.statement, timeLimitMs, memoryLimitMb],
      );
      const id = rows[0]!.id;

      await client.query("DELETE FROM test_cases WHERE problem_id = $1", [id]);
      for (const [index, test] of problem.tests.entries()) {
        await client.query(
          `INSERT INTO test_cases (problem_id, input, expected_output, is_sample, position)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, test.input, test.output, test.sample ?? false, index + 1],
        );
      }
      console.log(`${id}. ${problem.title}: ${problem.tests.length} tests`);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

try {
  await seed();
} finally {
  await pool.end();
}
