// Tests the judge's problems. Needs no server, database or Docker.
//  - every reference solution gives the hand-written sample answers
//  - where there is a brute-force solution, the two agree on random inputs
//  - tests are of a reasonable size, with answers the judge can compare
//  - the web page's list of problems matches
import { problems as first } from "../seed-data.js";
import { problems } from "./index.js";
import { randomFrom, toSeed } from "./kit.js";

const RANDOM_CASES = 300;
const MAX_TEST_BYTES = 1024 * 1024;

let failures = 0;
function fail(message: string): void {
  failures++;
  console.log(`FAIL  ${message}`);
}
const short = (text: string) => JSON.stringify(text.length > 200 ? `${text.slice(0, 200)}...` : text);

let compared = 0;
let bytes = 0;
let tests = 0;
for (const problem of problems) {
  try {
    for (const [input, expected] of problem.samples) {
      const got = String(problem.solve(input));
      if (got !== expected) fail(`${problem.title}: sample ${short(input)} gives ${short(got)}, written ${short(expected)}`);
      if (problem.brute && String(problem.brute(input)) !== expected) {
        fail(`${problem.title}: brute force on sample ${short(input)} gives ${short(String(problem.brute(input)))}`);
      }
    }
    if (problem.brute) {
      if (!problem.gen) fail(`${problem.title}: has a brute force but no random inputs`);
      else {
        compared++;
        const random = randomFrom(`check ${problem.title}`);
        for (let i = 0; i < RANDOM_CASES; i++) {
          const input = problem.gen(random);
          const [a, b] = [String(problem.solve(input)), String(problem.brute(input))];
          if (a !== b) {
            fail(`${problem.title}: on ${short(input)} solve gives ${short(a)}, brute force ${short(b)}`);
            break;
          }
        }
      }
    }
    const seed = toSeed(problem);
    if (seed.tests.length < 4) fail(`${problem.title}: only ${seed.tests.length} tests`);
    for (const test of seed.tests) {
      tests++;
      bytes += test.input.length + test.output.length;
      if (test.input.length > MAX_TEST_BYTES || test.output.length > MAX_TEST_BYTES / 2) fail(`${problem.title}: a test is too large`);
      if (!test.output.trim() || /undefined|NaN|Infinity/.test(test.output)) fail(`${problem.title}: bad expected output ${short(test.output)} for ${short(test.input)}`);
    }
  } catch (error) {
    fail(`${problem.title}: ${error instanceof Error ? error.stack : error}`);
  }
}

const titles = [...first, ...problems].map((p) => p.title);
if (new Set(titles).size !== titles.length) fail("two problems share a title");

// The web page groups problems with its own list, which must name the same ones.
const page = new URL("../../public/js/study/judged.js", import.meta.url).href;
const { JUDGED } = (await import(page)) as { JUDGED: [string, string | null, string][] };
const listed = new Map(JUDGED.map(([title, module, level]) => [title, { module, level }]));
for (const problem of problems) {
  const entry = listed.get(problem.title);
  if (!entry) fail(`${problem.title}: missing from public/js/study/judged.js`);
  else if (entry.module !== problem.module || entry.level !== problem.level) fail(`${problem.title}: module or level differs in judged.js`);
}
for (const title of listed.keys()) if (!titles.includes(title)) fail(`judged.js names an unknown problem: ${title}`);
for (const { title } of first) if (!listed.has(title)) fail(`${title}: missing from public/js/study/judged.js`);

console.log(
  `${titles.length} problems; ${tests} generated tests (${(bytes / 1048576).toFixed(1)} MB); ` +
    `${compared} compared with brute force on ${RANDOM_CASES} random inputs each`,
);
console.log(failures ? `${failures} check(s) failed.` : "All problem checks passed.");
process.exitCode = failures ? 1 : 0;
