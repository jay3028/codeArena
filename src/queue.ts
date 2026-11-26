// The job queue shared by the API (adds jobs) and the worker (takes them).
// A job carries only the submission id; the database stays the source of truth.
import { Queue } from "bullmq";
import { config } from "./config.js";

export const QUEUE_NAME = "submissions";

export interface SubmissionJob {
  submissionId: number;
}

export const connection = { url: config.redisUrl };

export const queue = new Queue<SubmissionJob>(QUEUE_NAME, { connection });

queue.on("error", (err) => {
  console.error("Redis queue error:", err.message);
});

// One id per submission, so adding the same submission twice does nothing.
export const jobId = (submissionId: number) => `submission-${submissionId}`;

export async function enqueue(submissionId: number): Promise<void> {
  await queue.add(
    "judge",
    { submissionId },
    {
      jobId: jobId(submissionId),
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      // Finished jobs are removed so the sweeper can re-add a lost submission.
      removeOnComplete: true,
      removeOnFail: true,
    },
  );
}
