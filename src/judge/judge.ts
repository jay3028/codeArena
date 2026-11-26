// Turns one submission into a verdict.
import type { ContainerResult } from "../sandbox/container.js";
import { withProgram, type Language, type RunLimits } from "../sandbox/program.js";

export type Verdict =
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "TIME_LIMIT_EXCEEDED"
  | "RUNTIME_ERROR"
  | "COMPILATION_ERROR";

export interface TestCase {
  input: string;
  expectedOutput: string;
}

// This reaches the user. Never put test data or the program's own output in it:
// a program can print its hidden input to stderr.
export interface Judgement {
  verdict: Verdict;
  /** Slowest test that ran; null if nothing ran. */
  runtimeMs: number | null;
  /** 1-based number of the first failing test. */
  failedTest: number | null;
  message: string | null;
}

/** CRLF becomes LF; trailing spaces on lines and trailing blank lines are ignored. */
export function normalise(output: string): string {
  return output
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}

// The order of these checks matters: a killed or crashed program leaves partial
// output, so output is compared last.
function failureOf(
  result: ContainerResult,
  expected: string,
): { verdict: Verdict; message: string | null } | null {
  if (result.timedOut) return { verdict: "TIME_LIMIT_EXCEEDED", message: null };
  if (result.memoryExceeded) return { verdict: "RUNTIME_ERROR", message: "Memory limit exceeded" };
  if (result.outputExceeded) return { verdict: "RUNTIME_ERROR", message: "Output limit exceeded" };
  if (result.exitCode !== 0) return { verdict: "RUNTIME_ERROR", message: null };
  if (normalise(result.stdout) !== normalise(expected)) {
    return { verdict: "WRONG_ANSWER", message: null };
  }
  return null;
}

/**
 * Runs the tests in order and stops at the first failure. Throws if the sandbox
 * itself fails, which must not be reported as the user's mistake.
 */
export async function judge(
  language: Language,
  source: string,
  tests: TestCase[],
  limits: RunLimits,
): Promise<Judgement> {
  // With no tests, any program would be "accepted".
  if (tests.length === 0) throw new Error("Cannot judge a problem that has no tests");

  return withProgram(language, source, async (prepared): Promise<Judgement> => {
    if (!prepared.ok) {
      return {
        verdict: "COMPILATION_ERROR",
        runtimeMs: null,
        failedTest: null,
        message: prepared.message,
      };
    }

    let runtimeMs = 0;
    for (const [index, test] of tests.entries()) {
      const result = await prepared.program.run(test.input, limits);
      runtimeMs = Math.max(runtimeMs, result.durationMs);
      const failure = failureOf(result, test.expectedOutput);
      if (failure) return { ...failure, runtimeMs, failedTest: index + 1 };
    }
    return { verdict: "ACCEPTED", runtimeMs, failedTest: null, message: null };
  });
}
