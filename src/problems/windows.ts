// Hashing, two pointers, sliding window and prefix sums.
import { lines, listInput, nums, readList, text, words, type Problem, type Random } from "./kit.js";

const small = (r: Random) => listInput(r.list(r.int(1, 9), -5, 5));
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Every non-empty run of neighbours. */
const runs = <T>(a: T[]) => a.flatMap((_, i) => a.slice(i).map((__, j) => a.slice(i, i + j + 1)));
const substrings = (s: string) => runs([...s]).map((c) => c.join(""));

export const windows: Problem[] = [
  // ---- hashing ----
  {
    title: "Two Sum Positions", level: "E", module: "hashing",
    text: "Find two different positions whose values add up to the target. Positions start at 1. Among all pairs, choose the one whose second position is smallest; if several share it, take the smallest first position.",
    input: "n and target (2 <= n <= 10^5), then n integers between -10^9 and 10^9.", output: "the two positions, smaller first, or NONE.",
    samples: [[listInput([2, 7, 11, 15], 9), "1 2"], [listInput([1, 2, 3], 100), "NONE"]],
    edges: [listInput([3, 3], 6), listInput([1, 5, 5, 1], 6), listInput([-4, 4], 0)],
    gen: (r) => listInput(r.list(r.int(2, 9), -4, 4), r.int(-5, 5)),
    big: () => listInput(Array.from({ length: 50000 }, (_, i) => i), 99997),
    solve: (s) => { const { list, extra } = readList(s, 1); const first = new Map<number, number>(); for (const [j, x] of list.entries()) { const i = first.get(extra[0]! - x); if (i !== undefined) return `${i + 1} ${j + 1}`; if (!first.has(x)) first.set(x, j); } return "NONE"; },
    brute: (s) => { const { list, extra } = readList(s, 1); for (let j = 1; j < list.length; j++) for (let i = 0; i < j; i++) if (list[i]! + list[j]! === extra[0]) return `${i + 1} ${j + 1}`; return "NONE"; },
  },
  {
    title: "Group the Anagrams", level: "M", module: "hashing",
    text: "Count how many groups the words form when words that are anagrams of each other are put together, and the size of the largest group.",
    input: "n (1 <= n <= 10^4), then n words of small letters.", output: "the number of groups and the largest group's size.",
    samples: [["6\neat\ntea\ntan\nate\nnat\nbat\n", "3 3"], ["2\nab\ncd\n", "2 1"]],
    edges: ["1\na\n", "3\naaa\naaa\naaa\n", "3\na\naa\naaa\n"],
    gen: (r) => { const n = r.int(1, 7); return text(n, ...Array.from({ length: n }, () => r.word(r.int(1, 3), "ab"))); },
    solve: (s) => { const g = new Map<string, number>(); for (const w of words(s).slice(1)) { const k = [...w].sort().join(""); g.set(k, (g.get(k) ?? 0) + 1); } return `${g.size} ${Math.max(...g.values())}`; },
  },
  {
    title: "Longest Consecutive Run", level: "M", module: "hashing",
    text: "Find the length of the longest set of values that form consecutive integers, in any order in the list.",
    input: "n (1 <= n <= 10^5), then n integers between -10^9 and 10^9.", output: "the length.",
    samples: [[listInput([100, 4, 200, 1, 3, 2]), "4"], [listInput([0, 3, 7, 2, 5, 8, 4, 6, 0, 1]), "9"]],
    edges: [listInput([5]), listInput([1, 1, 1]), listInput([-1, 0, 1])],
    gen: small, big: (r) => listInput(r.shuffle(Array.from({ length: 50000 }, (_, i) => i - 25000))),
    solve: (s) => { const set = new Set(readList(s).list); let best = 0; for (const x of set) if (!set.has(x - 1)) { let n = 1; while (set.has(x + n)) n++; best = Math.max(best, n); } return best; },
    brute: (s) => { const a = sorted([...new Set(readList(s).list)]); let best = 1, n = 1; for (let i = 1; i < a.length; i++) best = Math.max(best, (n = a[i] === a[i - 1]! + 1 ? n + 1 : 1)); return best; },
  },
  {
    title: "Subarrays With Sum K", level: "M", module: "hashing",
    text: "Count the non-empty runs of neighbouring elements whose sum is exactly k.",
    input: "n and k (1 <= n <= 10^5), then n integers between -1000 and 1000.", output: "the number of such runs.",
    samples: [[listInput([1, 1, 1], 2), "2"], [listInput([1, 2, 3], 3), "2"]],
    edges: [listInput([0], 0), listInput([0, 0, 0], 0), listInput([1, -1, 1, -1], 0)],
    gen: (r) => listInput(r.list(r.int(1, 9), -3, 3), r.int(-3, 3)), big: (r) => listInput(r.list(50000, -2, 2), 0),
    solve: (s) => { const { list, extra } = readList(s, 1); const seen = new Map([[0, 1]]); let t = 0, n = 0; for (const x of list) { t += x; n += seen.get(t - extra[0]!) ?? 0; seen.set(t, (seen.get(t) ?? 0) + 1); } return n; },
    brute: (s) => { const { list, extra } = readList(s, 1); return runs(list).filter((r) => sum(r) === extra[0]).length; },
  },
  {
    title: "Top K Frequent Values", level: "M", module: "hashing",
    text: "List the k values that appear most often. Order them by how often they appear, most first; between equals, smaller value first.",
    input: "n and k (1 <= k <= distinct values, n <= 10^5), then n integers.", output: "the k values on one line.",
    samples: [[listInput([1, 1, 1, 2, 2, 3], 2), "1 2"], [listInput([4, 5, 5, 4], 1), "4"]],
    edges: [listInput([9], 1), listInput([3, 2, 1], 3), listInput([-1, -1, 2], 2)],
    gen: (r) => { const a = r.list(r.int(1, 10), 0, 4); return listInput(a, r.int(1, new Set(a).size)); },
    big: (r) => listInput(r.list(50000, 0, 500), 20),
    solve: (s) => { const { list, extra } = readList(s, 1); const c = new Map<number, number>(); for (const x of list) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, extra[0]).map(([v]) => v).join(" "); },
  },

  // ---- two pointers ----
  {
    title: "Pair in a Sorted List", level: "E", module: "two-pointers",
    text: "The list is sorted. Count the pairs of positions i < j whose values add up to the target. Use two pointers.",
    input: "n and target (2 <= n <= 10^5), then n integers in non-decreasing order.", output: "the number of pairs.",
    samples: [[listInput([1, 2, 3, 4, 5], 6), "2"], [listInput([2, 2, 2], 4), "3"]],
    edges: [listInput([1, 2], 10), listInput([-3, 0, 3], 0), listInput([1, 1, 5, 5], 6)],
    gen: (r) => listInput(sorted(r.list(r.int(2, 9), -4, 4)), r.int(-5, 5)),
    big: () => listInput(Array(50000).fill(1), 2),
    solve: (s) => { const { list, extra } = readList(s, 1); const seen = new Map<number, number>(); let n = 0; for (const x of list) { n += seen.get(extra[0]! - x) ?? 0; seen.set(x, (seen.get(x) ?? 0) + 1); } return n; },
    brute: (s) => { const { list, extra } = readList(s, 1); let n = 0; list.forEach((x, i) => list.slice(i + 1).forEach((y) => (n += x + y === extra[0] ? 1 : 0))); return n; },
  },
  {
    title: "Container With Most Water", level: "M", module: "two-pointers",
    text: "Vertical walls stand one unit apart with the given heights. Choose two to hold the most water: width times the shorter height.",
    input: "n (2 <= n <= 10^5), then n heights between 0 and 10^4.", output: "the largest amount.",
    samples: [[listInput([1, 8, 6, 2, 5, 4, 8, 3, 7]), "49"], [listInput([1, 1]), "1"]],
    edges: [listInput([0, 0]), listInput([5, 0, 5]), listInput([1, 2, 3, 4])],
    gen: (r) => listInput(r.list(r.int(2, 9), 0, 9)), big: (r) => listInput(r.list(50000, 0, 10000)),
    solve: (s) => { const h = readList(s).list; let i = 0, j = h.length - 1, best = 0; while (i < j) { best = Math.max(best, (j - i) * Math.min(h[i]!, h[j]!)); if (h[i]! < h[j]!) i++; else j--; } return best; },
    brute: (s) => { const h = readList(s).list; let best = 0; h.forEach((x, i) => h.forEach((y, j) => (best = Math.max(best, (j - i) * Math.min(x, y))))); return best; },
  },
  {
    title: "Three Sum Zero", level: "M", module: "two-pointers",
    text: "Count the different triples of values (as values, not positions) taken from three different positions that add up to zero.",
    input: "n (3 <= n <= 2000), then n integers between -10^5 and 10^5.", output: "the number of different triples.",
    samples: [[listInput([-1, 0, 1, 2, -1, -4]), "2"], [listInput([0, 0, 0, 0]), "1"]],
    edges: [listInput([1, 2, 3]), listInput([-2, 1, 1]), listInput([0, 1, 1])],
    gen: (r) => listInput(r.list(r.int(3, 9), -3, 3)), big: (r) => listInput(r.list(2000, -3000, 3000)),
    solve: (s) => {
      const a = sorted(readList(s).list);
      let n = 0;
      for (let i = 0; i < a.length - 2; i++) {
        if (i && a[i] === a[i - 1]) continue;
        let j = i + 1, k = a.length - 1;
        while (j < k) {
          const t = a[i]! + a[j]! + a[k]!;
          if (t < 0) j++;
          else if (t > 0) k--;
          else { n++; const v = a[j]; while (a[j] === v && j < k) j++; k--; }
        }
      }
      return n;
    },
    brute: (s) => { const a = readList(s).list; const found = new Set<string>(); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) for (let k = j + 1; k < a.length; k++) if (a[i]! + a[j]! + a[k]! === 0) found.add(sorted([a[i]!, a[j]!, a[k]!]).join()); return found.size; },
  },
  {
    title: "Is a Subsequence", level: "E", module: "two-pointers",
    text: "Is the first string a subsequence of the second: can it be made by deleting characters from the second without reordering?",
    input: "two lines of small letters (each 1 to 10^5 long).", output: "YES or NO.",
    samples: [["abc\nahbgdc\n", "YES"], ["axc\nahbgdc\n", "NO"]],
    edges: ["a\na\n", "aa\na\n", "ba\nab\n"],
    gen: (r) => text(r.word(r.int(1, 3), "ab"), r.word(r.int(1, 7), "ab")), big: (r) => text("a".repeat(1000), r.word(50000, "ab")),
    solve: (s) => { const [a, b] = lines(s) as [string, string]; let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length ? "YES" : "NO"; },
    brute: (s) => { const [a, b] = lines(s) as [string, string]; return new RegExp([...a].join(".*")).test(b) ? "YES" : "NO"; },
  },
  {
    title: "Trapping Rain Water", level: "H", module: "two-pointers",
    text: "Bars of width 1 have the given heights. How much rain water stays trapped between them?",
    input: "n (1 <= n <= 10^5), then n heights between 0 and 10^4.", output: "the units of water.",
    samples: [[listInput([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]), "6"], [listInput([4, 2, 0, 3, 2, 5]), "9"]],
    edges: [listInput([1]), listInput([3, 0, 3]), listInput([1, 2, 3])],
    gen: (r) => listInput(r.list(r.int(1, 9), 0, 6)), big: (r) => listInput([10000, ...r.list(49998, 0, 50), 10000]),
    solve: (s) => { const h = readList(s).list; let i = 0, j = h.length - 1, left = 0, right = 0, total = 0; while (i < j) { left = Math.max(left, h[i]!); right = Math.max(right, h[j]!); total += left < right ? left - h[i++]! : right - h[j--]!; } return total; },
    brute: (s) => { const h = readList(s).list; return sum(h.map((x, i) => Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - x)); },
  },

  // ---- sliding window ----
  {
    title: "Maximum Sum of K in a Row", level: "E", module: "sliding-window",
    text: "Find the largest sum of exactly k neighbouring elements.",
    input: "n and k (1 <= k <= n <= 10^5), then n integers between -10^4 and 10^4.", output: "the largest sum.",
    samples: [[listInput([2, 1, 5, 1, 3, 2], 3), "9"], [listInput([-1, -2, -3], 2), "-3"]],
    edges: [listInput([5], 1), listInput([1, 2, 3], 3), listInput([9, -9, 9], 1)],
    gen: (r) => { const a = r.list(r.int(1, 9), -9, 9); return listInput(a, r.int(1, a.length)); },
    big: (r) => listInput(r.list(50000, -1000, 1000), 25000),
    solve: (s) => { const { list, extra } = readList(s, 1); const k = extra[0]!; let t = sum(list.slice(0, k)), best = t; for (let i = k; i < list.length; i++) best = Math.max(best, (t += list[i]! - list[i - k]!)); return best; },
    brute: (s) => { const { list, extra } = readList(s, 1); return Math.max(...runs(list).filter((r) => r.length === extra[0]).map(sum)); },
  },
  {
    title: "Longest Substring Without Repeats", level: "M", module: "sliding-window",
    text: "Find the length of the longest substring in which no character appears twice.",
    input: "one string of small letters (1 <= length <= 10^5).", output: "the length.",
    samples: [["abcabcbb\n", "3"], ["bbbbb\n", "1"]],
    edges: ["a\n", "pwwkew\n", "abba\n"],
    gen: (r) => text(r.word(r.int(1, 10), "abcd")), big: (r) => text(r.word(50000, "abcdefghijklmnopqrstuvwxyz")),
    solve: (s) => { const last = new Map<string, number>(); let start = 0, best = 0; [...s.trim()].forEach((c, i) => { start = Math.max(start, (last.get(c) ?? -1) + 1); last.set(c, i); best = Math.max(best, i - start + 1); }); return best; },
    brute: (s) => Math.max(...substrings(s.trim()).filter((p) => new Set(p).size === p.length).map((p) => p.length)),
  },
  {
    title: "Shortest Subarray Reaching a Sum", level: "M", module: "sliding-window",
    text: "All values are positive. Find the length of the shortest run of neighbours whose sum is at least target.",
    input: "n and target (1 <= n <= 10^5, target >= 1), then n integers between 1 and 10^4.", output: "the length, or 0 if no run reaches it.",
    samples: [[listInput([2, 3, 1, 2, 4, 3], 7), "2"], [listInput([1, 1, 1], 11), "0"]],
    edges: [listInput([5], 5), listInput([1, 4, 4], 4), listInput([1, 1, 1], 3)],
    gen: (r) => listInput(r.list(r.int(1, 9), 1, 6), r.int(1, 20)), big: (r) => listInput(r.list(50000, 1, 100), 1000000),
    solve: (s) => { const { list, extra } = readList(s, 1); let i = 0, t = 0, best = 0; list.forEach((x, j) => { t += x; while (t >= extra[0]!) { if (!best || j - i + 1 < best) best = j - i + 1; t -= list[i++]!; } }); return best; },
    brute: (s) => { const { list, extra } = readList(s, 1); const ok = runs(list).filter((r) => sum(r) >= extra[0]!).map((r) => r.length); return ok.length ? Math.min(...ok) : 0; },
  },
  {
    title: "Longest Repeating After K Changes", level: "M", module: "sliding-window",
    text: "You may change at most k letters. Find the longest substring that can then be made of one repeated letter.",
    input: "a string of capital letters (1 to 10^5), then k on the next line.", output: "the length.",
    samples: [["ABAB\n2\n", "4"], ["AABABBA\n1\n", "4"]],
    edges: ["A\n0\n", "ABCD\n0\n", "ABCD\n4\n"],
    gen: (r) => text(r.word(r.int(1, 9), "AB"), r.int(0, 3)), big: (r) => text(r.word(50000, "ABC"), 100),
    solve: (s) => { const [t, kk] = words(s) as [string, string]; const k = Number(kk); const c = new Map<string, number>(); let i = 0, top = 0, best = 0; for (let j = 0; j < t.length; j++) { c.set(t[j]!, (c.get(t[j]!) ?? 0) + 1); top = Math.max(top, c.get(t[j]!)!); if (j - i + 1 - top > k) { c.set(t[i]!, c.get(t[i]!)! - 1); i++; } best = Math.max(best, j - i + 1); } return best; },
    brute: (s) => { const [t, k] = words(s) as [string, string]; return Math.max(...substrings(t).filter((p) => p.length - Math.max(...[...p].map((c) => p.split(c).length - 1)) <= Number(k)).map((p) => p.length)); },
  },
  {
    title: "Sliding Window Maximum", level: "H", module: "sliding-window",
    text: "For every window of k neighbouring elements, from left to right, report its largest value.",
    input: "n and k (1 <= k <= n <= 10^5), then n integers.", output: "the n - k + 1 maxima on one line.",
    samples: [[listInput([1, 3, -1, -3, 5, 3, 6, 7], 3), "3 3 5 5 6 7"], [listInput([4], 1), "4"]],
    edges: [listInput([5, 4, 3, 2], 2), listInput([1, 2, 3, 4], 4), listInput([2, 2, 2], 2)],
    gen: (r) => { const a = r.list(r.int(1, 9), -9, 9); return listInput(a, r.int(1, a.length)); },
    big: (r) => listInput(r.list(50000, -1000, 1000), 20000),
    solve: (s) => { const { list, extra } = readList(s, 1); const k = extra[0]!; const q: number[] = []; let head = 0; const out: number[] = []; list.forEach((x, i) => { while (q.length > head && list[q.at(-1)!]! <= x) q.pop(); q.push(i); if (q[head]! <= i - k) head++; if (i >= k - 1) out.push(list[q[head]!]!); }); return out.join(" "); },
    brute: (s) => { const { list, extra } = readList(s, 1); return Array.from({ length: list.length - extra[0]! + 1 }, (_, i) => Math.max(...list.slice(i, i + extra[0]!))).join(" "); },
  },

  // ---- prefix sums ----
  {
    title: "Range Sum Queries", level: "E", module: "prefix-sum",
    text: "Answer many questions of the form: what is the sum from position l to position r? Positions start at 1.",
    input: "n and q (1 <= n, q <= 10^5), then n integers, then q lines each with l and r.", output: "the q sums, one per line.",
    samples: [["5 2\n1 2 3 4 5\n1 3\n2 5\n", "6\n14"], ["1 1\n-7\n1 1\n", "-7"]],
    edges: ["3 3\n1 -1 1\n1 1\n2 2\n1 3\n"],
    gen: (r) => { const n = r.int(1, 7), q = r.int(1, 4); return text([n, q], r.list(n, -9, 9), ...Array.from({ length: q }, () => { const l = r.int(1, n); return [l, r.int(l, n)]; })); },
    big: (r) => text([20000, 20000], r.list(20000, -1000, 1000), ...Array.from({ length: 20000 }, () => [r.int(1, 10), r.int(19990, 20000)])),
    solve: (s) => { const [n, q, ...v] = nums(s) as number[]; const p = [0]; for (let i = 0; i < n!; i++) p.push(p[i]! + v[i]!); return Array.from({ length: q! }, (_, i) => p[v[n! + 2 * i + 1]!]! - p[v[n! + 2 * i]! - 1]!).join("\n"); },
  },
  {
    title: "Balance Point", level: "E", module: "prefix-sum",
    text: "Find the first position (starting at 1) where the sum of everything to its left equals the sum of everything to its right.",
    input: "n (1 <= n <= 10^5), then n integers between -1000 and 1000.", output: "the position, or -1.",
    samples: [[listInput([1, 7, 3, 6, 5, 6]), "4"], [listInput([1, 2, 3]), "-1"]],
    edges: [listInput([5]), listInput([2, 1, -1]), listInput([0, 0, 0])],
    gen: (r) => listInput(r.list(r.int(1, 8), -3, 3)), big: () => listInput([...Array(25000).fill(1), 9, ...Array(25000).fill(1)]),
    solve: (s) => { const a = readList(s).list; const total = sum(a); let left = 0; for (const [i, x] of a.entries()) { if (left === total - left - x) return i + 1; left += x; } return -1; },
    brute: (s) => { const a = readList(s).list; const i = a.findIndex((_, i) => sum(a.slice(0, i)) === sum(a.slice(i + 1))); return i < 0 ? -1 : i + 1; },
  },
  {
    title: "Subarrays Divisible by K", level: "M", module: "prefix-sum",
    text: "Count the non-empty runs of neighbours whose sum is divisible by k.",
    input: "n and k (1 <= n <= 10^5, 2 <= k <= 10^4), then n integers between -10^4 and 10^4.", output: "the number of runs.",
    samples: [[listInput([4, 5, 0, -2, -3, 1], 5), "7"], [listInput([5], 9), "0"]],
    edges: [listInput([-5], 5), listInput([0, 0], 3), listInput([-1, -1], 2)],
    gen: (r) => listInput(r.list(r.int(1, 9), -9, 9), r.int(2, 6)), big: (r) => listInput(r.list(50000, -1000, 1000), 7),
    solve: (s) => { const { list, extra } = readList(s, 1); const k = extra[0]!; const c = new Map([[0, 1]]); let t = 0, n = 0; for (const x of list) { t = (((t + x) % k) + k) % k; n += c.get(t) ?? 0; c.set(t, (c.get(t) ?? 0) + 1); } return n; },
    brute: (s) => { const { list, extra } = readList(s, 1); return runs(list).filter((r) => sum(r) % extra[0]! === 0).length; },
  },
  {
    title: "Rectangle Sum Queries", level: "M", module: "prefix-sum",
    text: "Answer questions about the sum of a rectangle in a grid. Rows and columns start at 1.",
    input: "r c q (r, c <= 200, q <= 10^4), then the grid, then q lines: r1 c1 r2 c2 (top left and bottom right).", output: "the q sums, one per line.",
    samples: [["2 2 2\n1 2\n3 4\n1 1 2 2\n2 1 2 2\n", "10\n7"], ["1 3 1\n5 -5 5\n1 2 1 3\n", "0"]],
    edges: ["1 1 1\n9\n1 1 1 1\n"],
    gen: (r) => { const h = r.int(1, 4), w = r.int(1, 4), q = r.int(1, 3); return text([h, w, q], ...Array.from({ length: h }, () => r.list(w, -9, 9)), ...Array.from({ length: q }, () => { const a = r.int(1, h), b = r.int(1, w); return [a, b, r.int(a, h), r.int(b, w)]; })); },
    big: (r) => text([200, 200, 5000], ...Array.from({ length: 200 }, () => r.list(200, 0, 9)), ...Array.from({ length: 5000 }, () => [r.int(1, 5), r.int(1, 5), r.int(190, 200), r.int(190, 200)])),
    solve: (s) => {
      const [h, w, q, ...v] = nums(s) as number[];
      const p = Array.from({ length: h! + 1 }, () => Array<number>(w! + 1).fill(0));
      for (let i = 1; i <= h!; i++) for (let j = 1; j <= w!; j++) p[i]![j] = v[(i - 1) * w! + j - 1]! + p[i - 1]![j]! + p[i]![j - 1]! - p[i - 1]![j - 1]!;
      return Array.from({ length: q! }, (_, n) => { const [a, b, c, d] = v.slice(h! * w! + 4 * n, h! * w! + 4 * n + 4) as [number, number, number, number]; return p[c]![d]! - p[a - 1]![d]! - p[c]![b - 1]! + p[a - 1]![b - 1]!; }).join("\n");
    },
    brute: (s) => {
      const [h, w, q, ...v] = nums(s) as number[];
      return Array.from({ length: q! }, (_, n) => {
        const [a, b, c, d] = v.slice(h! * w! + 4 * n, h! * w! + 4 * n + 4) as [number, number, number, number];
        let total = 0;
        for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) total += v[(i - 1) * w! + j - 1]!;
        return total;
      }).join("\n");
    },
  },
];
