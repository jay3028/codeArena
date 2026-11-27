// Searching, sorting, stacks and queues, linked lists.
import { listInput, nums, readList, text, words, type Problem, type Random } from "./kit.js";

const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
const sortedDistinct = (r: Random, n: number, high: number) => sorted(r.shuffle(Array.from({ length: high }, (_, i) => i)).slice(0, n));
const small = (r: Random) => listInput(r.list(r.int(1, 9), 0, 9));
const join = (a: number[]) => (a.length ? a.join(" ") : "EMPTY");
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** The smallest x in [low, high] for which `ok` holds, given it stays true. */
function firstTrue(low: number, high: number, ok: (x: number) => boolean): number {
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (ok(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

export const ordered: Problem[] = [
  // ---- binary search ----
  {
    title: "Binary Search Position", level: "E", module: "searching",
    text: "Find the target in a sorted list of distinct values. Positions start at 1.",
    input: "n and target (1 <= n <= 10^5), then n increasing integers.", output: "the position, or -1.",
    samples: [[listInput([-1, 0, 3, 5, 9, 12], 9), "5"], [listInput([-1, 0, 3], 2), "-1"]],
    edges: [listInput([5], 5), listInput([5], 4), listInput([1, 2, 3], 1), listInput([1, 2, 3], 3)],
    gen: (r) => listInput(sortedDistinct(r, r.int(1, 8), 20), r.int(0, 20)),
    big: () => listInput(Array.from({ length: 50000 }, (_, i) => i * 2), 99998),
    solve: (s) => { const { list, extra } = readList(s, 1); const i = firstTrue(0, list.length, (m) => list[m]! >= extra[0]!); return list[i] === extra[0] ? i + 1 : -1; },
    brute: (s) => { const { list, extra } = readList(s, 1); const i = list.indexOf(extra[0]!); return i < 0 ? -1 : i + 1; },
  },
  {
    title: "First and Last Position", level: "M", module: "searching",
    text: "The list is sorted and may repeat values. Find the first and last positions (starting at 1) of the target.",
    input: "n and target (1 <= n <= 10^5), then n integers in non-decreasing order.", output: "the two positions, or -1 -1.",
    samples: [[listInput([5, 7, 7, 8, 8, 10], 8), "4 5"], [listInput([5, 7, 7], 6), "-1 -1"]],
    edges: [listInput([2], 2), listInput([2, 2, 2], 2), listInput([1, 3], 3)],
    gen: (r) => listInput(sorted(r.list(r.int(1, 9), 0, 4)), r.int(0, 4)), big: () => listInput(Array(50000).fill(3), 3),
    solve: (s) => { const { list, extra } = readList(s, 1); const t = extra[0]!; const a = firstTrue(0, list.length, (m) => list[m]! >= t); if (list[a] !== t) return "-1 -1"; return `${a + 1} ${firstTrue(0, list.length, (m) => list[m]! > t)}`; },
    brute: (s) => { const { list, extra } = readList(s, 1); const i = list.indexOf(extra[0]!); return i < 0 ? "-1 -1" : `${i + 1} ${list.lastIndexOf(extra[0]!) + 1}`; },
  },
  {
    title: "Integer Square Root", level: "E", module: "searching",
    text: "Find the largest integer whose square is at most n, without using a square root function.",
    input: "one integer n (0 <= n <= 10^15).", output: "the integer square root.",
    samples: [["8\n", "2"], ["16\n", "4"]],
    edges: ["0\n", "1\n", "999999999999999\n", "999999961946176\n"],
    gen: (r) => text(r.int(0, 100000)),
    solve: (s) => { const n = BigInt(s.trim()); let lo = 0n, hi = 40000000n; while (lo < hi) { const m = (lo + hi + 1n) / 2n; if (m * m <= n) lo = m; else hi = m - 1n; } return lo; },
    brute: (s) => { const n = Number(s); let x = Math.floor(Math.sqrt(n)); while (x * x > n) x--; while ((x + 1) * (x + 1) <= n) x++; return x; },
  },
  {
    title: "Search a Rotated List", level: "M", module: "searching",
    text: "A sorted list of distinct values was rotated by an unknown amount. Find the target. Aim for O(log n).",
    input: "n and target (1 <= n <= 10^5), then the n integers.", output: "the position (starting at 1), or -1.",
    samples: [[listInput([4, 5, 6, 7, 0, 1, 2], 0), "5"], [listInput([4, 5, 6, 7, 0, 1, 2], 3), "-1"]],
    edges: [listInput([1], 0), listInput([3, 1], 1), listInput([1, 2, 3], 2)],
    gen: (r) => { const a = sortedDistinct(r, r.int(1, 8), 20); const k = r.int(0, a.length - 1); return listInput([...a.slice(k), ...a.slice(0, k)], r.int(0, 20)); },
    big: () => listInput([...Array.from({ length: 20000 }, (_, i) => 30000 + i), ...Array.from({ length: 30000 }, (_, i) => i)], 29999),
    solve: (s) => { const { list, extra } = readList(s, 1); const i = list.indexOf(extra[0]!); return i < 0 ? -1 : i + 1; },
  },
  {
    title: "Eating Speed", level: "M", module: "searching",
    text: "There are piles of bananas and h hours. Each hour you eat up to k bananas from one pile. Find the smallest k that finishes every pile in time.",
    input: "n and h (1 <= n <= 10^4, n <= h <= 10^9), then n pile sizes up to 10^9.", output: "the smallest k.",
    samples: [[listInput([3, 6, 7, 11], 8), "4"], [listInput([30, 11, 23, 4, 20], 5), "30"]],
    edges: [listInput([1], 1), listInput([1000000000], 2), listInput([5, 5], 1000000000)],
    gen: (r) => { const a = r.list(r.int(1, 6), 1, 30); return listInput(a, r.int(a.length, 40)); },
    big: (r) => listInput(r.list(10000, 1, 1000000000), 20000),
    solve: (s) => { const { list, extra } = readList(s, 1); return firstTrue(1, 1000000000, (k) => sum(list.map((p) => Math.ceil(p / k))) <= extra[0]!); },
    brute: (s) => { const { list, extra } = readList(s, 1); let k = 1; while (sum(list.map((p) => Math.ceil(p / k))) > extra[0]!) k++; return k; },
  },
  {
    title: "Split to Minimise the Largest", level: "H", module: "searching",
    text: "Cut the list into at most k runs of neighbours so that the largest run sum is as small as possible.",
    input: "n and k (1 <= k <= n <= 10^4), then n integers between 0 and 10^6.", output: "that smallest largest sum.",
    samples: [[listInput([7, 2, 5, 10, 8], 2), "18"], [listInput([1, 2, 3, 4, 5], 3), "6"]],
    edges: [listInput([5], 1), listInput([1, 1, 1, 1], 4), listInput([0, 0], 1)],
    gen: (r) => { const a = r.list(r.int(1, 7), 0, 9); return listInput(a, r.int(1, a.length)); },
    big: (r) => listInput(r.list(10000, 0, 1000000), 100),
    solve: (s) => { const { list, extra } = readList(s, 1); return firstTrue(Math.max(...list), sum(list), (cap) => { let parts = 1, t = 0; for (const x of list) { if (t + x > cap) { parts++; t = 0; } t += x; } return parts <= extra[0]!; }); },
    brute: (s) => { const { list, extra } = readList(s, 1); const best = (from: number, parts: number): number => { if (parts === 1) return sum(list.slice(from)); let out = sum(list.slice(from)); for (let i = from + 1; i < list.length; i++) out = Math.min(out, Math.max(sum(list.slice(from, i)), best(i, parts - 1))); return out; }; return best(0, extra[0]!); },
  },

  // ---- sorting ----
  {
    title: "Sort the Numbers", level: "E", module: "sorting",
    text: "Sort the values in non-decreasing order. Try writing merge sort or quick sort yourself.",
    input: "n (1 <= n <= 10^5), then n integers between -10^9 and 10^9.", output: "the sorted values on one line.",
    samples: [[listInput([5, 2, 3, 1]), "1 2 3 5"], [listInput([5, 1, 1, 2, 0, 0]), "0 0 1 1 2 5"]],
    edges: [listInput([1]), listInput([2, 1]), listInput([-1, -3, -2])],
    gen: small, big: (r) => listInput(r.list(50000, -1000000, 1000000)),
    solve: (s) => sorted(readList(s).list).join(" "),
  },
  {
    title: "Merge Overlapping Intervals", level: "M", module: "sorting",
    text: "Merge all intervals that overlap or touch.",
    input: "n (1 <= n <= 10^4), then n lines each with a start and an end (start <= end).", output: "the merged intervals in order, one per line.",
    samples: [["4\n1 3\n2 6\n8 10\n15 18\n", "1 6\n8 10\n15 18"], ["2\n1 4\n4 5\n", "1 5"]],
    edges: ["1\n5 5\n", "2\n1 10\n2 3\n", "3\n5 6\n1 2\n3 4\n"],
    gen: (r) => { const n = r.int(1, 6); return text(n, ...Array.from({ length: n }, () => { const a = r.int(0, 20); return [a, a + r.int(0, 5)]; })); },
    big: (r) => text(10000, ...Array.from({ length: 10000 }, () => { const a = r.int(0, 10000000); return [a, a + r.int(0, 500)]; })),
    solve: (s) => { const v = nums(s).slice(1); const iv = Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i]!, v[2 * i + 1]!]).sort((a, b) => a[0]! - b[0]!); const out: number[][] = []; for (const [a, b] of iv as [number, number][]) { const last = out.at(-1); if (last && a <= last[1]!) last[1] = Math.max(last[1]!, b); else out.push([a, b]); } return out.map((p) => p.join(" ")).join("\n"); },
    brute: (s) => {
      const v = nums(s).slice(1);
      let iv = Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i]!, v[2 * i + 1]!] as [number, number]);
      // Join any two that meet, until none do.
      for (;;) {
        let pair: [number, number] | undefined;
        iv.some((a, i) => iv.some((b, j) => i < j && a[0] <= b[1] && b[0] <= a[1] && Boolean((pair = [i, j]))));
        if (!pair) break;
        const [i, j] = pair;
        const joined: [number, number] = [Math.min(iv[i]![0], iv[j]![0]), Math.max(iv[i]![1], iv[j]![1])];
        iv = [...iv.filter((_, k) => k !== i && k !== j), joined];
      }
      return iv.sort((a, b) => a[0] - b[0]).map((p) => p.join(" ")).join("\n");
    },
  },
  {
    title: "Count Inversions", level: "H", module: "sorting",
    text: "Count the pairs i < j with a[i] > a[j]. Merge sort can count them in O(n log n).",
    input: "n (1 <= n <= 10^5), then n integers.", output: "the number of inversions (it may need 64 bits).",
    samples: [[listInput([2, 4, 1, 3, 5]), "3"], [listInput([5, 4, 3, 2, 1]), "10"]],
    edges: [listInput([1]), listInput([1, 2, 3]), listInput([2, 2, 2])],
    gen: small, big: () => listInput(Array.from({ length: 50000 }, (_, i) => 50000 - i)),
    solve: (s) => {
      let count = 0;
      const merge = (a: number[]): number[] => {
        if (a.length < 2) return a;
        const l = merge(a.slice(0, a.length >> 1)), r = merge(a.slice(a.length >> 1));
        const out: number[] = [];
        let i = 0, j = 0;
        while (i < l.length || j < r.length) {
          if (j >= r.length || (i < l.length && l[i]! <= r[j]!)) out.push(l[i++]!);
          else { count += l.length - i; out.push(r[j++]!); }
        }
        return out;
      };
      merge(readList(s).list);
      return count;
    },
    brute: (s) => { const a = readList(s).list; let n = 0; a.forEach((x, i) => a.slice(i + 1).forEach((y) => (n += x > y ? 1 : 0))); return n; },
  },

  // ---- stacks and queues ----
  {
    title: "Next Greater Element", level: "M", module: "stacks-queues",
    text: "For each element, find the first larger element to its right.",
    input: "n (1 <= n <= 10^5), then n non-negative integers.", output: "n values on one line; -1 where there is none.",
    samples: [[listInput([4, 5, 2, 25]), "5 25 25 -1"], [listInput([13, 7, 6, 12]), "-1 12 12 -1"]],
    edges: [listInput([1]), listInput([3, 2, 1]), listInput([2, 2, 3])],
    gen: small, big: () => listInput(Array.from({ length: 50000 }, (_, i) => 50000 - i)),
    solve: (s) => { const a = readList(s).list; const out = Array<number>(a.length).fill(-1); const st: number[] = []; a.forEach((x, i) => { while (st.length && a[st.at(-1)!]! < x) out[st.pop()!] = x; st.push(i); }); return out.join(" "); },
    brute: (s) => { const a = readList(s).list; return a.map((x, i) => a.slice(i + 1).find((y) => y > x) ?? -1).join(" "); },
  },
  {
    title: "Days Until Warmer", level: "M", module: "stacks-queues",
    text: "For each day, how many days must you wait for a warmer temperature? Write 0 if it never comes.",
    input: "n (1 <= n <= 10^5), then n temperatures.", output: "n numbers on one line.",
    samples: [[listInput([73, 74, 75, 71, 69, 72, 76, 73]), "1 1 4 2 1 1 0 0"], [listInput([30, 40, 50]), "1 1 0"]],
    edges: [listInput([50]), listInput([50, 50]), listInput([60, 50, 70])],
    gen: small, big: () => listInput([...Array(49999).fill(10), 11]),
    solve: (s) => { const a = readList(s).list; const out = Array<number>(a.length).fill(0); const st: number[] = []; a.forEach((x, i) => { while (st.length && a[st.at(-1)!]! < x) { const j = st.pop()!; out[j] = i - j; } st.push(i); }); return out.join(" "); },
    brute: (s) => { const a = readList(s).list; return a.map((x, i) => { const j = a.findIndex((y, j) => j > i && y > x); return j < 0 ? 0 : j - i; }).join(" "); },
  },
  {
    title: "Evaluate Reverse Polish", level: "M", module: "stacks-queues",
    text: "Evaluate an expression in reverse Polish notation. Operators are + - *. All intermediate results fit in 64 bits.",
    input: "one line of integers and operators separated by spaces (at most 10^4 tokens).", output: "the value.",
    samples: [["2 1 + 3 *\n", "9"], ["4 13 5 - -\n", "-4"]],
    edges: ["42\n", "-3 -4 *\n", "1 2 -\n"],
    gen: (r) => { let out = [String(r.int(-9, 9))]; for (let i = 0; i < r.int(1, 5); i++) out = [...out, String(r.int(-9, 9)), "+-*"[r.int(0, 2)]!]; return out.join(" ") + "\n"; },
    big: () => "1" + " 1 +".repeat(4999) + "\n",
    solve: (s) => { const st: bigint[] = []; for (const t of words(s)) { if (t === "+" || t === "-" || t === "*") { const b = st.pop()!, a = st.pop()!; st.push(t === "+" ? a + b : t === "-" ? a - b : a * b); } else st.push(BigInt(t)); } return st[0]!; },
  },
  {
    title: "Remove Adjacent Pairs", level: "E", module: "stacks-queues",
    text: "Repeatedly delete two neighbouring equal letters until none remain.",
    input: "one string of small letters (1 <= length <= 10^5).", output: "what is left, or EMPTY.",
    samples: [["abbaca\n", "ca"], ["aa\n", "EMPTY"]],
    edges: ["a\n", "abccba\n", "aaa\n"],
    gen: (r) => text(r.word(r.int(1, 10), "ab")), big: () => text("ab".repeat(25000) + "ba".repeat(25000)),
    solve: (s) => { const st: string[] = []; for (const c of s.trim()) if (st.at(-1) === c) st.pop(); else st.push(c); return st.join("") || "EMPTY"; },
    brute: (s) => { let t = s.trim(), before = ""; while (t !== before) { before = t; t = t.replace(/(.)\1/, ""); } return t || "EMPTY"; },
  },
  {
    title: "Largest Rectangle in a Histogram", level: "H", module: "stacks-queues",
    text: "Bars of width 1 stand side by side. Find the largest rectangle that fits inside them.",
    input: "n (1 <= n <= 10^5), then n heights between 0 and 10^4.", output: "the largest area.",
    samples: [[listInput([2, 1, 5, 6, 2, 3]), "10"], [listInput([2, 4]), "4"]],
    edges: [listInput([0]), listInput([5]), listInput([3, 3, 3])],
    gen: small, big: () => listInput(Array.from({ length: 50000 }, (_, i) => i % 10000)),
    solve: (s) => { const h = [...readList(s).list, 0]; const st: number[] = []; let best = 0; h.forEach((x, i) => { while (st.length && h[st.at(-1)!]! >= x) { const height = h[st.pop()!]!; best = Math.max(best, height * (st.length ? i - st.at(-1)! - 1 : i)); } st.push(i); }); return best; },
    brute: (s) => { const h = readList(s).list; let best = 0; for (let i = 0; i < h.length; i++) for (let j = i, low = Infinity; j < h.length; j++) { low = Math.min(low, h[j]!); best = Math.max(best, low * (j - i + 1)); } return best; },
  },
  {
    title: "Minimum Stack", level: "M", module: "stacks-queues",
    text: "Support a stack with commands 'push x', 'pop' and 'min', where min prints the smallest value on the stack. pop and min are never used on an empty stack. Each should take O(1).",
    input: "q (1 <= q <= 10^4), then q commands.", output: "one line for every min. There is at least one min.",
    samples: [["6\npush -2\npush 0\npush -3\nmin\npop\nmin\n", "-3\n-2"], ["2\npush 4\nmin\n", "4"]],
    edges: ["4\npush 1\npush 1\npop\nmin\n"],
    gen: (r) => { const ops = [`push ${r.int(-9, 9)}`]; let size = 1; for (let i = 0; i < r.int(1, 10); i++) { const pick = r.int(0, 2); if (pick === 1 && size > 1) { ops.push("pop"); size--; } else if (pick === 2) ops.push("min"); else { ops.push(`push ${r.int(-9, 9)}`); size++; } } ops.push("min"); return text(ops.length, ...ops); },
    solve: (s) => { const st: number[] = [], low: number[] = [], out: number[] = []; const t = words(s).slice(1); for (let i = 0; i < t.length; i++) { if (t[i] === "push") { const x = Number(t[++i]); st.push(x); low.push(Math.min(x, low.at(-1) ?? x)); } else if (t[i] === "pop") { st.pop(); low.pop(); } else out.push(low.at(-1)!); } return out.join("\n"); },
    brute: (s) => {
      const st: number[] = [], out: number[] = [];
      const t = words(s).slice(1);
      for (let i = 0; i < t.length; i++) {
        if (t[i] === "push") st.push(Number(t[++i]));
        else if (t[i] === "pop") st.pop();
        else out.push(Math.min(...st));
      }
      return out.join("\n");
    },
  },

  // ---- linked lists (given as their values in order) ----
  {
    title: "Merge Two Sorted Lists", level: "E", module: "linked-lists",
    text: "Merge two sorted linked lists into one sorted list.",
    input: "n and m (1 <= n, m <= 10^5), then the first list, then the second, each sorted.", output: "the merged values on one line.",
    samples: [["3 3\n1 2 4\n1 3 4\n", "1 1 2 3 4 4"], ["1 1\n2\n1\n", "1 2"]],
    edges: ["1 3\n5\n1 2 3\n", "2 2\n-1 -1\n-1 -1\n"],
    gen: (r) => { const a = sorted(r.list(r.int(1, 5), 0, 9)), b = sorted(r.list(r.int(1, 5), 0, 9)); return text([a.length, b.length], a, b); },
    big: (r) => text([30000, 30000], sorted(r.list(30000, 0, 9999)), sorted(r.list(30000, 0, 9999))),
    solve: (s) => sorted(nums(s).slice(2)).join(" "),
  },
  {
    title: "Reverse in Groups of K", level: "H", module: "linked-lists",
    text: "Reverse the nodes of a linked list k at a time. A final group shorter than k stays as it is.",
    input: "n and k (1 <= k <= n <= 10^5), then the n values.", output: "the new list on one line.",
    samples: [[listInput([1, 2, 3, 4, 5], 2), "2 1 4 3 5"], [listInput([1, 2, 3, 4, 5], 3), "3 2 1 4 5"]],
    edges: [listInput([1], 1), listInput([1, 2, 3], 3), listInput([1, 2, 3], 1)],
    gen: (r) => { const a = r.list(r.int(1, 9), 0, 9); return listInput(a, r.int(1, a.length)); },
    big: (r) => listInput(r.list(50000, 0, 999), 7),
    solve: (s) => { const { list, extra } = readList(s, 1); const k = extra[0]!; const out: number[] = []; for (let i = 0; i < list.length; i += k) { const g = list.slice(i, i + k); out.push(...(g.length === k ? g.reverse() : g)); } return out.join(" "); },
  },
];
