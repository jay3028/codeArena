import express, { Router } from "express";
import { endSession, hashPassword, startSession, userOf, verifyPassword, type User } from "../auth.js";
import { config } from "../config.js";
import { pool } from "../db.js";
import { rateLimit } from "../rate-limit.js";

export const authRouter = Router();

// Slows down password guessing and mass sign-up.
const limitAttempts = rateLimit(config.authRatePerMinute, 60_000, "Too many attempts, try again later");
const body = express.json({ limit: "4kb" });

// Checked against when there is no such user, so that both take the same time.
const unused = await hashPassword("no account has this password");

function readCredentials(value: unknown): { username: string; password: string } | { error: string } {
  const { username, password } = (value ?? {}) as Record<string, unknown>;
  if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    return { error: "Username must be 3 to 30 letters, digits or underscores" };
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return { error: "Password must be 8 to 128 characters" };
  }
  return { username, password };
}

authRouter.post("/register", limitAttempts, body, async (req, res) => {
  const given = readCredentials(req.body);
  if ("error" in given) {
    res.status(400).json(given);
    return;
  }
  const { rows } = await pool.query<User>(
    `INSERT INTO users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT DO NOTHING
     RETURNING id, username`,
    [given.username, await hashPassword(given.password)],
  );
  const user = rows[0];
  if (!user) {
    res.status(409).json({ error: "That username is taken" });
    return;
  }
  startSession(res, user);
  res.status(201).json(user);
});

authRouter.post("/login", limitAttempts, body, async (req, res) => {
  const given = readCredentials(req.body);
  const wrong = () => res.status(401).json({ error: "Wrong username or password" });
  if ("error" in given) {
    wrong();
    return;
  }
  const { rows } = await pool.query<User & { password_hash: string }>(
    "SELECT id, username, password_hash FROM users WHERE lower(username) = lower($1)",
    [given.username],
  );
  const user = rows[0];
  const matches = await verifyPassword(given.password, user?.password_hash ?? unused);
  if (!user || !matches) {
    wrong();
    return;
  }
  startSession(res, user);
  res.json({ id: user.id, username: user.username });
});

authRouter.post("/logout", (_req, res) => {
  endSession(res);
  res.status(204).end();
});

// 200 with null when signed out: that is an ordinary answer, not an error.
authRouter.get("/me", async (req, res) => {
  res.set("Cache-Control", "no-store").json({ user: await userOf(req.headers.cookie) });
});
