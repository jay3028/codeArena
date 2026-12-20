import express, { Router } from "express";
import { requireUser, type User } from "../auth.js";
import { pool } from "../db.js";

export const progressRouter = Router();

interface Saved {
  data: unknown;
  version: number;
}

async function load(userId: number): Promise<Saved> {
  const { rows } = await pool.query<Saved>("SELECT data, version FROM user_progress WHERE user_id = $1", [userId]);
  return rows[0] ?? { data: null, version: 0 };
}

// The signed-in user's saved progress. Version 0 means nothing is saved yet.
progressRouter.get("/", requireUser, async (_req, res) => {
  res.json(await load((res.locals.user as User).id));
});

// Saves progress. `version` is the one this was based on: if another browser saved
// since, nothing is written and the newer progress comes back (409), so that the
// caller can combine the two and try again.
progressRouter.put("/", requireUser, express.json({ limit: "512kb" }), async (req, res) => {
  const { data, version } = req.body ?? {};
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    res.status(400).json({ error: "data must be an object" });
    return;
  }
  if (!Number.isInteger(version) || version < 0) {
    res.status(400).json({ error: "version must be a non-negative integer" });
    return;
  }

  const userId = (res.locals.user as User).id;
  const json = JSON.stringify(data);
  const { rows } =
    version === 0
      ? await pool.query<{ version: number }>(
          `INSERT INTO user_progress (user_id, data) VALUES ($1, $2::jsonb)
           ON CONFLICT DO NOTHING RETURNING version`,
          [userId, json],
        )
      : await pool.query<{ version: number }>(
          `UPDATE user_progress SET data = $2::jsonb, version = version + 1, updated_at = now()
            WHERE user_id = $1 AND version = $3 RETURNING version`,
          [userId, json, version],
        );
  if (rows.length === 0) {
    res.status(409).json({ error: "Progress was saved from somewhere else", ...(await load(userId)) });
    return;
  }
  res.json({ version: rows[0]!.version });
});
