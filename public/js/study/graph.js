// Which curriculum modules build on which, and what to study next.
// No page code here: the check script uses it too.

/** module id to the modules worth knowing first */
export const PREREQUISITES = {
  foundations: [],
  arrays: ["foundations"],
  strings: ["arrays"],
  searching: ["arrays"],
  sorting: ["arrays"],
  "two-pointers": ["sorting"],
  "prefix-sum": ["arrays"],
  hashing: ["arrays"],
  "sliding-window": ["two-pointers", "hashing"],
  "linked-lists": ["arrays"],
  "stacks-queues": ["arrays"],
  recursion: ["foundations", "stacks-queues"],
  backtracking: ["recursion"],
  "binary-trees": ["recursion", "linked-lists"],
  bst: ["binary-trees", "searching"],
  heaps: ["binary-trees"],
  graphs: ["binary-trees", "stacks-queues"],
  greedy: ["sorting"],
  "dynamic-programming": ["recursion"],
  tries: ["strings", "binary-trees"],
  bits: ["arrays"],
  dsu: ["graphs"],
  "segment-trees": ["prefix-sum", "recursion"],
  fenwick: ["prefix-sum", "bits"],
  "advanced-graphs": ["graphs", "heaps", "dsu"],
  "advanced-strings": ["strings", "hashing"],
};

/** Solved problems in a module's topics that count as full practice. */
export const PRACTICE_TARGET = 10;
/** A prerequisite counts as met from this score: a lesson, or a few problems. */
export const READY_AT = 0.3;
export const MASTERED_AT = 0.8;

/**
 * 0 to 1 for one module, or null if there is nothing to measure it by.
 * With lessons, lessons and practice count half each.
 */
export function score({ lessons, lessonsDone, hasTopics, solved }) {
  const practice = hasTopics ? Math.min(solved / PRACTICE_TARGET, 1) : null;
  if (!lessons) return practice;
  const learned = lessonsDone / lessons;
  return practice === null ? learned : (learned + practice) / 2;
}

/**
 * For every module: its score, status and unmet prerequisites. `facts` maps
 * module id to what score() takes.
 */
export function assess(facts) {
  const scores = Object.fromEntries(Object.keys(PREREQUISITES).map((id) => [id, score(facts[id])]));
  return Object.fromEntries(
    Object.keys(PREREQUISITES).map((id) => {
      const value = scores[id];
      // A module that cannot be measured never holds anything back.
      const missing = PREREQUISITES[id].filter((p) => scores[p] !== null && scores[p] < READY_AT);
      const status =
        value === null ? "untracked"
        : value >= MASTERED_AT ? "mastered"
        : value > 0 ? "started"
        : missing.length ? "locked"
        : "ready";
      return [id, { score: value, status, missing }];
    }),
  );
}

/** The goal's modules and everything they rest on, each after its prerequisites. */
export function path(goal) {
  const out = [];
  const seen = new Set();
  const visit = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    PREREQUISITES[id].forEach(visit);
    out.push(id);
  };
  goal.forEach(visit);
  return out;
}

/** What to do next towards a goal: unfinished work first, then newly open modules. */
export function recommend(goal, assessment, limit = 3) {
  const ordered = path(goal);
  const open = ordered.filter((id) => ["started", "ready"].includes(assessment[id].status));
  const started = open.filter((id) => assessment[id].status === "started");
  const ready = open.filter((id) => assessment[id].status === "ready");
  return [...started, ...ready].slice(0, limit);
}

/** How many steps each module is from the start, for drawing the map. */
export function depths() {
  const memo = {};
  const depth = (id) =>
    (memo[id] ??= PREREQUISITES[id].length ? 1 + Math.max(...PREREQUISITES[id].map(depth)) : 0);
  Object.keys(PREREQUISITES).forEach(depth);
  return memo;
}

/** The same item all day, a different one from day to day. */
export function pickForDay(items, day) {
  if (!items.length) return null;
  return items[Number((BigInt(day) * 2654435761n) % BigInt(items.length))];
}
