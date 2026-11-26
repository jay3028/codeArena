// Judges known programs against the seeded problems and checks every verdict.
// Needs the database running and seeded.
import { pool } from "../db.js";
import type { Language } from "../sandbox/program.js";
import { problems } from "../seed-data.js";
import { judge, type Judgement } from "./judge.js";
import { loadJudgingData } from "./load.js";

const cpp = (body: string) => `#include <bits/stdc++.h>\nusing namespace std;\n${body}`;

// A correct solution to every seeded problem, in both languages.
const solutions: Record<string, Record<Language, string>> = {
  "Sum of Two Numbers": {
    cpp: cpp(`int main() { long long a, b; cin >> a >> b; cout << a + b << endl; }`),
    python: `a, b = map(int, input().split())\nprint(a + b)`,
  },
  "Maximum Element": {
    cpp: cpp(`int main() { int n; cin >> n; long long x, best = LLONG_MIN; while (n--) { cin >> x; best = max(best, x); } cout << best << endl; }`),
    python: `input()\nprint(max(map(int, input().split())))`,
  },
  "Reverse a String": {
    cpp: cpp(`int main() { string s; cin >> s; reverse(s.begin(), s.end()); cout << s << endl; }`),
    python: `print(input()[::-1])`,
  },
  "Balanced Brackets": {
    cpp: cpp(`int main() { string s, st; cin >> s; for (char c : s) { if (c == '(') st += ')'; else if (c == '[') st += ']'; else if (c == '{') st += '}'; else if (st.empty() || st.back() != c) { puts("NO"); return 0; } else st.pop_back(); } puts(st.empty() ? "YES" : "NO"); }`),
    python: `st = []\nok = True\nfor c in input():\n    if c in "([{":\n        st.append({"(": ")", "[": "]", "{": "}"}[c])\n    elif not st or st.pop() != c:\n        ok = False\n        break\nprint("YES" if ok and not st else "NO")`,
  },
  "Count Primes": {
    cpp: cpp(`int main() { int n; cin >> n; vector<bool> c(n + 1); int count = 0; for (long long i = 2; i <= n; i++) if (!c[i]) { count++; for (long long j = i * i; j <= n; j += i) c[j] = true; } cout << count << endl; }`),
    python: `n = int(input())\nis_prime = bytearray([1]) * (n + 1)\nis_prime[:2] = bytes(min(2, n + 1))\nfor i in range(2, int(n ** 0.5) + 1):\n    if is_prime[i]:\n        is_prime[i * i::i] = bytes(len(range(i * i, n + 1, i)))\nprint(sum(is_prime))`,
  },
};

interface Case {
  name: string;
  language: Language;
  source: string;
  expect: Partial<Judgement>;
}

const sumCpp = (print: string) =>
  cpp(`int main() { long long a, b; cin >> a >> b; ${print} }`);
const sumPython = (print: string) => `a, b = map(int, input().split())\n${print}`;

// All of these are submitted to "Sum of Two Numbers".
const badPrograms: Case[] = [
  // Test 1 is "2 3" and passes by luck; test 2 is the first to fail.
  { name: "wrong answer on test 2", language: "cpp", source: cpp(`int main() { puts("5"); }`), expect: { verdict: "WRONG_ANSWER", failedTest: 2 } },
  { name: "wrong answer on test 2", language: "python", source: `print(5)`, expect: { verdict: "WRONG_ANSWER", failedTest: 2 } },
  { name: "infinite loop", language: "cpp", source: cpp(`int main() { volatile int x = 0; while (true) x = x + 1; }`), expect: { verdict: "TIME_LIMIT_EXCEEDED", failedTest: 1 } },
  { name: "infinite loop", language: "python", source: `while True:\n    pass`, expect: { verdict: "TIME_LIMIT_EXCEEDED", failedTest: 1 } },
  { name: "right output, then timeout", language: "python", source: sumPython(`print(a + b, flush=True)\nwhile True:\n    pass`), expect: { verdict: "TIME_LIMIT_EXCEEDED" } },
  { name: "right output, then non-zero exit", language: "cpp", source: sumCpp(`cout << a + b << endl; return 1;`), expect: { verdict: "RUNTIME_ERROR", failedTest: 1 } },
  { name: "division by zero", language: "cpp", source: sumCpp(`volatile long long zero = 0; cout << a / zero;`), expect: { verdict: "RUNTIME_ERROR" } },
  { name: "division by zero", language: "python", source: `print(1 / 0)`, expect: { verdict: "RUNTIME_ERROR" } },
  { name: "syntax error is a runtime error", language: "python", source: `def (`, expect: { verdict: "RUNTIME_ERROR" } },
  { name: "memory limit", language: "python", source: `x = bytearray(1 << 30)\nprint(len(x))`, expect: { verdict: "RUNTIME_ERROR" } },
  { name: "memory limit", language: "cpp", source: cpp(`int main() { size_t n = 1u << 30; volatile char* p = (char*)malloc(n); if (!p) return 1; for (size_t i = 0; i < n; i += 4096) p[i] = 1; puts("5"); }`), expect: { verdict: "RUNTIME_ERROR", message: "Memory limit exceeded" } },
  { name: "output flood", language: "python", source: `while True:\n    print("x" * 1000)`, expect: { verdict: "RUNTIME_ERROR", message: "Output limit exceeded" } },
  { name: "syntax error", language: "cpp", source: `int main( {`, expect: { verdict: "COMPILATION_ERROR", runtimeMs: null, failedTest: null } },
  { name: "trailing spaces and CRLF are accepted", language: "cpp", source: sumCpp(`cout << a + b << "  \\r\\n\\r\\n";`), expect: { verdict: "ACCEPTED" } },
  { name: "stderr is not part of the answer", language: "python", source: sumPython(`import sys\nprint("debug", file=sys.stderr)\nprint(a + b)`), expect: { verdict: "ACCEPTED" } },
  { name: "hidden input cannot leak through a message", language: "python", source: `import sys\nsys.exit(input())`, expect: { verdict: "RUNTIME_ERROR", message: null } },
];

let failures = 0;

async function check(title: string, test: Case): Promise<void> {
  const { rows } = await pool.query<{ id: number }>("SELECT id FROM problems WHERE title = $1", [title]);
  const data = rows[0] && (await loadJudgingData(rows[0].id));
  if (!data) throw new Error(`Problem "${title}" is missing: run npm run seed`);

  const result = await judge(test.language, test.source, data.tests, data.limits);
  const passed = Object.entries(test.expect).every(
    ([key, value]) => result[key as keyof Judgement] === value,
  );
  const time = result.runtimeMs === null ? "" : ` (${result.runtimeMs} ms)`;
  console.log(`${passed ? "PASS" : "FAIL"}  [${test.language}] ${title}: ${test.name} -> ${result.verdict}${time}`);
  if (!passed) {
    failures++;
    console.log(result);
  }
}

try {
  for (const { title } of problems) {
    for (const language of ["cpp", "python"] as const) {
      const source = solutions[title]?.[language];
      if (!source) throw new Error(`No reference solution for "${title}"`);
      await check(title, { name: "correct solution", language, source, expect: { verdict: "ACCEPTED" } });
    }
  }
  for (const test of badPrograms) await check("Sum of Two Numbers", test);

  console.log(failures === 0 ? "All verdict checks passed." : `${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  await pool.end();
}
