// Recursion and backtracking, trees, search trees, heaps.
import { listInput, nums, readList, text, words, type Problem, type Random } from "./kit.js";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** A tree written level by level, with "null" for a missing child. */
interface Node {
  value: number;
  left: Node | null;
  right: Node | null;
}
function readTree(input: string): Node | null {
  const items = words(input).slice(1);
  const make = (s: string | undefined): Node | null =>
    s === undefined || s === "null" ? null : { value: Number(s), left: null, right: null };
  const root = make(items[0]);
  const queue = root ? [root] : [];
  for (let head = 0, i = 1; head < queue.length; head++) {
    for (const side of ["left", "right"] as const) {
      const child = make(items[i++]);
      queue[head]![side] = child;
      if (child) queue.push(child);
    }
  }
  return root;
}
const treeInput = (items: (number | string)[]) => text(items.length, items);
function randomTree(r: Random): string {
  const items: (number | string)[] = [r.int(0, 9)];
  let open = 2;
  while (open > 0 && items.length < 14) {
    const present = r.int(0, 2) > 0;
    items.push(present ? r.int(0, 9) : "null");
    open += present ? 1 : -1;
  }
  return treeInput(items);
}
const fullTree = (n: number) => treeInput(Array.from({ length: n }, (_, i) => i % 100));
const height = (n: Node | null): number => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0);
const TREE_INPUT = "the number of entries m, then m entries level by level, with null for a missing child (at most 10^4 nodes; the root exists).";

function levels(root: Node | null): number[][] {
  const out: number[][] = [];
  const walk = (n: Node | null, depth: number) => {
    if (!n) return;
    (out[depth] ??= []).push(n.value);
    walk(n.left, depth + 1);
    walk(n.right, depth + 1);
  };
  walk(root, 0);
  return out;
}

