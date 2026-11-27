// Graphs and greedy methods.
import { lines, listInput, nums, readList, text, words, type Problem, type Random } from "./kit.js";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
type Edge = number[];

/** "n m" then m lines of edges with `width` numbers each. Nodes start at 1. */
function readGraph(input: string, width = 2, extra = 0) {
  const all = nums(input);
  const [n, m] = all as [number, number];
  const more = all.slice(2, 2 + extra);
  const edges: Edge[] = Array.from({ length: m }, (_, i) => all.slice(2 + extra + i * width, 2 + extra + (i + 1) * width));
  return { n, edges, more };
}
const graphInput = (n: number, edges: Edge[], ...extra: number[]) => text([n, edges.length, ...extra], ...edges);
const randomEdges = (r: Random, n: number, m: number): Edge[] =>
  Array.from({ length: m }, () => { const a = r.int(1, n); return [a, 1 + ((a - 1 + r.int(1, n - 1)) % n)]; });
const randomGraph = (r: Random) => { const n = r.int(2, 7); return graphInput(n, randomEdges(r, n, r.int(0, 8))); };
const chain = (n: number): Edge[] => Array.from({ length: n - 1 }, (_, i) => [i + 1, i + 2]);

function neighbours(n: number, edges: Edge[], directed = false): number[][] {
  const out: number[][] = Array.from({ length: n + 1 }, () => []);
  for (const [a, b] of edges as [number, number][]) {
    out[a]!.push(b);
    if (!directed) out[b]!.push(a);
  }
  return out;
}

/** Fewest edges from `source` to every node; -1 if unreachable. */
function distances(n: number, edges: Edge[], source: number): number[] {
  const next = neighbours(n, edges);
  const d = Array<number>(n + 1).fill(-1);
  d[source] = 0;
  const queue = [source];
  for (let head = 0; head < queue.length; head++) {
    for (const v of next[queue[head]!]!) {
      if (d[v] !== -1) continue;
      d[v] = d[queue[head]!]! + 1;
      queue.push(v);
    }
  }
  return d;
}

function find(parent: number[], x: number): number {
  while (parent[x] !== x) x = parent[x] = parent[parent[x]!]!;
  return x;
}
function components(n: number, edges: Edge[]): number {
  const parent = Array.from({ length: n + 1 }, (_, i) => i);
  let count = n;
  for (const [a, b] of edges as [number, number][]) {
    const x = find(parent, a), y = find(parent, b);
    if (x !== y) { parent[x] = y; count--; }
  }
  return count;
}

/** Smallest-numbered node first. Returns fewer than n nodes if there is a cycle. */
function topological(n: number, edges: Edge[]): number[] {
  const next = neighbours(n, edges, true);
  const waiting = Array<number>(n + 1).fill(0);
  for (const e of edges) waiting[e[1]!]!++;
  const ready = Array.from({ length: n }, (_, i) => i + 1).filter((v) => !waiting[v]);
  const order: number[] = [];
  while (ready.length) {
    ready.sort((a, b) => b - a);
    const u = ready.pop()!;
    order.push(u);
    for (const v of next[u]!) if (--waiting[v]! === 0) ready.push(v);
  }
  return order;
}

/** Bellman-Ford over undirected weighted edges. */
function shortest(n: number, edges: Edge[], source: number): number[] {
  const d = Array<number>(n + 1).fill(Infinity);
  d[source] = 0;
  for (let changed = true; changed; ) {
    changed = false;
    for (const [a, b, w] of edges as [number, number, number][]) {
      if (d[a]! + w < d[b]!) { d[b] = d[a]! + w; changed = true; }
      if (d[b]! + w < d[a]!) { d[a] = d[b]! + w; changed = true; }
    }
  }
  return d;
}

const GRAPH_INPUT = "n and m (2 <= n <= 10^4, 0 <= m <= 2*10^4), then m lines each with an undirected edge a b. Nodes are numbered from 1.";

