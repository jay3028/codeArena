import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { config } from "../config.js";
import { pool } from "../db.js";
import { rateLimit } from "../rate-limit.js";
import { runOptions, runQueue } from "../run-queue.js";
import { readSource } from "./source.js";

export const runsRouter = Router();

export const MAX_INPUTS = 5;
const MAX_INPUT_BYTES = 64 * 1024; // all inputs together
const limitRuns = rateLimit(config.runRatePerMinute, 60_000, "Too many runs, try again later");

runsRouter.post("/", limitRuns, express.json({ limit: "400kb" }), async (req, res) => {
  const source = readSource(req.body);
  if ("error" in source) {
    res.status(source.status).json({ error: source.error });
    return;
  }

  const { inputs } = req.body as Record<string, unknown>;
  if (
    !Array.isArray(inputs) ||
    inputs.length < 1 ||
    inputs.length > MAX_INPUTS ||
    !inputs.every((input): input is string => typeof input === "string")
  ) {
    res.status(400).json({ error: `inputs must be a list of 1 to ${MAX_INPUTS} texts` });
    return;
  }
  if (inputs.reduce((bytes, input) => bytes + Buffer.byteLength(input), 0) > MAX_INPUT_BYTES) {
    res.status(413).json({ error: "inputs must be at most 64 KB together" });
    return;
  }

  // The problem only supplies the time and memory limits.
  const problem = await pool.query("SELECT 1 FROM problems WHERE id = $1", [source.problemId]);
  if (problem.rows.length === 0) {
    res.status(404).json({ error: "Problem not found" });
    return;
  }

  // Soft cap, as for submissions.
  const counts = await runQueue.getJobCounts("waiting", "active");
  if ((counts.waiting ?? 0) + (counts.active ?? 0) >= config.maxPendingRuns) {
    res.status(503).set("Retry-After", "10").json({ error: "Too many runs are waiting, try again later" });
    return;
  }

  const id = randomUUID();
  const { problemId, language, code } = source;
  await runQueue.add("run", { problemId, language, code, inputs }, runOptions(id));
  res.status(202).location(`/runs/${id}`).json({ id });
});

runsRouter.get("/:id", async (req, res) => {
  const id = String(req.params.id);
  const job = /^[0-9a-f-]{36}$/.test(id) ? await runQueue.getJob(id) : undefined;
  if (!job) {
    res.status(404).json({ error: "Run not found" });
    return;
  }
  const state = await job.getState();
  if (state === "completed") {
    // Read again: the result may have been saved after the job was fetched.
    const done = await runQueue.getJob(id);
    res.json({ status: "DONE", ...(done?.returnvalue as object) });
  } else if (state === "failed") {
    res.json({ status: "FAILED" });
  } else {
    res.json({ status: state === "active" ? "RUNNING" : "PENDING" });
  }
});
