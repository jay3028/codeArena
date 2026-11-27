// Tests every lesson:
//  - the visualisation's final answer matches an independently computed one
//  - every step points at a line that exists in all four listings
//  - all four listings compile, run and print that answer, for several inputs
//  - the playback engine moves correctly
// C++, Java and Python run in Docker containers; JavaScript runs in Node.
import { execFile } from "node:child_process";
import { chmod, mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import vm from "node:vm";
import { createPlayer } from "../public/js/lab/engine.js";
import { LANGUAGES, around, listing, shuffled } from "../public/js/lab/format.js";
import { LESSONS } from "../public/js/lab/curriculum.js";

const exec = promisify(execFile);
let failures = 0;
const fail = (message) => {
  failures++;
  console.log(`FAIL  ${message}`);
};

// A fixed seed, so a failure can be reproduced.
let seed = 20261127;
const random = (n) => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
const numbers = (count, range = 40) => Array.from({ length: count }, () => random(range * 2) - range);

// Raw form input, as a visitor would type it.
const RANDOM_INPUTS = {
  "bubble-sort": () => ({ values: numbers(1 + random(10), 9).join(",") }),
  "binary-search": () => {
    const values = [...new Set(numbers(1 + random(12), 30))].sort((a, b) => a - b);
    return { values: values.join(","), target: String(random(2) ? values[random(values.length)] : random(70) - 35) };
  },
  "reverse-linked-list": () => ({ values: numbers(1 + random(7)).join(",") }),
  "valid-parentheses": () => {
    if (random(2)) {
      let text = "";
      for (let i = 0; i < 1 + random(5); i++) {
        const [open, close] = ["()", "[]", "{}"][random(3)];
        text = random(2) ? open + text + close : text + open + close;
      }
      return { text };
    }
    return { text: Array.from({ length: 1 + random(8) }, () => "()[]{}"[random(6)]).join("") };
  },
  "inorder-traversal": () => {
    const items = [random(50)];
    let open = 2;
    while (items.length < 13 && open > 0 && random(5)) {
      const value = random(4) ? random(50) : null;
      items.push(value);
      open += value === null ? -1 : 1;
    }
    return { items: items.map(String).join(",") };
  },
  bfs: () => {
    const count = 2 + random(8);
    const edges = [];
    for (let i = 0; i < 1 + random(12); i++) {
      const a = random(count);
      edges.push(`${a}-${(a + 1 + random(count - 1)) % count}`);
    }
    return { count: String(count), edges: edges.join(","), source: String(random(count)) };
  },
  "climbing-stairs": () => ({ n: String(1 + random(14)) }),
};

/** The answer the visualisation arrives at, read from its own final states. */
const SHOWN_ANSWER = {
  "bubble-sort": (steps) => steps.at(-1).view[0].values.join(" "),
  "binary-search": (steps) => (steps.at(-1).at === "found" ? String(steps.at(-1).vars.mid) : "-1"),
  "reverse-linked-list": (steps) => {
    const { values, next, pointers } = steps.at(-1).view[0];
    const out = [];
    for (let i = pointers.prev; i !== null; i = next[i]) out.push(values[i]);
    return out.join(" ");
  },
  "valid-parentheses": (steps) => String(steps.at(-1).at === "end" && steps.at(-1).view[1].items.length === 0),
  "inorder-traversal": (steps) => steps.at(-1).view[2].items.join(" "),
  bfs: (steps) => steps.at(-1).view[2].items.join(" "),
  "climbing-stairs": (steps) => String(steps.at(-1).view[0].values.at(-1)),
};

const CASES = 12; // per lesson for the visualisation and JavaScript
const COMPILED_CASES = 4; // per lesson for C++, Java and Python

const compiled = []; // { lesson, input, expected }

for (const lesson of LESSONS) {
  const before = failures;
  const makeRandom = RANDOM_INPUTS[lesson.id];
  const shown = SHOWN_ANSWER[lesson.id];
  if (!makeRandom || !shown) {
    fail(`${lesson.id}: add its random input and shown answer to this script`);
    continue;
  }
  const defaults = Object.fromEntries(lesson.input.fields.map((f) => [f.name, f.value]));
  const raws = [defaults, ...lesson.examples.map((e) => e.values), ...Array.from({ length: CASES }, makeRandom)];

  raws.forEach((raw, number) => {
    let input;
    try {
      input = lesson.input.parse(raw);
    } catch (error) {
      return fail(`${lesson.id}: input ${JSON.stringify(raw)} was rejected: ${error.message}`);
    }
    const expected = lesson.output(input);
    const steps = lesson.run(input);
    const answer = shown(steps);
    if (answer !== expected) fail(`${lesson.id} ${JSON.stringify(raw)}: the visualisation shows "${answer}", expected "${expected}"`);
    if (steps.length < 2 || steps.length > 400) fail(`${lesson.id}: ${steps.length} steps`);

    for (const [language] of LANGUAGES) {
      const code = listing(lesson.code[language](input));
      for (const step of steps) {
        if (!code.labels.has(step.at)) {
          fail(`${lesson.id}: the ${language} listing has no line for "${step.at}"`);
          break;
        }
      }
    }

    // JavaScript, here.
    const printed = [];
    try {
      vm.runInNewContext(listing(lesson.code.javascript(input)).text, { console: { log: (...a) => printed.push(a.join(" ")) } }, { timeout: 2000 });
      if (printed.join("\n").trim() !== expected) fail(`${lesson.id} ${JSON.stringify(raw)}: JavaScript printed "${printed.join(" ")}", expected "${expected}"`);
    } catch (error) {
      fail(`${lesson.id}: JavaScript failed: ${error.message}`);
    }

    // The default, the examples, and a few random ones go to the compilers.
    if (number < 1 + lesson.examples.length + COMPILED_CASES) compiled.push({ lesson, input, expected });
  });

  for (const wrong of [{}, Object.fromEntries(lesson.input.fields.map((f) => [f.name, "not valid!"]))]) {
    const raw = Object.fromEntries(lesson.input.fields.map((f) => [f.name, wrong[f.name] ?? ""]));
    try {
      lesson.input.parse(raw);
      fail(`${lesson.id}: accepted bad input ${JSON.stringify(raw)}`);
    } catch {
      // expected
    }
  }

  for (const question of lesson.quiz) {
    if (!(question.answer >= 0 && question.answer < question.options.length)) fail(`${lesson.id}: a quiz answer is out of range`);
    if (new Set(question.options).size !== question.options.length) fail(`${lesson.id}: a quiz question repeats an option`);
  }

  const catalog = "public/data/catalog.json";
  if (existsSync(catalog)) {
    const known = new Set(JSON.parse(await readFile(catalog, "utf8")).problems.map((p) => p[0]));
    for (const slug of lesson.practice) if (!known.has(slug)) fail(`${lesson.id}: practice problem "${slug}" is not in the data`);
  }
  if (failures === before) console.log(`PASS  ${lesson.id}: visualisation, line links, JavaScript, input checks`);
}

// Quiz options are shuffled: every position must be possible, nothing lost.
{
  const first = new Set();
  let complete = true;
  for (let i = 0; i < 200; i++) {
    const order = shuffled([0, 1, 2, 3], () => random(1000) / 1000);
    first.add(order[0]);
    complete &&= [...order].sort().join() === "0,1,2,3";
  }
  if (complete && first.size === 4) console.log("PASS  quiz options: shuffled, none lost");
  else fail("quiz shuffle");
}

// The phone's code extract always holds the highlighted line.
{
  let good = around([], 3).join() === "0,3";
  for (let total = 1; total <= 40; total++) {
    for (let line = 0; line < total; line++) {
      const [from, to] = around([line], total);
      good &&= from >= 0 && to <= total && line >= from && line < to && to - from === Math.min(total, 5);
    }
  }
  const [from, to] = around([10, 11, 12], 30);
  good &&= from <= 10 && to > 12;
  if (good) console.log("PASS  code extract: stays in range and shows the highlighted lines");
  else fail("code extract");
}

// The playback engine.
{
  let last;
  const player = createPlayer(3, (state) => (last = state));
  player.previous();
  const atStart = last.index === 0;
  player.next();
  player.next();
  player.next();
  const atEnd = last.index === 2;
  player.reset();
  player.setDelay(5);
  player.play();
  const playing = last.playing;
  await new Promise((done) => setTimeout(done, 80));
  const played = last.index === 2 && !last.playing;
  player.reset();
  player.play();
  player.pause();
  await new Promise((done) => setTimeout(done, 40));
  const paused = last.index === 0 && !last.playing;
  player.destroy();
  if (atStart && atEnd && playing && played && paused) console.log("PASS  playback: next, previous, bounds, play to the end, pause");
  else fail(`playback ${JSON.stringify({ atStart, atEnd, playing, played, paused })}`);
}

// C++, Java and Python: one container per language runs every program.
const MARK = "@@CASE";
const RUNNERS = {
  cpp: {
    image: "gcc:14",
    file: "main.cpp",
    command: (i) => `g++ -w -std=c++17 -o /tmp/p${i} /src/${i}/main.cpp && /tmp/p${i}`,
  },
  java: {
    image: "eclipse-temurin:21-jdk-alpine",
    file: "Main.java",
    command: (i) => `mkdir -p /tmp/${i} && javac -d /tmp/${i} /src/${i}/Main.java && java -cp /tmp/${i} Main`,
  },
  python: {
    image: "python:3.13-slim",
    file: "main.py",
    command: (i) => `python3 /src/${i}/main.py`,
  },
};

for (const [language, runner] of Object.entries(RUNNERS)) {
  const dir = await mkdtemp(join(tmpdir(), "codearena-lab-"));
  try {
    await chmod(dir, 0o755);
    const script = [];
    for (const [i, { lesson, input }] of compiled.entries()) {
      await mkdir(join(dir, String(i)));
      await writeFile(join(dir, String(i), runner.file), listing(lesson.code[language](input)).text + "\n");
      script.push(`echo "${MARK} ${i}"`, `(${runner.command(i)}) 2>&1`);
    }
    await writeFile(join(dir, "run.sh"), script.join("\n") + "\n");

    const { stdout } = await exec(
      "docker",
      ["run", "--rm", "--pull", "never", "--network", "none", "--memory", "1g", "--mount", `type=bind,source=${dir},target=/src,readonly`, runner.image, "sh", "/src/run.sh"],
      { maxBuffer: 16 * 1024 * 1024, timeout: 600_000 },
    );
    const outputs = new Map();
    for (const block of stdout.split(`${MARK} `).slice(1)) {
      const newline = block.indexOf("\n");
      outputs.set(Number(block.slice(0, newline)), block.slice(newline + 1).trim());
    }
    const wrong = compiled.filter(({ expected }, i) => outputs.get(i) !== expected);
    for (const item of wrong.slice(0, 3)) {
      fail(`${language} ${item.lesson.id}: printed "${(outputs.get(compiled.indexOf(item)) ?? "nothing").slice(0, 400)}", expected "${item.expected}"`);
    }
    if (!wrong.length) console.log(`PASS  ${language}: ${compiled.length} programs compiled, ran and printed the expected answer`);
  } catch (error) {
    fail(`${language}: could not run: ${(error.stderr || error.message).slice(0, 600)}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

console.log(failures ? `${failures} check(s) failed.` : "All lesson checks passed.");
process.exitCode = failures ? 1 : 0;
