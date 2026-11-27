// "Run": the user's code on the user's own input. Nothing is stored in the
// database: a run lives in Redis, and is forgotten ten minutes after it ends.
import { Queue } from "bullmq";
import { connection } from "./queue.js";
import type { Language } from "./sandbox/program.js";

export const RUN_QUEUE_NAME = "runs";

export interface RunJob {
  problemId: number;
  language: Language;
  code: string;
  inputs: string[];
}

export const runQueue = new Queue<RunJob>(RUN_QUEUE_NAME, { connection });

runQueue.on("error", (err) => {
  console.error("Redis run queue error:", err.message);
});

const KEEP = { age: 600, count: 200 };

export const runOptions = (id: string) => ({
  // Random, because anyone who knows an id can read the result.
  jobId: id,
  attempts: 1,
  removeOnComplete: KEEP,
  removeOnFail: KEEP,
});

/** A run nobody is waiting for any more is not worth a container. */
export const RUN_EXPIRES_MS = 2 * 60_000;
