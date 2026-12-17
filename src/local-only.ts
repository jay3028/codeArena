import type { RequestHandler } from "express";

// The names this machine is reached by. The API is not hardened for public use, so
// it answers to no other: a web page elsewhere can point its own domain name at 127.0.0.1
// (DNS rebinding), and its requests then carry that name in the Host header.
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export const localOnly: RequestHandler = (req, res, next) => {
  if (!LOCAL_HOSTS.has(req.hostname?.toLowerCase() ?? "")) {
    res.status(403).json({ error: "This server only answers to localhost" });
    return;
  }
  next();
};
