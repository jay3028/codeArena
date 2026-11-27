// Foundations, arrays and strings.
import { lines, listInput, nums, readList, text, words, type Problem, type Random } from "./kit.js";

const anyList = (r: Random) => listInput(r.list(r.int(1, 9), -9, 9));
const bigList = (r: Random) => listInput(r.list(50000, -1000, 1000));
const wordGen = (r: Random) => text(r.word(r.int(1, 10), "abc"));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export const basics: Problem[] = [
  {
    title: "FizzBuzz Line", level: "E", module: null,
    text: "For every number from 1 to n write Fizz if it is divisible by 3, Buzz if by 5, FizzBuzz if by both, and the number itself otherwise.",
    input: "one integer n (1 <= n <= 1000).", output: "the n items on one line, separated by spaces.",
    samples: [["5\n", "1 2 Fizz 4 Buzz"], ["15\n", "1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz"]],
    edges: ["1\n", "3\n", "1000\n"],
    solve: (s) => Array.from({ length: Number(s) }, (_, i) => ((i + 1) % 15 === 0 ? "FizzBuzz" : (i + 1) % 3 === 0 ? "Fizz" : (i + 1) % 5 === 0 ? "Buzz" : i + 1)).join(" "),
  },
  {
    title: "Greatest Common Divisor", level: "E", module: null,
    text: "Find the largest integer that divides both a and b.",
    input: "two integers a and b (1 <= a, b <= 10^12).", output: "their greatest common divisor.",
    samples: [["12 18\n", "6"], ["7 13\n", "1"]],
    edges: ["1 1\n", "1000000000000 1\n", "1000000000000 999999999999\n", "600000000000 400000000000\n"],
    gen: (r) => text([r.int(1, 200), r.int(1, 200)]),
    solve: (s) => { let [a, b] = nums(s) as [number, number]; while (b) [a, b] = [b, a % b]; return a; },
    brute: (s) => { const [a, b] = nums(s) as [number, number]; let g = Math.min(a, b); while (a % g || b % g) g--; return g; },
  },

  // ---- arrays ----
  {
    title: "Second Largest Value", level: "E", module: "arrays",
    text: "Find the second largest distinct value in a list. If every value is the same, there is none.",
    input: "n (1 <= n <= 10^5), then n integers between -10^9 and 10^9.", output: "the second largest distinct value, or NONE.",
    samples: [[listInput([3, 1, 4, 4, 2]), "3"], [listInput([7, 7, 7]), "NONE"]],
    edges: [listInput([5]), listInput([-1, -2]), listInput([2, 9, 9, 9])],
    gen: anyList, big: bigList,
    solve: (s) => { let a = -Infinity, b = -Infinity; for (const x of readList(s).list) { if (x > a) [a, b] = [x, a]; else if (x < a && x > b) b = x; } return b === -Infinity ? "NONE" : b; },
    brute: (s) => [...new Set(readList(s).list)].sort((a, b) => b - a)[1] ?? "NONE",
  },
  {
    title: "Rotate Right", level: "E", module: "arrays",
    text: "Rotate a list to the right by k places: each step moves the last element to the front.",
    input: "n and k (1 <= n <= 10^5, 0 <= k <= 10^9), then n integers.", output: "the rotated list on one line.",
    samples: [[listInput([1, 2, 3, 4, 5], 2), "4 5 1 2 3"], [listInput([10, 20], 3), "20 10"]],
    edges: [listInput([1], 1000000000), listInput([1, 2, 3], 0), listInput([1, 2, 3], 3)],
    gen: (r) => listInput(r.list(r.int(1, 8), 0, 9), r.int(0, 20)),
    big: (r) => listInput(r.list(50000, 0, 999), 999999999),
    solve: (s) => { const { list, extra } = readList(s, 1); const k = extra[0]! % list.length; return [...list.slice(list.length - k), ...list.slice(0, list.length - k)].join(" "); },
    brute: (s) => { const { list, extra } = readList(s, 1); for (let i = 0; i < extra[0]! % list.length; i++) list.unshift(list.pop()!); return list.join(" "); },
  },
  {
    title: "Move Zeros to the End", level: "E", module: "arrays",
    text: "Move every zero to the end of the list, keeping the other values in their order.",
    input: "n (1 <= n <= 10^5), then n integers.", output: "the new list on one line.",
    samples: [[listInput([0, 1, 0, 3, 12]), "1 3 12 0 0"], [listInput([0, 0]), "0 0"]],
    edges: [listInput([1]), listInput([0]), listInput([-1, 0, -2])],
    gen: (r) => listInput(r.list(r.int(1, 9), -2, 2)), big: (r) => listInput(r.list(50000, -1, 1)),
    solve: (s) => { const a = readList(s).list; const kept = a.filter((x) => x !== 0); return [...kept, ...Array(a.length - kept.length).fill(0)].join(" "); },
    brute: (s) => [...readList(s).list].sort((a, b) => Number(a === 0) - Number(b === 0)).join(" "),
  },
  {
    title: "Best Single Trade", level: "E", module: "arrays",
    text: "You are given a share's price on consecutive days. Buy on one day and sell on a later day. Find the largest profit, or 0 if no trade makes money.",
    input: "n (1 <= n <= 10^5), then n prices between 0 and 10^9.", output: "the largest profit.",
    samples: [[listInput([7, 1, 5, 3, 6, 4]), "5"], [listInput([7, 6, 4, 3, 1]), "0"]],
    edges: [listInput([5]), listInput([1, 2]), listInput([3, 3, 3])],
    gen: (r) => listInput(r.list(r.int(1, 9), 0, 20)), big: (r) => listInput(r.list(50000, 0, 100000)),
    solve: (s) => { let low = Infinity, best = 0; for (const p of readList(s).list) { low = Math.min(low, p); best = Math.max(best, p - low); } return best; },
    brute: (s) => { const a = readList(s).list; let best = 0; a.forEach((x, i) => a.slice(i + 1).forEach((y) => (best = Math.max(best, y - x)))); return best; },
  },
  {
    title: "Largest Subarray Sum", level: "M", module: "arrays",
    text: "Find the largest sum of a non-empty run of neighbouring elements.",
    input: "n (1 <= n <= 10^5), then n integers between -10^4 and 10^4.", output: "the largest sum.",
    samples: [[listInput([-2, 1, -3, 4, -1, 2, 1, -5, 4]), "6"], [listInput([-3, -1, -2]), "-1"]],
    edges: [listInput([5]), listInput([-5]), listInput([1, 2, 3])],
    gen: anyList, big: bigList,
    solve: (s) => { let here = -Infinity, best = -Infinity; for (const x of readList(s).list) { here = Math.max(x, here + x); best = Math.max(best, here); } return best; },
    brute: (s) => { const a = readList(s).list; let best = -Infinity; for (let i = 0; i < a.length; i++) for (let j = i, t = 0; j < a.length; j++) best = Math.max(best, (t += a[j]!)); return best; },
  },
  {
    title: "Majority Element", level: "E", module: "arrays",
    text: "A majority element appears more than n/2 times. Find it, if the list has one.",
    input: "n (1 <= n <= 10^5), then n integers.", output: "the majority element, or NONE.",
    samples: [[listInput([2, 2, 1, 1, 1, 2, 2]), "2"], [listInput([1, 2, 3]), "NONE"]],
    edges: [listInput([4]), listInput([1, 2]), listInput([3, 3, 4])],
    gen: (r) => listInput(r.list(r.int(1, 9), 1, 3)), big: (r) => listInput(r.shuffle([...Array(25001).fill(7), ...r.list(24999, 1, 6)])),
    solve: (s) => { const a = readList(s).list; let c = 0, v = 0; for (const x of a) { if (!c) v = x; c += x === v ? 1 : -1; } return a.filter((x) => x === v).length * 2 > a.length ? v : "NONE"; },
    brute: (s) => { const a = readList(s).list; return a.find((x) => a.filter((y) => y === x).length * 2 > a.length) ?? "NONE"; },
  },
  {
    title: "Product of the Others", level: "M", module: "arrays",
    text: "For each position, multiply all the other elements. Do it without division. Every product fits in a 64-bit signed integer.",
    input: "n (2 <= n <= 30), then n integers between -4 and 4.", output: "the n products on one line.",
    samples: [[listInput([1, 2, 3, 4]), "24 12 8 6"], [listInput([-1, 1, 0, -3, 3]), "0 0 9 0 0"]],
    edges: [listInput([0, 0]), listInput([5 - 1, -4]), listInput(Array(30).fill(4))],
    gen: (r) => listInput(r.list(r.int(2, 8), -4, 4)),
    solve: (s) => { const a = readList(s).list.map(BigInt); return a.map((_, i) => String(a.reduce((p, x, j) => (i === j ? p : p * x), 1n))).join(" "); },
  },
  {
    title: "Next Permutation", level: "M", module: "arrays",
    text: "Rearrange the list into the next arrangement in dictionary order. If it is already the last one, give the first (sorted ascending).",
    input: "n (1 <= n <= 10^5), then n integers between 0 and 100.", output: "the next arrangement on one line.",
    samples: [[listInput([1, 2, 3]), "1 3 2"], [listInput([3, 2, 1]), "1 2 3"]],
    edges: [listInput([1]), listInput([1, 1, 5]), listInput([2, 2, 2])],
    gen: (r) => listInput(r.list(r.int(1, 6), 0, 3)), big: (r) => listInput(r.list(50000, 0, 100)),
    solve: (s) => {
      const a = readList(s).list;
      let i = a.length - 2;
      while (i >= 0 && a[i]! >= a[i + 1]!) i--;
      if (i >= 0) { let j = a.length - 1; while (a[j]! <= a[i]!) j--; [a[i], a[j]] = [a[j]!, a[i]!]; }
      return [...a.slice(0, i + 1), ...a.slice(i + 1).reverse()].join(" ");
    },
    brute: (s) => {
      const a = readList(s).list;
      const all = new Set<string>();
      const build = (left: number[], out: number[]) => { if (!left.length) all.add(out.map((x) => String(x).padStart(3, "0")).join()); left.forEach((x, i) => build(left.filter((_, j) => j !== i), [...out, x])); };
      build(a, []);
      const sorted = [...all].sort();
      const here = a.map((x) => String(x).padStart(3, "0")).join();
      return sorted[(sorted.indexOf(here) + 1) % sorted.length]!.split(",").map(Number).join(" ");
    },
  },
  {
    title: "Spiral Order", level: "M", module: "arrays",
    text: "Read a grid in spiral order: along the top row, down the right side, back along the bottom, up the left side, and so inwards.",
    input: "r and c (1 <= r, c <= 100), then r lines of c integers.", output: "all values on one line.",
    samples: [[text([3, 3], [1, 2, 3], [4, 5, 6], [7, 8, 9]), "1 2 3 6 9 8 7 4 5"], [text([2, 3], [1, 2, 3], [4, 5, 6]), "1 2 3 6 5 4"]],
    edges: [text([1, 1], [5]), text([1, 4], [1, 2, 3, 4]), text([4, 1], [1], [2], [3], [4])],
    gen: (r) => { const h = r.int(1, 5), w = r.int(1, 5); return text([h, w], ...Array.from({ length: h }, () => r.list(w, 0, 9))); },
    solve: (s) => {
      const [h, w, ...v] = nums(s) as number[];
      let grid = Array.from({ length: h! }, (_, i) => v.slice(i * w!, (i + 1) * w!));
      const out: number[] = [];
      // Take the top row, then turn the rest a quarter anticlockwise.
      while (grid.length) { out.push(...grid.shift()!); if (!grid.length) break; grid = grid[0]!.map((_, c) => grid.map((row) => row[row.length - 1 - c]!)); }
      return out.join(" ");
    },
  },

  // ---- strings ----
  {
    title: "Is It a Palindrome", level: "E", module: "strings",
    text: "A palindrome reads the same backwards. Ignore the difference between capital and small letters.",
    input: "one string of English letters, without spaces (1 <= length <= 10^5).", output: "YES or NO.",
    samples: [["Level\n", "YES"], ["code\n", "NO"]],
    edges: ["a\n", "ab\n", "AbBa\n", "abcdba\n"],
    gen: (r) => text(r.word(r.int(1, 6), "aAb")), big: () => text("ab".repeat(25000) + "ba".repeat(25000)),
    solve: (s) => { const t = s.trim().toLowerCase(); return t === [...t].reverse().join("") ? "YES" : "NO"; },
    brute: (s) => { const t = s.trim().toLowerCase(); for (let i = 0, j = t.length - 1; i < j; i++, j--) if (t[i] !== t[j]) return "NO"; return "YES"; },
  },
  {
    title: "Anagram Check", level: "E", module: "strings",
    text: "Two words are anagrams if one can be made by rearranging the letters of the other.",
    input: "two lines, each a word of small letters (1 <= length <= 10^5).", output: "YES or NO.",
    samples: [["listen\nsilent\n", "YES"], ["rat\ncar\n", "NO"]],
    edges: ["a\na\n", "a\nb\n", "aab\nab\n", "abab\nbbaa\n"],
    gen: (r) => text(r.word(4, "ab"), r.word(4, "ab")), big: (r) => { const w = r.word(50000, "abcdefg"); return text(w, r.shuffle([...w]).join("")); },
    solve: (s) => { const [a, b] = lines(s) as [string, string]; return [...a].sort().join("") === [...b].sort().join("") ? "YES" : "NO"; },
    brute: (s) => { const [a, b] = lines(s) as [string, string]; return a.length === b.length && [..."abcdefghijklmnopqrstuvwxyz"].every((c) => a.split(c).length === b.split(c).length) ? "YES" : "NO"; },
  },
  {
    title: "Longest Common Prefix", level: "E", module: "strings",
    text: "Find the longest beginning shared by all the words.",
    input: "n (1 <= n <= 1000), then n words of small letters, one per line.", output: "the common prefix, or NONE if it is empty.",
    samples: [["3\nflower\nflow\nflight\n", "fl"], ["2\ndog\ncar\n", "NONE"]],
    edges: ["1\nalone\n", "2\nab\nab\n", "3\na\nab\nabc\n"],
    gen: (r) => { const n = r.int(1, 4); return text(n, ...Array.from({ length: n }, () => "a" + r.word(r.int(0, 3), "ab"))); },
    solve: (s) => { const [first, ...rest] = words(s).slice(1) as [string, ...string[]]; let n = first.length; for (const w of rest) while (!w.startsWith(first.slice(0, n))) n--; return first.slice(0, n) || "NONE"; },
    brute: (s) => { const w = words(s).slice(1).sort(); const a = w[0]!, b = w.at(-1)!; let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i) || "NONE"; },
  },
  {
    title: "Longest Palindromic Substring Length", level: "M", module: "strings",
    text: "Find the length of the longest substring that is a palindrome.",
    input: "one string of small letters (1 <= length <= 2000).", output: "the length.",
    samples: [["babad\n", "3"], ["cbbd\n", "2"]],
    edges: ["a\n", "ab\n", "aaaa\n", "abacaba\n"],
    gen: wordGen, big: (r) => text(r.word(2000, "ab")),
    solve: (s) => {
      const t = s.trim();
      let best = 1;
      for (let centre = 0; centre < t.length; centre++)
        for (const right of [centre, centre + 1]) {
          let i = centre, j = right;
          while (i >= 0 && j < t.length && t[i] === t[j]) { i--; j++; }
          best = Math.max(best, j - i - 1);
        }
      return best;
    },
    brute: (s) => { const t = s.trim(); for (let n = t.length; n > 0; n--) for (let i = 0; i + n <= t.length; i++) { const p = t.slice(i, i + n); if (p === [...p].reverse().join("")) return n; } return 0; },
  },
];