function gridInput(rows: string[]): string {
  return text([rows.length, rows[0]!.length], ...rows);
}
const readGrid = (input: string) => lines(input).slice(1).map((l) => [...l]);
const randomGrid = (r: Random, letters: string, h = r.int(1, 5), w = r.int(1, 5)) =>
  gridInput(Array.from({ length: h }, () => r.word(w, letters)));
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export const graphs: Problem[] = [
  {
    title: "Count Connected Components", level: "M", module: "graphs",
    text: "Count the separate pieces of an undirected graph.",
    input: GRAPH_INPUT, output: "the number of connected components.",
    samples: [[graphInput(5, [[1, 2], [2, 3], [4, 5]]), "2"], [graphInput(3, []), "3"]],
    edges: [graphInput(2, [[1, 2]]), graphInput(4, [[1, 2], [2, 1]])],
    gen: randomGraph, big: () => graphInput(10000, chain(10000)),
    solve: (s) => { const g = readGraph(s); return components(g.n, g.edges); },
    brute: (s) => { const g = readGraph(s); const left = new Set(Array.from({ length: g.n }, (_, i) => i + 1)); let n = 0; while (left.size) { n++; const d = distances(g.n, g.edges, [...left][0]!); d.forEach((x, v) => x >= 0 && left.delete(v)); } return n; },
  },
  {
    title: "Fewest Edges Between Nodes", level: "M", module: "graphs",
    text: "Find the smallest number of edges on a path from node 1 to node n.",
    input: GRAPH_INPUT, output: "the number of edges, or -1 if node n cannot be reached.",
    samples: [[graphInput(4, [[1, 2], [2, 4], [1, 3], [3, 4]]), "2"], [graphInput(3, [[1, 2]]), "-1"]],
    edges: [graphInput(2, [[2, 1]]), graphInput(2, [])],
    gen: randomGraph, big: () => graphInput(10000, chain(10000)),
    solve: (s) => { const g = readGraph(s); return distances(g.n, g.edges, 1)[g.n]!; },
    brute: (s) => { const g = readGraph(s); const d = shortest(g.n, g.edges.map(([a, b]) => [a!, b!, 1]), 1)[g.n]!; return d === Infinity ? -1 : d; },
  },
  {
    title: "Cycle in a Graph", level: "M", module: "graphs",
    text: "Does the undirected graph contain a cycle? The graph has no repeated edges or self-loops.",
    input: GRAPH_INPUT, output: "YES or NO.",
    samples: [[graphInput(3, [[1, 2], [2, 3], [3, 1]]), "YES"], [graphInput(4, [[1, 2], [2, 3], [2, 4]]), "NO"]],
    edges: [graphInput(2, [[1, 2]]), graphInput(5, [[1, 2], [3, 4], [4, 5], [5, 3]]), graphInput(10000, chain(10000))],
    gen: (r) => { const n = r.int(2, 7); const all = Array.from({ length: n }, (_, i) => Array.from({ length: i }, (_, j) => [j + 1, i + 1])).flat(); return graphInput(n, r.shuffle(all).slice(0, r.int(0, Math.min(6, all.length)))); },
    solve: (s) => { const g = readGraph(s); return g.edges.length > g.n - components(g.n, g.edges) ? "YES" : "NO"; },
    brute: (s) => { const g = readGraph(s); return g.edges.some((e, i) => distances(g.n, g.edges.filter((_, j) => j !== i), e[0]!)[e[1]!]! >= 0) ? "YES" : "NO"; },
  },
  {
    title: "Is It Bipartite", level: "M", module: "graphs",
    text: "Can the nodes be coloured with two colours so that every edge joins different colours?",
    input: GRAPH_INPUT, output: "YES or NO.",
    samples: [[graphInput(4, [[1, 2], [2, 3], [3, 4], [4, 1]]), "YES"], [graphInput(3, [[1, 2], [2, 3], [3, 1]]), "NO"]],
    edges: [graphInput(2, []), graphInput(6, [[1, 2], [4, 5], [5, 6], [6, 4]])],
    gen: randomGraph, big: () => graphInput(10000, chain(10000)),
    solve: (s) => { const g = readGraph(s); const next = neighbours(g.n, g.edges); const colour = Array<number>(g.n + 1).fill(0); for (let v = 1; v <= g.n; v++) { if (colour[v]) continue; colour[v] = 1; const stack = [v]; while (stack.length) { const u = stack.pop()!; for (const w of next[u]!) { if (!colour[w]) { colour[w] = -colour[u]!; stack.push(w); } else if (colour[w] === colour[u]) return "NO"; } } } return "YES"; },
    brute: (s) => { const g = readGraph(s); for (let m = 0; m < 1 << g.n; m++) if (g.edges.every(([a, b]) => ((m >> (a! - 1)) & 1) !== ((m >> (b! - 1)) & 1))) return "YES"; return "NO"; },
  },
  {
    title: "Number of Islands", level: "M", module: "graphs",
    text: "In a grid of water (.) and land (#), count the islands. Land cells touching up, down, left or right belong to the same island.",
    input: "r and c (1 <= r, c <= 200), then r lines of c characters.", output: "the number of islands.",
    samples: [[gridInput(["##..", "##..", "..#.", "...#"]), "3"], [gridInput(["...", "..."]), "0"]],
    edges: [gridInput(["#"]), gridInput(["#.#.#"]), gridInput(["###", "#.#", "###"])],
    gen: (r) => randomGrid(r, "#."), big: (r) => randomGrid(r, "##.", 200, 200),
    solve: (s) => { const g = readGrid(s); let n = 0; for (let i = 0; i < g.length; i++) for (let j = 0; j < g[0]!.length; j++) { if (g[i]![j] !== "#") continue; n++; const stack = [[i, j]]; g[i]![j] = "."; while (stack.length) { const [a, b] = stack.pop()! as [number, number]; for (const [x, y] of STEPS) if (g[a + x]?.[b + y] === "#") { g[a + x]![b + y] = "."; stack.push([a + x, b + y]); } } } return n; },
    brute: (s) => { const g = readGrid(s), w = g[0]!.length; const id = (i: number, j: number) => i * w + j + 1; const edges: Edge[] = []; let water = 0; g.forEach((row, i) => row.forEach((c, j) => { if (c !== "#") { water++; return; } if (row[j + 1] === "#") edges.push([id(i, j), id(i, j + 1)]); if (g[i + 1]?.[j] === "#") edges.push([id(i, j), id(i + 1, j)]); })); return components(g.length * w, edges) - water; },
  },
  {
    title: "Maze Shortest Path", level: "M", module: "graphs",
    text: "Walk from the top-left to the bottom-right of a maze, moving up, down, left or right through open cells (.). Walls are #. Count the fewest moves.",
    input: "r and c (1 <= r, c <= 200), then r lines of c characters. The two corner cells are open.", output: "the number of moves, or -1.",
    samples: [[gridInput(["..#", ".#.", "..."]), "4"], [gridInput([".#", "#."]), "-1"]],
    edges: [gridInput(["."]), gridInput(["...."]), gridInput(["...", "##.", "...", ".##", "..."])],
    gen: (r) => { const rows = Array.from({ length: r.int(1, 5) }, () => 0); const w = r.int(1, 5); const g = rows.map(() => [...r.word(w, "..#")]); g[0]![0] = "."; g.at(-1)![w - 1] = "."; return gridInput(g.map((x) => x.join(""))); },
    big: () => gridInput(Array.from({ length: 199 }, (_, i) => (i % 2 === 0 ? ".".repeat(200) : i % 4 === 1 ? "#".repeat(199) + "." : "." + "#".repeat(199)))),
    solve: (s) => { const g = readGrid(s), h = g.length, w = g[0]!.length; const d = g.map((row) => row.map(() => -1)); d[0]![0] = 0; const queue: [number, number][] = [[0, 0]]; for (let head = 0; head < queue.length; head++) { const [a, b] = queue[head]!; for (const [x, y] of STEPS) if (g[a + x]?.[b + y] === "." && d[a + x]![b + y] === -1) { d[a + x]![b + y] = d[a]![b]! + 1; queue.push([a + x, b + y]); } } return d[h - 1]![w - 1]!; },
    brute: (s) => {
      const g = readGrid(s), h = g.length, w = g[0]!.length;
      // Spread distances until nothing improves.
      const d = g.map((row) => row.map(() => Infinity));
      d[0]![0] = 0;
      for (let changed = true; changed; ) {
        changed = false;
        g.forEach((row, i) => row.forEach((c, j) => {
          if (c !== ".") return;
          for (const [x, y] of STEPS) {
            const via = (d[i + x]?.[j + y] ?? Infinity) + 1;
            if (via < d[i]![j]!) { d[i]![j] = via; changed = true; }
          }
        }));
      }
      return d[h - 1]![w - 1] === Infinity ? -1 : d[h - 1]![w - 1]!;
    },
  },
  {
    title: "Rotting Oranges", level: "M", module: "graphs",
    text: "A grid holds empty cells (0), fresh oranges (1) and rotten ones (2). Each minute a rotten orange spoils its four neighbours. How many minutes until none is fresh?",
    input: "r and c (1 <= r, c <= 200), then r lines of c characters 0, 1 or 2.", output: "the minutes, or -1 if some orange stays fresh.",
    samples: [[gridInput(["211", "110", "011"]), "4"], [gridInput(["211", "011", "101"]), "-1"]],
    edges: [gridInput(["0"]), gridInput(["1"]), gridInput(["2222"])],
    gen: (r) => randomGrid(r, "0112"), big: () => gridInput(["2" + "1".repeat(199), ...Array(199).fill("1".repeat(200))]),
    solve: (s) => { const g = readGrid(s); let queue: [number, number][] = []; let fresh = 0; g.forEach((row, i) => row.forEach((c, j) => { if (c === "2") queue.push([i, j]); if (c === "1") fresh++; })); let minutes = 0; while (fresh && queue.length) { const next: [number, number][] = []; for (const [a, b] of queue) for (const [x, y] of STEPS) if (g[a + x]?.[b + y] === "1") { g[a + x]![b + y] = "2"; fresh--; next.push([a + x, b + y]); } queue = next; if (next.length) minutes++; } return fresh ? -1 : minutes; },
    brute: (s) => {
      let g = readGrid(s);
      for (let minute = 0; ; minute++) {
        if (g.every((row) => !row.includes("1"))) return minute;
        const next = g.map((row, i) => row.map((c, j) => (c === "1" && STEPS.some(([x, y]) => g[i + x]?.[j + y] === "2") ? "2" : c)));
        if (JSON.stringify(next) === JSON.stringify(g)) return -1;
        g = next;
      }
    },
  },
  {
    title: "Course Order", level: "M", module: "graphs",
    text: "Courses are numbered 1 to n. A line a b means a must be taken before b. Give an order that takes every course; whenever several are possible next, take the smallest number.",
    input: "n and m (2 <= n <= 2000, m <= 5000), then m lines a b.", output: "the order on one line, or IMPOSSIBLE.",
    samples: [[graphInput(4, [[1, 2], [1, 3], [2, 4], [3, 4]]), "1 2 3 4"], [graphInput(2, [[1, 2], [2, 1]]), "IMPOSSIBLE"]],
    edges: [graphInput(3, []), graphInput(3, [[3, 1]]), graphInput(4, [[4, 3], [3, 2], [2, 1]])],
    gen: (r) => { const n = r.int(2, 6); return graphInput(n, randomEdges(r, n, r.int(0, 5))); },
    big: () => graphInput(2000, chain(2000).map(([a, b]) => [b!, a!])),
    solve: (s) => { const g = readGraph(s); const o = topological(g.n, g.edges); return o.length === g.n ? o.join(" ") : "IMPOSSIBLE"; },
    brute: (s) => { const g = readGraph(s); const taken = new Set<number>(); const out: number[] = []; for (;;) { const v = Array.from({ length: g.n }, (_, i) => i + 1).find((v) => !taken.has(v) && g.edges.every(([a, b]) => b !== v || taken.has(a!))); if (v === undefined) break; taken.add(v); out.push(v); } return out.length === g.n ? out.join(" ") : "IMPOSSIBLE"; },
  },
  {
    title: "Cheapest Route", level: "H", module: "graphs",
    text: "Roads join cities and each has a non-negative length. Find the shortest distance from city 1 to city n.",
    input: "n and m (2 <= n <= 5000, m <= 10^4), then m lines a b w (an undirected road, 0 <= w <= 10^6).", output: "the distance, or -1.",
    samples: [[graphInput(4, [[1, 2, 1], [2, 4, 5], [1, 3, 2], [3, 4, 1]]), "3"], [graphInput(3, [[1, 2, 4]]), "-1"]],
    edges: [graphInput(2, [[1, 2, 0]]), graphInput(2, [[1, 2, 9], [1, 2, 3]])],
    gen: (r) => { const n = r.int(2, 6); return graphInput(n, randomEdges(r, n, r.int(0, 9)).map((e) => [...e, r.int(0, 9)])); },
    big: (r) => graphInput(5000, [...chain(5000).map((e) => [...e, 1000]), ...randomEdges(r, 5000, 5000).map((e) => [...e, r.int(100000, 1000000)])]),
    solve: (s) => { const g = readGraph(s, 3); const d = shortest(g.n, g.edges, 1)[g.n]!; return d === Infinity ? -1 : d; },
    brute: (s) => { const g = readGraph(s, 3); let best = Infinity; const seen = new Set([1]); const walk = (u: number, cost: number) => { if (u === g.n) { best = Math.min(best, cost); return; } for (const [a, b, w] of g.edges as [number, number, number][]) { const v = a === u ? b : b === u ? a : 0; if (v && !seen.has(v)) { seen.add(v); walk(v, cost + w); seen.delete(v); } } }; walk(1, 0); return best === Infinity ? -1 : best; },
  },
  {
    title: "Redundant Connection", level: "M", module: "dsu",
    text: "Edges are added one at a time. Report the first edge that joins two nodes that are already connected.",
    input: GRAPH_INPUT, output: "the edge's two nodes as given, or NONE.",
    samples: [[graphInput(3, [[1, 2], [1, 3], [2, 3]]), "2 3"], [graphInput(3, [[1, 2], [2, 3]]), "NONE"]],
    edges: [graphInput(2, [[1, 2], [2, 1]]), graphInput(2, [])],
    gen: randomGraph, big: () => graphInput(10000, [...chain(10000), [10000, 1]]),
    solve: (s) => { const g = readGraph(s); const parent = Array.from({ length: g.n + 1 }, (_, i) => i); for (const [a, b] of g.edges as [number, number][]) { const x = find(parent, a), y = find(parent, b); if (x === y) return `${a} ${b}`; parent[x] = y; } return "NONE"; },
    brute: (s) => { const g = readGraph(s); const i = g.edges.findIndex(([a, b], i) => distances(g.n, g.edges.slice(0, i), a!)[b!]! >= 0); return i < 0 ? "NONE" : g.edges[i]!.join(" "); },
  },
  {
    title: "Cheapest Network", level: "H", module: "dsu",
    text: "Connect all computers using the cheapest set of the offered cables (a minimum spanning tree).",
    input: "n and m (2 <= n <= 5000, m <= 10^4), then m lines a b cost.", output: "the total cost, or -1 if they cannot all be connected.",
    samples: [[graphInput(3, [[1, 2, 5], [2, 3, 3], [1, 3, 1]]), "4"], [graphInput(3, [[1, 2, 5]]), "-1"]],
    edges: [graphInput(2, [[1, 2, 7]]), graphInput(2, [[1, 2, 7], [1, 2, 2]])],
    gen: (r) => { const n = r.int(2, 5); return graphInput(n, randomEdges(r, n, r.int(1, 7)).map((e) => [...e, r.int(0, 9)])); },
    big: (r) => graphInput(5000, [...chain(5000).map((e) => [...e, r.int(1, 1000)]), ...randomEdges(r, 5000, 5000).map((e) => [...e, r.int(1, 1000)])]),
    solve: (s) => { const g = readGraph(s, 3); const parent = Array.from({ length: g.n + 1 }, (_, i) => i); let cost = 0, used = 0; for (const [a, b, w] of ([...g.edges] as [number, number, number][]).sort((x, y) => x[2] - y[2])) { const x = find(parent, a), y = find(parent, b); if (x !== y) { parent[x] = y; cost += w; used++; } } return used === g.n - 1 ? cost : -1; },
    brute: (s) => { const g = readGraph(s, 3); let best = Infinity; for (let m = 0; m < 1 << g.edges.length; m++) { const picked = g.edges.filter((_, i) => m & (1 << i)); if (components(g.n, picked) === 1) best = Math.min(best, sum(picked.map((e) => e[2]!))); } return best === Infinity ? -1 : best; },
  },

  // ---- greedy ----
  {
    title: "Most Meetings in One Room", level: "M", module: "greedy",
    text: "One room, many meeting requests. A meeting may start when the previous one ends. Accept as many as possible.",
    input: "n (1 <= n <= 10^4), then n lines start end (start < end).", output: "the largest number of meetings.",
    samples: [["3\n1 3\n2 4\n3 5\n", "2"], ["3\n1 10\n2 3\n4 5\n", "2"]],
    edges: ["1\n0 1\n", "3\n1 2\n1 2\n1 2\n", "3\n1 2\n2 3\n3 4\n"],
    gen: (r) => { const n = r.int(1, 7); return text(n, ...Array.from({ length: n }, () => { const a = r.int(0, 15); return [a, a + r.int(1, 6)]; })); },
    big: (r) => text(10000, ...Array.from({ length: 10000 }, () => { const a = r.int(0, 1000000); return [a, a + r.int(1, 200)]; })),
    solve: (s) => { const v = nums(s).slice(1); const m = Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i]!, v[2 * i + 1]!]).sort((a, b) => a[1]! - b[1]!); let end = -Infinity, n = 0; for (const [a, b] of m as [number, number][]) if (a >= end) { n++; end = b; } return n; },
    brute: (s) => { const v = nums(s).slice(1); const m = Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i]!, v[2 * i + 1]!]); let best = 0; for (let mask = 0; mask < 1 << m.length; mask++) { const p = m.filter((_, i) => mask & (1 << i)).sort((a, b) => a[0]! - b[0]!); if (p.every((x, i) => !i || x[0]! >= p[i - 1]![1]!)) best = Math.max(best, p.length); } return best; },
  },
  {
    title: "Rooms Needed", level: "M", module: "greedy",
    text: "Find the fewest rooms that can hold every meeting. A room is free again at the moment a meeting ends.",
    input: "n (1 <= n <= 10^4), then n lines start end (start < end).", output: "the number of rooms.",
    samples: [["3\n0 30\n5 10\n15 20\n", "2"], ["2\n7 10\n2 4\n", "1"]],
    edges: ["1\n1 2\n", "2\n1 2\n2 3\n", "3\n1 5\n2 6\n3 7\n"],
    gen: (r) => { const n = r.int(1, 7); return text(n, ...Array.from({ length: n }, () => { const a = r.int(0, 15); return [a, a + r.int(1, 6)]; })); },
    big: (r) => text(10000, ...Array.from({ length: 10000 }, () => { const a = r.int(0, 100000); return [a, a + r.int(1, 2000)]; })),
    solve: (s) => { const v = nums(s).slice(1); const ev = v.map((t, i) => [t, i % 2 ? -1 : 1]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!); let now = 0, best = 0; for (const [, d] of ev) best = Math.max(best, (now += d!)); return best; },
    brute: (s) => { const v = nums(s).slice(1); const m = Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i]!, v[2 * i + 1]!]); return Math.max(...m.map(([t]) => m.filter(([a, b]) => a! <= t! && t! < b!).length)); },
  },
  {
    title: "Jump to the End", level: "M", module: "greedy",
    text: "From each position you may jump forward up to the number written there. Starting at the first position, find the fewest jumps to reach the last.",
    input: "n (1 <= n <= 10^5), then n integers between 0 and 10^5.", output: "the fewest jumps, or -1.",
    samples: [[listInput([2, 3, 1, 1, 4]), "2"], [listInput([3, 2, 1, 0, 4]), "-1"]],
    edges: [listInput([0]), listInput([0, 1]), listInput([5, 0, 0, 0, 0])],
    gen: (r) => listInput(r.list(r.int(1, 9), 0, 3)), big: () => listInput(Array(50000).fill(1)),
    solve: (s) => { const a = readList(s).list; let jumps = 0, end = 0, far = 0; for (let i = 0; i < a.length - 1; i++) { far = Math.max(far, i + a[i]!); if (i === end) { if (far <= i) return -1; jumps++; end = far; } } return jumps; },
    brute: (s) => { const a = readList(s).list; const d = a.map(() => Infinity); d[0] = 0; a.forEach((x, i) => { for (let j = i + 1; j <= i + x && j < a.length; j++) d[j] = Math.min(d[j]!, d[i]! + 1); }); return d.at(-1) === Infinity ? -1 : d.at(-1)!; },
  },
  {
    title: "Fuel Circuit", level: "M", module: "greedy",
    text: "Fuel stations lie on a circle. At station i you gain gas[i] and need cost[i] to reach the next. Find the station where you can start with an empty tank and go all the way round. If several work, give the smallest.",
    input: "n (1 <= n <= 10^5), then the n gas values, then the n costs.", output: "the station number (starting at 1), or -1.",
    samples: [["5\n1 2 3 4 5\n3 4 5 1 2\n", "4"], ["3\n2 3 4\n3 4 3\n", "-1"]],
    edges: ["1\n1\n1\n", "1\n1\n2\n", "2\n5 0\n0 5\n"],
    gen: (r) => { const n = r.int(1, 6); return text(n, r.list(n, 0, 5), r.list(n, 0, 5)); },
    big: () => text(30000, Array(30000).fill(1), [2, ...Array(29998).fill(1), 0]),
    solve: (s) => { const [n, ...v] = nums(s) as number[]; let total = 0, tank = 0, start = 0; for (let i = 0; i < n!; i++) { const d = v[i]! - v[n! + i]!; total += d; tank += d; if (tank < 0) { tank = 0; start = i + 1; } } return total < 0 ? -1 : start + 1; },
    brute: (s) => { const [n, ...v] = nums(s) as number[]; for (let a = 0; a < n!; a++) { let tank = 0, ok = true; for (let k = 0; k < n!; k++) { const i = (a + k) % n!; tank += v[i]! - v[n! + i]!; if (tank < 0) { ok = false; break; } } if (ok) return a + 1; } return -1; },
  },
];
