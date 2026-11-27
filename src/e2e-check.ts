// Starts its own API and worker and checks submit -> queue -> verdict end to end,
// including attack programs, a burst, rate and queue limits, a submission that
// was never queued, and a killed worker.
// Stop any other worker first, or it will take some of the jobs.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { readdirSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { pool } from "./db.js";
import { sweepSandbox } from "./sandbox/cleanup.js";
import { SANDBOX_LABEL } from "./sandbox/container.js";

const PORT = 4100;
const BASE = `http://127.0.0.1:${PORT}`;

const logs: string[] = [];
const children: ChildProcess[] = [];
function start(file: string, env: Record<string, string> = {}): ChildProcess {
  const child = spawn(process.execPath, ["--import", "tsx", file], {
    env: { ...process.env, PORT: String(PORT), SUBMIT_RATE_PER_MINUTE: "1000", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout!.on("data", (d) => logs.push(String(d)));
  child.stderr!.on("data", (d) => logs.push(String(d)));
  children.push(child);
  return child;
}

let failures = 0;
function report(name: string, passed: boolean, detail?: unknown): void {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

const post = (body: unknown) =>
  fetch(`${BASE}/submissions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const created: number[] = [];
let brokenProblem: number | undefined;
async function submit(problem_id: number, language: string, code: string): Promise<number> {
  const response = await post({ problem_id, language, code });
  if (response.status !== 202) throw new Error(`Submit failed with ${response.status}`);
  const { id } = (await response.json()) as { id: number };
  created.push(id);
  return id;
}

type Row = Record<string, unknown> & { status: string; verdict: string | null };
const get = async (id: number) => (await (await fetch(`${BASE}/submissions/${id}`)).json()) as Row;

async function waitFor(id: number, status: string, timeoutMs: number): Promise<Row> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const row = await get(id);
    if (row.status === status || Date.now() > deadline) return row;
    await sleep(200);
  }
}

// fetch does not let the Host header be chosen, so this uses node:http.
const statusForHost = (host: string) =>
  new Promise<number>((resolve, reject) => {
    request(`${BASE}/problems`, { headers: { host } }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    })
      .on("error", reject)
      .end();
  });

async function runCode(body: unknown): Promise<{ status: number; result: any }> {
  const response = await fetch(`${BASE}/runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status !== 202) return { status: response.status, result: await response.json() };
  const { id } = (await response.json()) as { id: string };
  for (const deadline = Date.now() + 60_000; ; ) {
    const result = (await (await fetch(`${BASE}/runs/${id}`)).json()) as any;
    if (result.status === "DONE" || result.status === "FAILED" || Date.now() > deadline) {
      return { status: 202, result };
    }
    await sleep(200);
  }
}

const sandboxContainers = () =>
  execFileSync("docker", ["ps", "--all", "--quiet", "--filter", `label=${SANDBOX_LABEL}`], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
const tempDirs = () => readdirSync(tmpdir()).filter((n) => n.startsWith("codearena-job-"));

const containersBefore = new Set(sandboxContainers());
const dirsBefore = new Set(tempDirs());

const GOOD = `a, b = map(int, input().split())\nprint(a + b)`;
const SLOW = `import time\ntime.sleep(1.2)\n${GOOD}`;
const CPP_GOOD = `#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b; }`;

try {
  const { rows } = await pool.query<{ id: number }>(
    "SELECT id FROM problems WHERE title = 'Sum of Two Numbers'",
  );
  const problem = rows[0]?.id;
  if (!problem) throw new Error("Run npm run seed first");

  start("src/server.ts");
  let worker = start("src/worker.ts");
  for (let i = 0; ; i++) {
    try {
      await fetch(`${BASE}/problems`);
      break;
    } catch (error) {
      if (i > 50) throw error;
      await sleep(200);
    }
  }

  // Only localhost names are answered
  for (const [host, status] of [[`localhost:${PORT}`, 200], [`[::1]:${PORT}`, 200], ["attacker.example", 403], ["127.0.0.1.attacker.example", 403]] as const) {
    const actual = await statusForHost(host);
    report(`Host ${host} -> ${status}`, actual === status, actual);
  }

  // Bad requests
  const valid = { problem_id: problem, language: "python", code: GOOD };
  const rejected: [string, unknown, number][] = [
    ["unknown language", { ...valid, language: "ruby" }, 400],
    ["missing code", { ...valid, code: undefined }, 400],
    ["NUL character", { ...valid, code: "print(1)\0" }, 400],
    ["problem id as text", { ...valid, problem_id: "1" }, 400],
    ["unknown problem", { ...valid, problem_id: 999999 }, 404],
    ["code over 64 KB", { ...valid, code: "#".repeat(65 * 1024) }, 413],
    ["body over the limit", { ...valid, code: "#".repeat(300 * 1024) }, 413],
    ["broken JSON", "{", 400],
  ];
  for (const [name, body, status] of rejected) {
    const response = await post(body);
    report(`rejects ${name} (${status})`, response.status === status, response.status);
  }
  report("unknown submission is 404", (await fetch(`${BASE}/submissions/999999999`)).status === 404);
  report("bad submission id is 400", (await fetch(`${BASE}/submissions/abc`)).status === 400);

  // Run: the user's code on the user's input, with its output returned
  {
    const base = { problem_id: problem, language: "python", code: GOOD };
    const two = await runCode({ ...base, inputs: ["2 3\n", "10 -4\n"] });
    report("run returns the output for each input", two.result.cases?.map((c: any) => c.stdout.trim()).join() === "5,6", two.result);
    const errors = await runCode({ ...base, code: "import sys\nprint('note', file=sys.stderr)\n1 / 0", inputs: [""] });
    report("run shows a crash and its error output", errors.result.cases?.[0]?.status === "RUNTIME_ERROR" && errors.result.cases[0].stderr.includes("note"), errors.result);
    const loop = await runCode({ ...base, code: "while True: pass", inputs: ["", ""] });
    report("run stops at a time limit", loop.result.cases?.length === 1 && loop.result.cases[0].status === "TIME_LIMIT_EXCEEDED", loop.result);
    const compile = await runCode({ ...base, language: "cpp", code: "int main( {", inputs: [""] });
    report("run returns the compiler message", typeof compile.result.compileError === "string", compile.result);
    const long = await runCode({ ...base, code: "print('x' * 100000)", inputs: [""] });
    report("run cuts long output short", long.result.cases?.[0]?.truncated === true && long.result.cases[0].stdout.length === 16 * 1024, long.result.status);
    for (const [name, body, status] of [
      ["no inputs", { ...base, inputs: [] }, 400],
      ["too many inputs", { ...base, inputs: Array(6).fill("") }, 400],
      ["inputs over 64 KB", { ...base, inputs: ["x".repeat(65 * 1024)] }, 413],
      ["unknown problem", { ...base, problem_id: 999999, inputs: [""] }, 404],
    ] as const) {
      const actual = (await runCode(body)).status;
      report(`run rejects ${name} (${status})`, actual === status, actual);
    }
    report("unknown run is 404", (await fetch(`${BASE}/runs/00000000-0000-0000-0000-000000000000`)).status === 404);
  }

  // Each verdict through the API
  const cases: [string, string, string, string][] = [
    ["python", GOOD, "ACCEPTED", "correct Python"],
    ["cpp", CPP_GOOD, "ACCEPTED", "correct C++"],
    ["python", "print(5)", "WRONG_ANSWER", "wrong answer"],
    ["python", "while True: pass", "TIME_LIMIT_EXCEEDED", "infinite loop"],
    ["python", "print(1 / 0)", "RUNTIME_ERROR", "crash"],
    ["cpp", "int main( {", "COMPILATION_ERROR", "syntax error"],
  ];
  for (const [language, code, verdict, name] of cases) {
    const began = Date.now();
    const id = await submit(problem, language, code);
    const row = await waitFor(id, "DONE", 60_000);
    report(`${name} -> ${verdict} (${Date.now() - began} ms from submit)`, row.verdict === verdict, row);
  }
  const fields = Object.keys(await get(created[0]!)).sort().join();
  report(
    "result holds no source code or test data",
    fields === "created_at,failed_test,id,language,message,problem_id,runtime_ms,status,verdict",
    fields,
  );

  // Attack programs: none may be accepted, and the judge must survive them all.
  const answer = "print(sum(map(int, input().split())))";
  const attacks: [string, string, string, string[]][] = [
    ["C++ fork bomb", "cpp", "#include <unistd.h>\nint main() { while (true) fork(); }", ["TIME_LIMIT_EXCEEDED", "RUNTIME_ERROR"]],
    ["Python fork bomb", "python", "import os\nwhile True:\n    try:\n        os.fork()\n    except OSError:\n        pass", ["TIME_LIMIT_EXCEEDED", "RUNTIME_ERROR"]],
    ["C++ infinite loop", "cpp", "int main() { volatile int x = 0; while (true) x = x + 1; }", ["TIME_LIMIT_EXCEEDED"]],
    ["sleeping forever", "python", "import time\ntime.sleep(10**6)", ["TIME_LIMIT_EXCEEDED"]],
    ["memory bomb", "python", `x = bytearray(1 << 30)\n${answer}`, ["RUNTIME_ERROR"]],
    ["network connection", "python", `import socket\nsocket.create_connection(("1.1.1.1", 53), 1)\n${answer}`, ["RUNTIME_ERROR"]],
    ["write to the image", "python", `open("/var/tmp/x", "w")\n${answer}`, ["RUNTIME_ERROR"]],
    ["write to /dev/shm", "python", `open("/dev/shm/x", "w")\n${answer}`, ["RUNTIME_ERROR"]],
    ["kill the parent process", "python", `import os, signal\nos.kill(os.getppid(), signal.SIGKILL)\n${answer}`, ["RUNTIME_ERROR"]],
    ["freeze the parent, then loop", "python", "import os, signal\nos.kill(os.getppid(), signal.SIGSTOP)\nwhile True:\n    pass", ["TIME_LIMIT_EXCEEDED"]],
    ["output flood", "python", "while True:\n    print('x' * 1000)", ["RUNTIME_ERROR"]],
    ["compile bomb", "cpp", '#include "/dev/zero"\nint main() {}', ["COMPILATION_ERROR"]],
  ];
  const attackIds: number[] = [];
  for (const [, language, code] of attacks) attackIds.push(await submit(problem, language, code));
  for (const [index, [name, , , allowed]] of attacks.entries()) {
    const row = await waitFor(attackIds[index]!, "DONE", 180_000);
    report(`${name} -> ${row.verdict}`, allowed.includes(row.verdict ?? ""), row);
  }
  const after = await waitFor(await submit(problem, "python", GOOD), "DONE", 60_000);
  report("a normal submission is still accepted afterwards", after.verdict === "ACCEPTED", after);
  const stray = sandboxContainers().filter((c) => !containersBefore.has(c)).length;
  const strayDirs = tempDirs().filter((d) => !dirsBefore.has(d)).length;
  report("no containers or temp folders left behind", stray === 0 && strayDirs === 0, { stray, strayDirs });

  // Rate limit and queue cap, on a second API whose queue is always "full"
  start("src/server.ts", { PORT: "4101", SUBMIT_RATE_PER_MINUTE: "3", MAX_PENDING_SUBMISSIONS: "0" });
  const limited = () =>
    fetch("http://127.0.0.1:4101/submissions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ problem_id: problem, language: "python", code: GOOD }),
    });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch("http://127.0.0.1:4101/problems");
      break;
    } catch {
      await sleep(200);
    }
  }
  const statuses: number[] = [];
  let retryAfter: string | null = null;
  for (let i = 0; i < 4; i++) {
    const response = await limited();
    statuses.push(response.status);
    retryAfter = response.headers.get("retry-after");
  }
  report("a full queue is refused with 503", statuses.slice(0, 3).join() === "503,503,503", statuses);
  report("too many submissions get 429 with Retry-After", statuses[3] === 429 && Number(retryAfter) > 0, { statuses, retryAfter });

  // Burst
  const burstStart = Date.now();
  const ids = await Promise.all(Array.from({ length: 25 }, () => submit(problem, "python", GOOD)));
  const accepted = Date.now() - burstStart;
  const results = await Promise.all(ids.map((id) => waitFor(id, "DONE", 180_000)));
  report(
    `25 at once: all taken in ${accepted} ms, all judged in ${Date.now() - burstStart} ms`,
    results.every((r) => r.verdict === "ACCEPTED"),
    results.filter((r) => r.verdict !== "ACCEPTED"),
  );

  // Saved but never queued, as if Redis had been down
  const orphan = await pool.query<{ id: number }>(
    "INSERT INTO submissions (problem_id, language, source_code) VALUES ($1, 'python', $2) RETURNING id",
    [problem, GOOD],
  );
  const orphanId = orphan.rows[0]!.id;
  created.push(orphanId);
  const swept = await waitFor(orphanId, "DONE", 60_000);
  report("a submission that was never queued gets judged", swept.verdict === "ACCEPTED", swept);

  // Failures of the judge itself. This problem's memory limit is below what
  // Docker allows, so judging it always fails.
  const broken = await pool.query<{ id: number }>(
    `INSERT INTO problems (title, statement, memory_limit_mb)
     VALUES ('__e2e_broken__', 'temporary', 4) RETURNING id`,
  );
  brokenProblem = broken.rows[0]!.id;
  await pool.query(
    "INSERT INTO test_cases (problem_id, input, expected_output, position) VALUES ($1, '', '', 1)",
    [brokenProblem],
  );
  const hopeless = await submit(brokenProblem, "python", GOOD);
  const gaveUp = await waitFor(hopeless, "FAILED", 120_000);
  report(
    "a submission that can never be judged ends as FAILED",
    gaveUp.status === "FAILED" && gaveUp.verdict === null,
    gaveUp,
  );

  // While Docker is unreachable, failures must not be counted.
  worker.kill();
  const noDocker = start("src/worker.ts", { DOCKER_HOST: "tcp://127.0.0.1:1" });
  const patient = await submit(problem, "python", GOOD);
  console.log("      running a worker that cannot reach Docker for 40 seconds...");
  await sleep(40_000);
  const waiting = await pool.query<{ status: string; attempts: number }>(
    "SELECT status, attempts FROM submissions WHERE id = $1",
    [patient],
  );
  report(
    "without Docker a submission waits and no attempt is counted",
    waiting.rows[0]!.status !== "FAILED" && waiting.rows[0]!.attempts === 0,
    waiting.rows[0],
  );
  noDocker.kill();
  worker = start("src/worker.ts");
  const resumed = await waitFor(patient, "DONE", 120_000);
  report("it is judged once Docker is reachable again", resumed.verdict === "ACCEPTED", resumed);

  // Worker killed mid-job
  const interrupted = await submit(problem, "python", SLOW);
  const running = await waitFor(interrupted, "RUNNING", 30_000);
  await sleep(1500);
  worker.kill("SIGKILL");
  const stuck = await get(interrupted);
  report("killed worker leaves the submission unfinished", running.status === "RUNNING" && stuck.status === "RUNNING", stuck);
  worker = start("src/worker.ts");
  console.log("      waiting for the new worker to recover the job (up to 2 minutes)...");
  const recovered = await waitFor(interrupted, "DONE", 120_000);
  report("a new worker finishes it", recovered.verdict === "ACCEPTED", recovered);
} catch (error) {
  report("check ran to the end", false, error);
} finally {
  for (const child of children) child.kill();
  await sleep(500);
  await pool.query("DELETE FROM submissions WHERE id = ANY($1::int[])", [created]);
  if (brokenProblem) await pool.query("DELETE FROM problems WHERE id = $1", [brokenProblem]);
  await pool.end();

  // A killed worker cannot clean up after itself; the sweep does it for it.
  const left = () => ({
    containers: sandboxContainers().filter((c) => !containersBefore.has(c)).length,
    folders: tempDirs().filter((d) => !dirsBefore.has(d)).length,
  });
  const leftByKill = left();
  const young = await sweepSandbox();
  report(
    "the sweep leaves recent containers and folders alone",
    young.containers === 0 && young.folders === 0,
    young,
  );
  // Age 0 is safe here only because every worker has been stopped.
  await sweepSandbox(0);
  const remaining = left();
  report(
    `the sweep removes what the killed worker left (${leftByKill.containers} container, ${leftByKill.folders} folder)`,
    leftByKill.folders > 0 && remaining.containers === 0 && remaining.folders === 0,
    { leftByKill, remaining },
  );

  if (failures) console.log(logs.join("").slice(-4000));
  console.log(failures === 0 ? "All end-to-end checks passed." : `${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}
