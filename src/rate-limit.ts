import type { RequestHandler } from "express";

/**
 * Allows `limit` requests per client address in each window. Counts are held in
 * this process: they reset on restart and are not shared between API instances.
 */
export function rateLimit(limit: number, windowMs: number): RequestHandler {
  const clients = new Map<string, { count: number; resetAt: number }>();
  let nextPrune = 0;

  return (req, res, next) => {
    const now = Date.now();
    if (now >= nextPrune) {
      for (const [key, entry] of clients) if (entry.resetAt <= now) clients.delete(key);
      nextPrune = now + windowMs;
    }

    const key = req.ip ?? "unknown";
    let entry = clients.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      clients.set(key, entry);
    }
    if (++entry.count > limit) {
      res
        .status(429)
        .set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)))
        .json({ error: "Too many submissions, try again later" });
      return;
    }
    next();
  };
}
