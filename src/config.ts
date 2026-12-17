import { existsSync } from "node:fs";

// Real environment variables win over values in .env.
if (existsSync(".env")) process.loadEnvFile(".env");

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name} (see .env.example)`);
  }
  return value;
}

function integer(name: string, fallback: number, min: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${name} must be a whole number of at least ${min}`);
  }
  return value;
}

export const config = {
  databaseUrl: required("DATABASE_URL"),
  port: integer("PORT", 4000, 1),
  redisUrl: process.env.REDIS_URL ?? `redis://127.0.0.1:${process.env.REDIS_PORT ?? 6379}`,
  workerConcurrency: integer("WORKER_CONCURRENCY", 2, 1),
  submitRatePerMinute: integer("SUBMIT_RATE_PER_MINUTE", 30, 1),
  maxPendingSubmissions: integer("MAX_PENDING_SUBMISSIONS", 500, 0),
  runRatePerMinute: integer("RUN_RATE_PER_MINUTE", 30, 1),
  maxPendingRuns: integer("MAX_PENDING_RUNS", 20, 0),
  authRatePerMinute: integer("AUTH_RATE_PER_MINUTE", 10, 1),
};