export const trees: Problem[] = [
  // ---- recursion and backtracking ----
  {
    title: "Tower of Hanoi", level: "M", module: "recursion",
    text: "Move n discs from peg A to peg C using peg B, never placing a larger disc on a smaller one, in the fewest moves.",
    input: "one integer n (1 <= n <= 12).", output: "each move as two letters, such as AC, one per line.",
    samples: [["1\n", "AC"], ["2\n", "AB\nAC\nBC"]],
    edges: ["3\n", "4\n", "12\n"],
    solve: (s) => { const out: string[] = []; const move = (n: number, from: string, via: string, to: string) => { if (!n) return; move(n - 1, from, to, via); out.push(from + to); move(n - 1, via, from, to); }; move(Number(s), "A", "B", "C"); return out.join("\n"); },
  },
  {
    title: "List All Subsets", level: "M", module: "backtracking",
    text: "Given distinct small letters, list every non-empty subset. Letters inside a subset are in alphabetical order, and the subsets are listed in dictionary order.",
    input: "one string of distinct small letters (1 <= length <= 10).", output: "one subset per line.",
    samples: [["ab\n", "a\nab\nb"], ["cab\n", "a\nab\nabc\nac\nb\nbc\nc"]],
    edges: ["z\n", "dcba\n", "abcdefghij\n"],
    solve: (s) => { const a = [...s.trim()].sort(); const out: string[] = []; const go = (from: number, taken: string) => { for (let i = from; i < a.length; i++) { out.push(taken + a[i]); go(i + 1, taken + a[i]); } }; go(0, ""); return out.join("\n"); },
    brute: (s) => { const a = [...s.trim()].sort(); return Array.from({ length: 2 ** a.length - 1 }, (_, m) => a.filter((_, i) => (m + 1) & (1 << i)).join("")).sort().join("\n"); },
    gen: (r) => r.shuffle([..."abcdefg"]).slice(0, r.int(1, 6)).join("") + "\n",
  },
  {
    title: "Generate Parentheses", level: "M", module: "backtracking",
    text: "List every correctly nested string of n pairs of round brackets, in dictionary order ( '(' comes before ')' ).",
    input: "one integer n (1 <= n <= 8).", output: "one string per line.",
    samples: [["1\n", "()"], ["3\n", "((()))\n(()())\n(())()\n()(())\n()()()"]],
    edges: ["2\n", "4\n", "8\n"],
    solve: (s) => { const n = Number(s); const out: string[] = []; const go = (t: string, open: number, closed: number) => { if (closed === n) { out.push(t); return; } if (open < n) go(t + "(", open + 1, closed); if (closed < open) go(t + ")", open, closed + 1); }; go("", 0, 0); return out.join("\n"); },
  },
  {
    title: "Count N Queens", level: "H", module: "backtracking",
    text: "Count the ways to place n queens on an n by n board so that no two attack each other.",
    input: "one integer n (1 <= n <= 10).", output: "the number of ways.",
    samples: [["4\n", "2"], ["1\n", "1"]],
    edges: ["2\n", "3\n", "5\n", "8\n", "10\n"],
    solve: (s) => { const n = Number(s); const go = (row: number, cols: number, a: number, b: number): number => { if (row === n) return 1; let total = 0; for (let c = 0; c < n; c++) if (!(cols & (1 << c)) && !(a & (1 << (row + c))) && !(b & (1 << (row - c + n)))) total += go(row + 1, cols | (1 << c), a | (1 << (row + c)), b | (1 << (row - c + n))); return total; }; return go(0, 0, 0, 0); },
    gen: (r) => `${r.int(1, 7)}\n`,
    brute: (s) => {
      const n = Number(s);
      // Every arrangement of one queen per row and column, checked for diagonals.
      const go = (rows: number[]): number =>
        rows.length === n
          ? 1
          : Array.from({ length: n }, (_, c) => c)
              .filter((c) => rows.every((d, i) => d !== c && Math.abs(d - c) !== rows.length - i))
              .reduce((total, c) => total + go([...rows, c]), 0);
      return go([]);
    },
  },

  // ---- binary trees ----
  {
    title: "Tree Height", level: "E", module: "binary-trees",
    text: "Find the number of nodes on the longest path from the root down to a leaf.",
    input: TREE_INPUT, output: "the height.",
    samples: [[treeInput([3, 9, 20, "null", "null", 15, 7]), "3"], [treeInput([1, "null", 2]), "2"]],
    edges: [treeInput([5]), treeInput([1, 2, "null", 3]), fullTree(2047)],
    gen: randomTree,
    solve: (s) => height(readTree(s)),
    brute: (s) => levels(readTree(s)).length,
  },
  {
    title: "Level Order Traversal", level: "M", module: "binary-trees",
    text: "List the tree's values level by level, from left to right.",
    input: TREE_INPUT, output: "one line per level.",
    samples: [[treeInput([3, 9, 20, "null", "null", 15, 7]), "3\n9 20\n15 7"], [treeInput([1]), "1"]],
    edges: [treeInput([1, 2, "null", 3]), treeInput([1, "null", 2, "null", 3]), fullTree(1023)],
    gen: randomTree,
    solve: (s) => levels(readTree(s)).map((l) => l.join(" ")).join("\n"),
  },
  {
    title: "Mirror Tree Check", level: "E", module: "binary-trees",
    text: "Is the tree a mirror image of itself around its centre?",
    input: TREE_INPUT, output: "YES or NO.",
    samples: [[treeInput([1, 2, 2, 3, 4, 4, 3]), "YES"], [treeInput([1, 2, 2, "null", 3, "null", 3]), "NO"]],
    edges: [treeInput([1]), treeInput([1, 2]), treeInput([1, 2, 2, "null", 3, 3])],
    gen: randomTree,
    solve: (s) => { const same = (a: Node | null, b: Node | null): boolean => (!a || !b ? a === b : a.value === b.value && same(a.left, b.right) && same(a.right, b.left)); const t = readTree(s); return same(t, t) ? "YES" : "NO"; },
  },
  {
    title: "Maximum Root to Leaf Sum", level: "E", module: "binary-trees",
    text: "Find the largest sum of values along a path from the root to a leaf.",
    input: TREE_INPUT, output: "the largest sum.",
    samples: [[treeInput([5, 4, 8, 11, "null", 13, 4]), "26"], [treeInput([-1, -2, -3]), "-3"]],
    edges: [treeInput([7]), treeInput([1, "null", -5]), fullTree(2047)],
    gen: randomTree,
    solve: (s) => { const best = (n: Node): number => { const kids = [n.left, n.right].filter((c): c is Node => c !== null); return n.value + (kids.length ? Math.max(...kids.map(best)) : 0); }; return best(readTree(s)!); },
  },
  {
    title: "Tree Diameter", level: "M", module: "binary-trees",
    text: "Find the number of edges on the longest path between any two nodes.",
    input: TREE_INPUT, output: "the number of edges.",
    samples: [[treeInput([1, 2, 3, 4, 5]), "3"], [treeInput([1, 2]), "1"]],
    edges: [treeInput([1]), treeInput([1, 2, "null", 3, 4, 5, "null", "null", 6]), fullTree(2047)],
    gen: randomTree,
    solve: (s) => { let best = 0; const h = (n: Node | null): number => { if (!n) return 0; const l = h(n.left), r = h(n.right); best = Math.max(best, l + r); return 1 + Math.max(l, r); }; h(readTree(s)); return best; },
    brute: (s) => {
      const next = new Map<Node, Node[]>();
      const link = (n: Node) => { next.set(n, next.get(n) ?? []); for (const c of [n.left, n.right]) if (c) { next.get(n)!.push(c); next.set(c, [n]); link(c); } };
      link(readTree(s)!);
      const far = (n: Node, from: Node | null): number => Math.max(0, ...next.get(n)!.filter((m) => m !== from).map((m) => 1 + far(m, n)));
      return Math.max(...[...next.keys()].map((n) => far(n, null)));
    },
  },

  // ---- binary search trees ----
  {
    title: "Valid Search Tree", level: "M", module: "bst",
    text: "Is the tree a binary search tree: every value in a left subtree strictly smaller than its node, and every value in a right subtree strictly larger?",
    input: TREE_INPUT, output: "YES or NO.",
    samples: [[treeInput([2, 1, 3]), "YES"], [treeInput([5, 1, 4, "null", "null", 3, 6]), "NO"]],
    edges: [treeInput([1]), treeInput([2, 2]), treeInput([5, 4, 6, "null", "null", 3, 7]), treeInput([4, 2, 6, 1, 3, 5, 7])],
    gen: randomTree,
    solve: (s) => { const ok = (n: Node | null, low: number, high: number): boolean => !n || (n.value > low && n.value < high && ok(n.left, low, n.value) && ok(n.right, n.value, high)); return ok(readTree(s), -Infinity, Infinity) ? "YES" : "NO"; },
    brute: (s) => { const out: number[] = []; const walk = (n: Node | null) => { if (!n) return; walk(n.left); out.push(n.value); walk(n.right); }; walk(readTree(s)); return out.every((v, i) => !i || v > out[i - 1]!) ? "YES" : "NO"; },
  },
  {
    title: "Kth Smallest Inserted", level: "M", module: "bst",
    text: "Insert the values into an empty binary search tree in order, ignoring repeats. Report the k-th smallest value in the tree and the tree's height.",
    input: "n and k (1 <= n <= 5000, k <= distinct values), then n integers.", output: "the k-th smallest value and the height.",
    samples: [[listInput([5, 3, 7, 2, 4], 3), "4 3"], [listInput([1, 2, 3], 1), "1 3"]],
    edges: [listInput([9], 1), listInput([4, 4, 4], 1), listInput([3, 2, 1], 3)],
    gen: (r) => { const a = r.list(r.int(1, 9), 0, 9); return listInput(a, r.int(1, new Set(a).size)); },
    big: (r) => listInput(r.shuffle(Array.from({ length: 5000 }, (_, i) => i)), 2500),
    solve: (s) => {
      const { list, extra } = readList(s, 1);
      let root: Node | null = null;
      let tall = 0;
      for (const v of list) {
        let at: Node | null = root, parent: Node | null = null, depth = 1;
        while (at && at.value !== v) { parent = at; at = v < at.value ? at.left : at.right; depth++; }
        if (at) continue;
        const made: Node = { value: v, left: null, right: null };
        if (!parent) root = made;
        else if (v < parent.value) parent.left = made;
        else parent.right = made;
        tall = Math.max(tall, depth);
      }
      return `${[...new Set(list)].sort((a, b) => a - b)[extra[0]! - 1]} ${tall}`;
    },
  },

  // ---- heaps ----
  {
    title: "Kth Largest Element", level: "M", module: "heaps",
    text: "Find the k-th largest value, counting repeats.",
    input: "n and k (1 <= k <= n <= 10^5), then n integers.", output: "the value.",
    samples: [[listInput([3, 2, 1, 5, 6, 4], 2), "5"], [listInput([3, 2, 3, 1, 2, 4, 5, 5, 6], 4), "4"]],
    edges: [listInput([1], 1), listInput([2, 2, 2], 3), listInput([-1, -5], 1)],
    gen: (r) => { const a = r.list(r.int(1, 9), -9, 9); return listInput(a, r.int(1, a.length)); },
    big: (r) => listInput(r.list(50000, -100000, 100000), 100),
    solve: (s) => { const { list, extra } = readList(s, 1); return [...list].sort((a, b) => b - a)[extra[0]! - 1]!; },
  },
  {
    title: "Join the Ropes", level: "M", module: "heaps",
    text: "Joining two ropes costs the sum of their lengths. Find the smallest total cost to join all ropes into one.",
    input: "n (1 <= n <= 10^5), then n lengths between 1 and 10^4.", output: "the smallest total cost.",
    samples: [[listInput([4, 3, 2, 6]), "29"], [listInput([5]), "0"]],
    edges: [listInput([1, 1]), listInput([1, 1, 1, 1]), listInput([10, 1, 1])],
    gen: (r) => listInput(r.list(r.int(1, 7), 1, 9)), big: (r) => listInput(r.list(20000, 1, 10000)),
    solve: (s) => {
      // Two queues: the sorted ropes, and the joined ones, which come out in order.
      const a = readList(s).list.sort((x, y) => x - y), made: number[] = [];
      let i = 0, j = 0, cost = 0;
      const take = () => (j >= made.length || (i < a.length && a[i]! <= made[j]!) ? a[i++]! : made[j++]!);
      for (let n = a.length; n > 1; n--) { const t = take() + take(); cost += t; made.push(t); }
      return cost;
    },
    brute: (s) => { const a = readList(s).list; let cost = 0; while (a.length > 1) { a.sort((x, y) => y - x); const t = a.pop()! + a.pop()!; cost += t; a.push(t); } return cost; },
  },
  {
    title: "Running Median", level: "H", module: "heaps",
    text: "Numbers arrive one at a time. After each, report the median so far. For an even count use the lower of the two middle values.",
    input: "n (1 <= n <= 10^4), then n integers.", output: "n medians on one line.",
    samples: [[listInput([5, 15, 1, 3]), "5 5 5 3"], [listInput([1, 2, 3]), "1 1 2"]],
    edges: [listInput([9]), listInput([2, 2, 2]), listInput([3, 2, 1])],
    gen: (r) => listInput(r.list(r.int(1, 9), -9, 9)), big: (r) => listInput(r.list(10000, -100000, 100000)),
    solve: (s) => { const a: number[] = []; return readList(s).list.map((x) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m]! < x) lo = m + 1; else hi = m; } a.splice(lo, 0, x); return a[(a.length - 1) >> 1]; }).join(" "); },
    brute: (s) => { const l = readList(s).list; return l.map((_, i) => l.slice(0, i + 1).sort((a, b) => a - b)[i >> 1]).join(" "); },
  },
];
