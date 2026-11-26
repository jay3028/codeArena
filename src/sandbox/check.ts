// Runs deliberately bad programs and checks that each limit holds.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { withProgram, type RunLimits } from "./program.js";
import { SANDBOX_LABEL, type ContainerResult } from "./container.js";

const HEADERS = `#include <arpa/inet.h>
#include <cerrno>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <sys/socket.h>
#include <unistd.h>
`;

interface Case {
  name: string;
  body: string;
  stdin?: string;
  limits?: Partial<RunLimits>;
  expect: (result: ContainerResult) => boolean;
}

const cases: Case[] = [
  {
    name: "reads stdin and writes stdout",
    body: `int main() { int a, b; if (scanf("%d %d", &a, &b) != 2) return 1; printf("%d\\n", a + b); }`,
    stdin: "2 3\n",
    expect: (r) => r.exitCode === 0 && r.stdout === "5\n" && !r.timedOut,
  },
  {
    name: "non-zero exit code is reported",
    body: `int main() { return 3; }`,
    expect: (r) => r.exitCode === 3 && !r.timedOut && !r.memoryExceeded,
  },
  {
    name: "crash is reported",
    body: `int main() { abort(); }`,
    expect: (r) => r.exitCode !== 0 && !r.timedOut,
  },
  {
    name: "infinite loop is killed",
    body: `int main() { volatile int x = 0; while (true) x = x + 1; }`,
    limits: { timeLimitMs: 1000 },
    expect: (r) => r.timedOut && r.exitCode !== 0 && r.durationMs < 4000,
  },
  {
    name: "sleeping program is killed (wall clock, not CPU time)",
    body: `int main() { sleep(60); }`,
    limits: { timeLimitMs: 1000 },
    expect: (r) => r.timedOut && r.durationMs < 4000,
  },
  {
    name: "a program just inside its time limit is not timed out",
    body: `#include <chrono>
int main() { auto s = std::chrono::steady_clock::now(); while (std::chrono::steady_clock::now() - s < std::chrono::milliseconds(1950)) {} puts("done"); }`,
    expect: (r) => !r.timedOut && r.stdout === "done\n",
  },
  {
    name: "a program well over its time limit is timed out",
    body: `int main() { usleep(2800 * 1000); puts("done"); }`,
    expect: (r) => r.timedOut,
  },
  {
    name: "memory limit kills a large allocation",
    // volatile stops the compiler from removing the unused allocation.
    body: `int main() { size_t n = 512u << 20; volatile char* p = (char*)malloc(n); if (!p) return 1; for (size_t i = 0; i < n; i += 4096) p[i] = 1; printf("%d\\n", p[0]); }`,
    limits: { memoryLimitMb: 128 },
    expect: (r) => r.memoryExceeded && r.exitCode !== 0 && r.stdout === "",
  },
  {
    name: "process count is capped",
    body: `int main() { int made = 0; while (made < 1000) { pid_t p = fork(); if (p < 0) break; if (p == 0) { pause(); _exit(0); } made++; } printf("%d\\n", made); }`,
    expect: (r) => Number(r.stdout) > 0 && Number(r.stdout) < 64,
  },
  {
    name: "network is unreachable",
    body: `int main() { int s = socket(AF_INET, SOCK_STREAM, 0); sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(53); inet_pton(AF_INET, "1.1.1.1", &a.sin_addr); int r = connect(s, (sockaddr*)&a, sizeof a); puts(r == 0 ? "connected" : errno == ENETUNREACH ? "unreachable" : strerror(errno)); }`,
    expect: (r) => r.stdout === "unreachable\n",
  },
  {
    name: "filesystem is read-only apart from /tmp",
    body: `int main() { const char* paths[] = {"/x", "/etc/x", "/app/x", "/dev/shm/x", "/var/tmp/x", "/tmp/x"}; for (const char* p : paths) putchar(fopen(p, "w") ? 'w' : '-'); }`,
    // /var/tmp is writable by anyone in the image, so only --read-only blocks it.
    expect: (r) => r.stdout === "-----w",
  },
  {
    name: "runs as an unprivileged user and cannot see the source",
    body: `int main() { printf("%d %d %d\\n", (int)getuid(), (int)getgid(), access("/src/main.cpp", F_OK)); }`,
    expect: (r) => r.stdout === "65534 65534 -1\n",
  },
  {
    name: "output flood is cut off",
    body: `int main() { while (true) puts("spam spam spam spam"); }`,
    expect: (r) => r.outputExceeded && r.stdout.length <= 1024 * 1024,
  },
];

const tempDirs = () => readdirSync(tmpdir()).filter((n) => n.startsWith("codearena-job-")).length;
const tempDirsBefore = tempDirs();
let failures = 0;

function report(name: string, passed: boolean, detail?: unknown): void {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

for (const test of cases) {
  await withProgram("cpp", HEADERS + test.body, async (compiled) => {
    if (!compiled.ok) return report(test.name, false, compiled.message);
    const result = await compiled.program.run(test.stdin ?? "", {
      timeLimitMs: 2000,
      memoryLimitMb: 256,
      ...test.limits,
    });
    report(test.name, test.expect(result), {
      ...result,
      stdout: result.stdout.slice(0, 300),
      stderr: result.stderr.slice(0, 300),
    });
  });
}

const noisy =
  Array.from({ length: 200 }, (_, i) => `#warning note ${i} ${"x".repeat(80)}\n`).join("") +
  "#include <regex>\nint main() { std::regex r(\"a+\"); }\n";
await withProgram("cpp", noisy, async (compiled) => {
  report("many compiler warnings do not reject a valid program", compiled.ok, compiled);
});

const manyErrors = "int main() {\n" + "  undeclared_name_that_is_long_enough();\n".repeat(500) + "}\n";
await withProgram("cpp", manyErrors, async (compiled) => {
  report(
    "a very long error message is cut short",
    !compiled.ok && compiled.message.includes("error") && compiled.message.length <= 16 * 1024,
    compiled,
  );
});

await withProgram("cpp", "int main( {", async (compiled) => {
  report("syntax error returns the compiler message", !compiled.ok && compiled.message.includes("error"), compiled);
});

await withProgram("cpp", `#include "/dev/zero"\nint main() {}`, async (compiled) => {
  report("a compile bomb is stopped", !compiled.ok, compiled);
});

const leftovers = execFileSync("docker", ["ps", "--all", "--quiet", "--filter", `label=${SANDBOX_LABEL}`], {
  encoding: "utf8",
}).trim();
report("no sandbox containers left behind", leftovers === "", leftovers);
report("no temporary directories left behind", tempDirs() === tempDirsBefore);

console.log(failures === 0 ? "All sandbox checks passed." : `${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
