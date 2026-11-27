// The judge worker: a separate process from the API.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Worker } from "bullmq";
import { config } from "./config.js";
import { pool } from "./db.js";
import { judge } from "./judge/judge.js";
import { loadJudgingData } from "./judge/load.js";
import { run, type RunResult } from "./judge/run.js";
import { connection, enqueue, jobId, queue, QUEUE_NAME, type SubmissionJob } from "./queue.js";
import { RUN_EXPIRES_MS, RUN_QUEUE_NAME, runQueue, type RunJob } from "./run-queue.js";
import { sweepSandbox } from "./sandbox/cleanup.js";
import { SANDBOX_IMAGES, type Language } from "./sandbox/program.js";

const exec = promisify(execFile);

const SWEEP_INTERVAL_MS = 15_000;
// After this many failures of our own, a submission is given up as FAILED.
const MAX_ATTEMPTS = 5;

// True if Docker answers and has both images. While it is not, failures are the
// machine's, not the submission's, and are not counted against it.
async function sandboxAvailable(): Promise<boolean> {
  try {
    await exec("docker", ["image", "inspect", ...SANDBOX_IMAGES], {
      timeout: 30_000,
      windowsHide: true,
    });
    return true;
  } catch {
    return false;
  }
}

// Records a failed attempt. Returns true if the submission has now been given up.
async function recordFailure(id: number): Promise<boolean> {
  const counted = (await sandboxAvailable()) ? 1 : 0;
  const { rows } = await pool.query<{ status: string }>(
    `UPDATE submissions
        SET attempts = attempts + $2::int,
            status = CASE WHEN attempts + $2::int >= $3::int THEN 'FAILED' ELSE 'PENDING' END,
            message = CASE WHEN attempts + $2::int >= $3::int
                           THEN 'The judge could not process this submission' END
      WHERE id = $1 AND status = 'RUNNING'
     RETURNING status`,
    [id, counted, MAX_ATTEMPTS],
  );
  return rows[0]?.status === "FAILED";
}

async function judgeSubmission(id: number): Promise<void> {
  // Claim it. A RUNNING row is allowed: it is left over from a worker that died,
  // and the queue gives a job to only one worker at a time.
  const { rows } = await pool.query<{
    problem_id: number;
    language: Language;
    source_code: string;
  }>(
    `UPDATE submissions SET status = 'RUNNING'
      WHERE id = $1 AND status IN ('PENDING', 'RUNNING')
     RETURNING problem_id, language, source_code`,
    [id],
  );
  const submission = rows[0];
  if (!submission) return; // already finished, or deleted

  try {
    const data = await loadJudgingData(submission.problem_id);
    if (!data) throw new Error(`Problem ${submission.problem_id} does not exist`);
    const result = await judge(submission.language, submission.source_code, data.tests, data.limits);

    await pool.query(
      `UPDATE submissions
          SET status = 'DONE', verdict = $2, runtime_ms = $3, failed_test = $4, message = $5
        WHERE id = $1 AND status IN ('PENDING', 'RUNNING')`,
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
    const gaveUp = await recordFailure(id).catch(() => false);
    if (gaveUp) console.error(`Submission ${id}: given up after ${MAX_ATTEMPTS} failures`);
    throw error;
  }
}

// Runs the user's code on the user's input. Only the problem's limits are read
// from the database, never its tests: the output goes back to the user.
async function runCode({ problemId, language, code, inputs }: RunJob): Promise<RunResult> {
  const { rows } = await pool.query<{ timeLimitMs: number; memoryLimitMb: number }>(
    `SELECT time_limit_ms AS "timeLimitMs", memory_limit_mb AS "memoryLimitMb"
       FROM problems
      WHERE id = $1`,
    [problemId],
  );
  const limits = rows[0];
  if (!limits) throw new Error(`Problem ${problemId} does not exist`);
  return run(language, code, inputs, limits);
}

// Queues unfinished submissions that have no job: ones the API saved but could
// not queue, and ones whose job failed or disappeared with Redis or a worker.
async function sweep(): Promise<void> {
  const { rows } = await pool.query<{ id: number }>(
    `SELECT id FROM submissions
      WHERE status IN ('PENDING', 'RUNNING') AND created_at < now() - interval '10 seconds'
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
// A queue of their own, so that a run does not wait behind submissions.
const runner = new Worker<RunJob>(
  RUN_QUEUE_NAME,
  async (job) => {
    if (Date.now() - job.timestamp > RUN_EXPIRES_MS) throw new Error("Waited too long to be run");
    return runCode(job.data);
  },
  { connection, concurrency: 1 },
);
runner.on("failed", (job, err) => {
  console.error(`Run ${job?.id}: failed: ${err.message}`);
});
runner.on("error", (err) => {
  console.error("Run worker error:", err.message);
});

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

// Runs a task now and then regularly, never twice at once. Each task has its own
// schedule, so one that is stuck (the queue sweep, while Redis is down) does not
// stop the other.
function repeat(name: string, task: () => Promise<void>): NodeJS.Timeout {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await task();
    } catch (error) {
      console.error(`${name} failed:`, error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  void run();
  return setInterval(run, SWEEP_INTERVAL_MS);
}

const timers = [repeat("Cleanup", cleanUp), repeat("Queue sweep", sweep)];

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) process.exit(1); // second Ctrl+C: stop now
  stopping = true;
  console.log("Finishing current jobs...");
  timers.forEach(clearInterval);
  await Promise.all([worker.close(), runner.close()]);
  await Promise.all([queue.close(), runQueue.close()]);
  await pool.end();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log(`Judge worker started (concurrency ${config.workerConcurrency})`);
