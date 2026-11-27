// What a problem of the local judge is made of.
//
// Expected outputs are not typed out: `solve` produces them when the database is
// seeded. problems:check holds `solve` to the hand-written sample answers and,
// where there is one, to a second, brute-force solution on random inputs.
import type { SeedProblem, SeedTest } from "../seed-data.js";

export type Level = "E" | "M" | "H";

/** A seeded pseudo-random source, so that every seeding gives the same tests. */
export interface Random {
  /** A whole number from `low` to `high`, both included. */
  int(low: number, high: number): number;
  list(length: number, low: number, high: number): number[];
  word(length: number, letters?: string): string;
  shuffle<T>(items: T[]): T[];
}

export function randomFrom(text: string): Random {
  let state = 2166136261;
  for (const c of text) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (low: number, high: number) => low + Math.floor(next() * (high - low + 1));
  return {
    int,
    list: (length, low, high) => Array.from({ length }, () => int(low, high)),
    word: (length, letters = "abc") => Array.from({ length }, () => letters[int(0, letters.length - 1)]).join(""),
    shuffle(items) {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
  };
}

export interface Problem {
  title: string;
  level: Level;
  /** Curriculum module id. null: too basic to count towards one. */
  module: string | null;
  text: string;
  input: string;
  output: string;
  /** [input, expected output], written by hand and shown to the student. */
  samples: [string, string][];
  /** Hidden edge cases. */
  edges: string[];
  /** A small random input, for hidden tests and the brute-force comparison. */
  gen?: (r: Random) => string;
  /** A large input that a much slower method would not finish. */
  big?: (r: Random) => string;
  solve: (input: string) => string | number | bigint;
  brute?: (input: string) => string | number | bigint;
}

// ---- reading and writing inputs ----

export const words = (input: string) => input.trim().split(/\s+/);
export const nums = (input: string) => words(input).map(Number);
export const lines = (input: string) => input.trim().split("\n").map((l) => l.trim());

/** "n [more]" then the list on its own line. */
export function listInput(list: number[], ...more: number[]): string {
  return `${[list.length, ...more].join(" ")}\n${list.join(" ")}\n`;
}

/** Reads what listInput wrote, with `extra` numbers after n. */
export function readList(input: string, extra = 0): { list: number[]; extra: number[] } {
  const all = nums(input);
  const n = all[0]!;
  return { extra: all.slice(1, 1 + extra), list: all.slice(1 + extra, 1 + extra + n) };
}

export const text = (...rows: (string | number | (string | number)[])[]) =>
  rows.map((row) => (Array.isArray(row) ? row.join(" ") : String(row))).join("\n") + "\n";

/** The problem as the database stores it. */
export function toSeed(problem: Problem): SeedProblem {
  const random = randomFrom(problem.title);
  const inputs: string[] = [
    ...problem.edges,
    ...(problem.gen ? [problem.gen(random), problem.gen(random), problem.gen(random)] : []),
    ...(problem.big ? [problem.big(random)] : []),
  ];
  const seen = new Set(problem.samples.map(([input]) => input));
  const hidden: SeedTest[] = [];
  for (const input of inputs) {
    if (seen.has(input)) continue;
    seen.add(input);
    hidden.push({ input, output: `${problem.solve(input)}\n` });
  }
  return {
    title: problem.title,
    statement: `${problem.text}\n\nInput: ${problem.input}\nOutput: ${problem.output}`,
    tests: [
      ...problem.samples.map(([input, output]) => ({ input, output: `${output}\n`, sample: true })),
      ...hidden,
    ],
  };
}
