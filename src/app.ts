import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { localOnly } from "./local-only.js";
import { authRouter } from "./routes/auth.js";
import { problemsRouter } from "./routes/problems.js";
import { progressRouter } from "./routes/progress.js";
import { runsRouter } from "./routes/runs.js";
import { submissionsRouter } from "./routes/submissions.js";

export const app = express();

app.disable("x-powered-by");

// First, so that nothing at all is served under another name.
app.use(localOnly);

// The web page. Found from this file, so it works from src/ and from dist/.
app.use(
  express.static(fileURLToPath(new URL("../public", import.meta.url)), {
    setHeaders: (res) => {
      // Only our own files may run, plus the web fonts from Google. No other site
      // may frame the page.
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' https://fonts.googleapis.com; " +
          "font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);

app.use("/auth", authRouter);
app.use("/problems", problemsRouter);
app.use("/progress", progressRouter);
app.use("/submissions", submissionsRouter);
app.use("/runs", runsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Express 5 forwards errors thrown by async handlers to this middleware.
const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  // Errors from reading the request body carry a 4xx status.
  if (err.status >= 400 && err.status < 500) {
    const error = err.status === 413 ? "Request body is too large" : "Invalid request body";
    res.status(err.status).json({ error });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
app.use(handleError);
