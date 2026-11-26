// The judge worker: a separate process from the API.
import { Worker } from "bullmq";
import { config } from "./config.js";
import { pool } from "./db.js";
import { judge } from "./judge/judge.js";
import { loadJudgingData } from "./judge/load.js";
import { connection, enqueue, jobId, queue, QUEUE_NAME, type SubmissionJob } from "./queue.js";
import { sweepSandbox } from "./sandbox/cleanup.js";
import type { Language } from "./sandbox/program.js";

const SWEEP_INTERVAL_MS = 15_000;

async function judgeSubmission(id: number): Promise<void> {
  // Claim it. A RUNNING row is allowed: it is left over from a worker that died,
  // and the queue gives a job to only one worker at a time.
  const { rows } = await pool.query<{
    problem_id: number;
    language: Language;
    source_code: string;
  }>(
    `UPDATE submissions SET status = 'RUNNING'
      WHERE id = $1 AND status <> 'DONE'
     RETURNING problem_id, language, source_code`,
    [id],
  );
  const submission = rows[0];
  if (!submission) return; // already judged, or deleted

  try {
    const data = await loadJudgingData(submission.problem_id);
    if (!data) throw new Error(`Problem ${submission.problem_id} does not exist`);
    const result = await judge(submission.language, submission.source_code, data.tests, data.limits);

    await pool.query(
      `UPDATE submissions
          SET status = 'DONE', verdict = $2, runtime_ms = $3, failed_test = $4, message = $5
        WHERE id = $1 AND status <> 'DONE'`,
      [
        id,
        result.verdict,
        result.runtimeMs,
        result.failedTest,
        // Compiler output is untrusted and PostgreSQL rejects NUL characters.
        result.message?.replaceAll("\0", "") ?? null,
      ],
    );
    console.log(`Submission ${id}: ${result.verdict}`);
  } catch (error) {
    // Our failure, not the user's: no verdict, so it can be judged again.
    await pool
      .query(`UPDATE submissions SET status = 'PENDING' WHERE id = $1 AND status = 'RUNNING'`, [id])
      .catch(() => {});
    throw error;
  }
}

// Queues unfinished submissions that have no job: ones the API saved but could
// not queue, and ones whose job failed or disappeared with Redis or a worker.
async function sweep(): Promise<void> {
  const { rows } = await pool.query<{ id: number }>(
    `SELECT id FROM submissions
      WHERE status <> 'DONE' AND created_at < now() - interval '10 seconds'
      ORDER BY id`,
  );
  for (const { id } of rows) {
    if (await queue.getJob(jobId(id))) continue;
    await pool.query(
      `UPDATE submissions SET status = 'PENDING' WHERE id = $1 AND status = 'RUNNING'`,
      [id],
    );
    await enqueue(id);
    console.log(`Submission ${id}: queued again`);
  }
}

const worker = new Worker<SubmissionJob>(
  QUEUE_NAME,
  (job) => judgeSubmission(job.data.submissionId),
  { connection, concurrency: config.workerConcurrency },
);
worker.on("failed", (job, err) => {
  console.error(`Submission ${job?.data.submissionId}: judging failed: ${err.message}`);
});
worker.on("error", (err) => {
  console.error("Worker error:", err.message);
});

// Removes what a killed worker left behind.
async function cleanUp(): Promise<void> {
  const { containers, folders } = await sweepSandbox();
  if (containers || folders) {
    console.log(`Removed ${containers} old container(s) and ${folders} old temp folder(s)`);
  }
}

let sweeping = false;
async function runSweep(): Promise<void> {
  if (sweeping) return;
  sweeping = true;
  try {
    // Separately, so that Redis being down does not stop the cleanup.
    for (const task of [cleanUp, sweep]) {
      await task().catch((error: Error) => console.error("Sweep failed:", error.message));
    }
  } finally {
    sweeping = false;
  }
}
const sweepTimer = setInterval(runSweep, SWEEP_INTERVAL_MS);
void runSweep();

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) process.exit(1); // second Ctrl+C: stop now
  stopping = true;
  console.log("Finishing current jobs...");
  clearInterval(sweepTimer);
  await worker.close();
  await queue.close();
  await pool.end();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log(`Judge worker started (concurrency ${config.workerConcurrency})`);
