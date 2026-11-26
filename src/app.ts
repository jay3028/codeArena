import express, { type ErrorRequestHandler } from "express";
import { problemsRouter } from "./routes/problems.js";
import { submissionsRouter } from "./routes/submissions.js";

export const app = express();

app.disable("x-powered-by");
app.use("/problems", problemsRouter);
app.use("/submissions", submissionsRouter);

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
