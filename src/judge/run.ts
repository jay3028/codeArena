// Runs code on inputs the user chose and returns what it printed.
//
// Unlike judging, the program's output goes back to the user. That is safe only
// because the inputs are the user's own: NEVER import load.ts here, and never
// pass a test case from the database to this function.
import type { ContainerResult } from "../sandbox/container.js";
import { withProgram, type Language, type RunLimits } from "../sandbox/program.js";

/** Kept from each of stdout and stderr. */
export const MAX_SHOWN_CHARS = 16 * 1024;

export type RunStatus = "OK" | "TIME_LIMIT_EXCEEDED" | "RUNTIME_ERROR";

export interface RunCase {
  status: RunStatus;
  message: string | null;
  stdout: string;
  stderr: string;
  runtimeMs: number;
  /** True if stdout or stderr was longer than what is kept. */
  truncated: boolean;
}

export type RunResult = { compileError: string } | { cases: RunCase[] };

function describe(result: ContainerResult): Pick<RunCase, "status" | "message"> {
  if (result.timedOut) return { status: "TIME_LIMIT_EXCEEDED", message: null };
  if (result.memoryExceeded) return { status: "RUNTIME_ERROR", message: "Memory limit exceeded" };
  if (result.outputExceeded) return { status: "RUNTIME_ERROR", message: "Output limit exceeded" };
  if (result.exitCode !== 0) {
    return { status: "RUNTIME_ERROR", message: `Exited with code ${result.exitCode}` };
  }
  return { status: "OK", message: null };
}

const shown = (text: string) => text.slice(0, MAX_SHOWN_CHARS);

export async function run(
  language: Language,
  source: string,
  inputs: string[],
  limits: RunLimits,
): Promise<RunResult> {
  return withProgram(language, source, async (prepared): Promise<RunResult> => {
    if (!prepared.ok) return { compileError: shown(prepared.message) };

    const cases: RunCase[] = [];
    for (const input of inputs) {
      const result = await prepared.program.run(input, limits);
      const outcome = describe(result);
      cases.push({
        ...outcome,
        stdout: shown(result.stdout),
        stderr: shown(result.stderr),
        runtimeMs: result.durationMs,
        truncated: result.stdout.length > MAX_SHOWN_CHARS || result.stderr.length > MAX_SHOWN_CHARS,
      });
      // The other inputs would most likely each take the whole time limit too.
      if (outcome.status === "TIME_LIMIT_EXCEEDED") break;
    }
    return { cases };
  });
}
