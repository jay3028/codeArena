// Runs one command in a fresh, locked-down Docker container.
// Everything inside the container is untrusted: never loosen these flags.
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

const exec = promisify(execFile);

export const SANDBOX_LABEL = "codearena.sandbox";

// Time a docker management command may take before we treat Docker as broken.
const DOCKER_COMMAND_TIMEOUT_MS = 30_000;
// The measured duration includes starting the container (150-190 ms measured),
// so a program is only over its limit beyond this extra time.
const STARTUP_ALLOWANCE_MS = 500;
// The kill timer also covers the time Docker takes to start the program, so it
// gets a larger margin. The verdict uses the measured duration, not this timer.
const KILL_MARGIN_MS = 2500;

export interface Mount {
  source: string;
  target: string;
  readOnly: boolean;
}

export interface ContainerOptions {
  image: string;
  command: string[];
  mounts: Mount[];
  stdin?: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  tmpfsMb: number;
  /** Largest file the command may write. */
  fileSizeLimitMb: number;
  /** Cap on stdout and stderr combined. */
  outputLimitBytes: number;
  /** At the cap, kill the command (default) or just drop the rest. */
  killOnOutputLimit?: boolean;
}

export interface ContainerResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  memoryExceeded: boolean;
  outputExceeded: boolean;
  durationMs: number;
}

interface ContainerState {
  Status: string;
  ExitCode: number;
  OOMKilled: boolean;
  Error: string;
  StartedAt: string;
  FinishedAt: string;
}

async function docker(args: string[]): Promise<string> {
  const { stdout } = await exec("docker", args, {
    timeout: DOCKER_COMMAND_TIMEOUT_MS,
    windowsHide: true,
  });
  return stdout;
}

function createArgs(name: string, options: ContainerOptions): string[] {
  const memory = `${options.memoryLimitMb}m`;
  const fileSize = options.fileSizeLimitMb * 1024 * 1024;
  // Backstop inside the container: if this process dies, the program still stops.
  const backstopSeconds = Math.ceil(options.timeLimitMs / 1000) + 5;

  return [
    "create",
    "--name", name,
    "--label", SANDBOX_LABEL,
    "--pull", "never",
    "--interactive",
    "--init",
    "--network", "none",
    "--ipc", "none", // no /dev/shm, which stays writable despite --read-only
    "--read-only",
    "--tmpfs", `/tmp:rw,nosuid,nodev,mode=1777,size=${options.tmpfsMb}m`,
    "--memory", memory,
    "--memory-swap", memory, // equal to --memory: no swap
    "--cpus", "1",
    "--pids-limit", "64",
    "--user", "65534:65534",
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--ulimit", "core=0",
    "--ulimit", `fsize=${fileSize}:${fileSize}`,
    "--log-driver", "none", // output is read from the attached stream only
    "--workdir", "/tmp",
    ...options.mounts.flatMap((mount) => [
      "--mount",
      `type=bind,source=${mount.source},target=${mount.target}${mount.readOnly ? ",readonly" : ""}`,
    ]),
    options.image,
    "timeout", "--signal=KILL", String(backstopSeconds),
    ...options.command,
  ];
}

function startAndCapture(name: string, options: ContainerOptions) {
  return new Promise<{
    stdout: string;
    stderr: string;
    killedForTime: boolean;
    outputExceeded: boolean;
  }>((resolve, reject) => {
    const child = spawn("docker", ["start", "--attach", "--interactive", name], {
      windowsHide: true,
      // `docker start --attach` forwards signals to the program. Off Windows, keep
      // it out of the terminal's process group, so that Ctrl+C on the worker does
      // not interrupt the program and turn into its verdict. (On Windows,
      // windowsHide already separates it.)
      detached: process.platform !== "win32",
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let captured = 0;
    let killedForTime = false;
    let outputExceeded = false;
    let hangTimer: NodeJS.Timeout | undefined;

    const kill = () => {
      // Fails harmlessly if the container has already exited.
      docker(["kill", name]).catch(() => {});
      // If Docker itself stops responding, do not wait forever.
      hangTimer ??= setTimeout(() => child.kill(), DOCKER_COMMAND_TIMEOUT_MS);
    };

    const collect = (target: Buffer[]) => (chunk: Buffer) => {
      const room = options.outputLimitBytes - captured;
      if (chunk.length > room && !outputExceeded) {
        outputExceeded = true;
        if (options.killOnOutputLimit ?? true) kill();
      }
      if (room > 0) target.push(chunk.subarray(0, room));
      captured += Math.min(chunk.length, Math.max(room, 0));
    };
    child.stdout.on("data", collect(stdout));
    child.stderr.on("data", collect(stderr));

    // A program may exit without reading its input; that is not an error.
    child.stdin.on("error", () => {});
    child.stdin.end(options.stdin ?? "");

    const timer = setTimeout(() => {
      killedForTime = true;
      kill();
    }, options.timeLimitMs + KILL_MARGIN_MS);

    const finish = () => {
      clearTimeout(timer);
      clearTimeout(hangTimer);
    };
    child.on("error", (error) => {
      finish();
      reject(error);
    });
    child.on("close", () => {
      finish();
      resolve({
        stdout: Buffer.concat(stdout).toString("utf8"),
        stderr: Buffer.concat(stderr).toString("utf8"),
        killedForTime,
        outputExceeded,
      });
    });
  });
}

/** Throws only when Docker fails; a failing program is a normal result. */
export async function runInContainer(options: ContainerOptions): Promise<ContainerResult> {
  const name = `codearena-sandbox-${randomUUID()}`;
  try {
    await docker(createArgs(name, options));
    const output = await startAndCapture(name, options);
    await docker(["wait", name]);
    const state = JSON.parse(
      await docker(["inspect", "--format", "{{json .State}}", name]),
    ) as ContainerState;

    // Never report a sandbox that failed to start as the program's fault.
    if (state.Status !== "exited" || state.Error || state.StartedAt.startsWith("0001")) {
      throw new Error(`Sandbox did not run: ${state.Error || output.stderr || state.Status}`);
    }

    const durationMs = Math.max(0, Date.parse(state.FinishedAt) - Date.parse(state.StartedAt));
    const timedOut = durationMs > options.timeLimitMs + STARTUP_ALLOWANCE_MS;
    // Killed by the timer before using its time: Docker was slow, not the program.
    if (output.killedForTime && !timedOut && state.ExitCode !== 0) {
      throw new Error(`Sandbox was too slow to start (program ran ${durationMs} ms)`);
    }
    return {
      stdout: output.stdout,
      stderr: output.stderr,
      exitCode: state.ExitCode,
      timedOut,
      memoryExceeded: state.OOMKilled,
      outputExceeded: output.outputExceeded,
      durationMs,
    };
  } finally {
    await docker(["rm", "--force", name]).catch((error: Error) => {
      console.error(`Could not remove container ${name}: ${error.message}`);
    });
  }
}
