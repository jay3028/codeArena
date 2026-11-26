// Removes sandbox containers and temp folders left by a worker that was killed.
// Only old ones: other workers on this machine may be using the new ones.
import { execFile } from "node:child_process";
import { readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { SANDBOX_LABEL } from "./container.js";

const exec = promisify(execFile);

export const TEMP_PREFIX = "codearena-job-";

// A live container lasts under a minute, and a live folder is touched before
// every run, so anything this old has no owner.
const STALE_AFTER_MS = 5 * 60_000;

async function docker(args: string[]): Promise<string> {
  const { stdout } = await exec("docker", args, { timeout: 30_000, windowsHide: true });
  return stdout.trim();
}

async function sweepContainers(maxAgeMs: number): Promise<number> {
  const ids = await docker(["ps", "--all", "--quiet", "--filter", `label=${SANDBOX_LABEL}`]);
  let removed = 0;
  if (!ids) return removed;
  // Docker's clock, not ours: its virtual machine can drift from the host's.
  const now = Date.parse(await docker(["info", "--format", "{{.SystemTime}}"]));
  if (Number.isNaN(now)) throw new Error("Could not read Docker's clock");
  for (const id of ids.split("\n").filter(Boolean)) {
    try {
      const created = Date.parse(await docker(["inspect", "--format", "{{.Created}}", id]));
      if (now - created < maxAgeMs) continue;
      await docker(["rm", "--force", id]);
      removed++;
    } catch {
      // Removed by its owner in the meantime.
    }
  }
  return removed;
}

async function sweepFolders(maxAgeMs: number): Promise<number> {
  let removed = 0;
  for (const name of await readdir(tmpdir())) {
    if (!name.startsWith(TEMP_PREFIX)) continue;
    const path = join(tmpdir(), name);
    try {
      if (Date.now() - (await stat(path)).mtimeMs < maxAgeMs) continue;
      await rm(path, { recursive: true, force: true });
      removed++;
    } catch {
      // Gone already, or still locked: the next sweep tries again.
    }
  }
  return removed;
}

export async function sweepSandbox(maxAgeMs = STALE_AFTER_MS) {
  return {
    containers: await sweepContainers(maxAgeMs),
    folders: await sweepFolders(maxAgeMs),
  };
}
