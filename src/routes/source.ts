// Checks the parts that a submission and a run share.
import { parseId } from "../ids.js";
import type { Language } from "../sandbox/program.js";

const MAX_CODE_BYTES = 64 * 1024;

export type Source =
  | { problemId: number; language: Language; code: string }
  | { status: number; error: string };

export function readSource(body: unknown): Source {
  const { problem_id: problemId, language, code } = (body ?? {}) as Record<string, unknown>;

  if (typeof problemId !== "number" || parseId(String(problemId)) === null) {
    return { status: 400, error: "problem_id must be a positive integer" };
  }
  if (language !== "cpp" && language !== "python") {
    return { status: 400, error: 'language must be "cpp" or "python"' };
  }
  // PostgreSQL text cannot hold a NUL character.
  if (typeof code !== "string" || code.trim() === "" || code.includes("\0")) {
    return { status: 400, error: "code must be non-empty text" };
  }
  if (Buffer.byteLength(code) > MAX_CODE_BYTES) {
    return { status: 413, error: "code must be at most 64 KB" };
  }
  return { problemId, language, code };
}
