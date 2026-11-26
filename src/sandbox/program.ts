// Prepares C++ or Python source and runs it. Compiling and running both happen
// inside the sandbox, because the compiler also processes untrusted input.
import { chmod, mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TEMP_PREFIX } from "./cleanup.js";
import { runInContainer, type ContainerResult, type Mount } from "./container.js";

export type Language = "cpp" | "python";

const CPP_IMAGE = "gcc:14";
const PYTHON_IMAGE = "python:3.13-slim";

export const SANDBOX_IMAGES = [CPP_IMAGE, PYTHON_IMAGE];

export interface RunLimits {
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface Program {
  run(stdin: string, limits: RunLimits): Promise<ContainerResult>;
}

export type PrepareResult =
  | { ok: true; program: Program }
  | { ok: false; message: string };

// `mounts` must hold only the program itself: never test files.
function runner(root: string, image: string, command: string[], mounts: Mount[]): Program {
  return {
    run: async (stdin, limits) => {
      // Marks the folder as in use, so the cleanup sweep leaves it alone.
      const now = new Date();
      await utimes(root, now, now);
      return runInContainer({
        image,
        command,
        mounts,
        stdin,
        timeLimitMs: limits.timeLimitMs,
        memoryLimitMb: limits.memoryLimitMb,
        tmpfsMb: 16,
        fileSizeLimitMb: 16,
        outputLimitBytes: 1024 * 1024,
      });
    },
  };
}

async function compileCpp(root: string, sourceDir: string, outputDir: string): Promise<PrepareResult> {
  const compiled = await runInContainer({
    image: CPP_IMAGE,
    // -w: warnings do not matter here and would crowd the errors out of the message.
    command: ["g++", "-w", "-O2", "-std=c++17", "-o", "/out/main", "/src/main.cpp"],
    mounts: [
      { source: sourceDir, target: "/src", readOnly: true },
      { source: outputDir, target: "/out", readOnly: false },
    ],
    timeLimitMs: 20_000,
    memoryLimitMb: 512,
    tmpfsMb: 128,
    fileSizeLimitMb: 64,
    outputLimitBytes: 16 * 1024,
    // A long error message is cut short; it must not stop the compiler.
    killOnOutputLimit: false,
  });

  if (compiled.exitCode !== 0 || compiled.timedOut) {
    let message = compiled.stderr;
    if (compiled.timedOut) message = "Compilation took too long";
    else if (compiled.memoryExceeded) message = "Compilation used too much memory";
    return { ok: false, message };
  }
  return {
    ok: true,
    program: runner(root, CPP_IMAGE, ["/app/main"], [{ source: outputDir, target: "/app", readOnly: true }]),
  };
}

/**
 * Prepares the source once, lets `use` run it any number of times, then deletes
 * the temporary files, whatever happened. Only C++ can fail to prepare.
 */
export async function withProgram<T>(
  language: Language,
  source: string,
  use: (prepared: PrepareResult) => Promise<T>,
): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), TEMP_PREFIX));
  try {
    const sourceDir = join(root, "src");
    const outputDir = join(root, "out");
    const sourceFile = join(sourceDir, language === "cpp" ? "main.cpp" : "main.py");
    await mkdir(sourceDir);
    await mkdir(outputDir);
    await writeFile(sourceFile, source);
    // The sandbox user is not the owner of these. (No effect on Windows.)
    await chmod(root, 0o755);
    await chmod(sourceDir, 0o755);
    await chmod(sourceFile, 0o644);
    await chmod(outputDir, 0o777);

    if (language === "cpp") {
      return await use(await compileCpp(root, sourceDir, outputDir));
    }
    // -I ignores environment variables and user packages; -B writes no .pyc.
    const program = runner(
      root,
      PYTHON_IMAGE,
      ["python3", "-I", "-B", "/app/main.py"],
      [{ source: sourceDir, target: "/app", readOnly: true }],
    );
    return await use({ ok: true, program });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
