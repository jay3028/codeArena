// Turns what a user has done into a score for each curriculum module, so that
// weak and strong topics can be told apart. No page code here: the check script
// uses it too. Times are milliseconds since 1970.
import { JUDGED } from "../study/judged.js";

export const WEIGHTS = { accuracy: 0.4, coverage: 0.3, concept: 0.2, freshness: 0.1 };
/** Below this a module is weak, and from STRONG_FROM strong. Scores are 0-100. */
export const WEAK_BELOW = 45;
export const STRONG_FROM = 70;
/** Less activity than this says too little to call a module weak or strong. */
export const ENOUGH_EVIDENCE = 3;
export const FOCUS_LIMIT = 3;

const LEVEL_WORTH = { E: 1, M: 1.5, H: 2, "?": 1 };
const LEVEL_ORDER = { E: 0, M: 1, H: 2 };
// As on the study plan: a marked problem is 1 point, an accepted one 3, 10 is full.
const MARKED_POINTS = 1;
const ACCEPTED_POINTS = 3;
const FULL_POINTS = 10;
const DAY = 86_400_000;
const FRESH_DAYS = 14;
const STALE_DAYS = 90;

const MISTAKES = ["wrong_answer", "time_limit", "runtime_error", "compile_error"];

const average = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** 1 when accepted at the first try, less for each try before; 0 if not yet. */
export const accuracyOf = (row) => (row.attempts_to_accept ? 1 / (1 + 0.25 * (row.attempts_to_accept - 1)) : 0);

/** 1 for two weeks, then falling to 0 at three months. */
export function freshnessOf(last, now) {
  const days = (now - last) / DAY;
  return Math.min(1, Math.max(0, (STALE_DAYS - days) / (STALE_DAYS - FRESH_DAYS)));
}

/** The weighted mean of the parts that could be measured, 0-100. */
function combine(parts) {
  const known = Object.keys(WEIGHTS).filter((key) => parts[key] !== null);
  const total = known.reduce((sum, key) => sum + WEIGHTS[key], 0);
  return Math.round((100 * known.reduce((sum, key) => sum + WEIGHTS[key] * parts[key], 0)) / total);
}

function moduleResult(module, { judged, rows, marked, quizzes, now }) {
  const own = judged.filter(([, id]) => id === module.id);
  const tried = own.map(([title, , level]) => ({ title, level, row: rows.get(title) })).filter((p) => p.row);
  // Compilation errors are typing slips, so only other verdicts measure a topic.
  const attempted = tried.filter((p) => p.row.attempts > 0);
  const accepted = attempted.filter((p) => p.row.attempts_to_accept);
  const ticks = marked.filter((p) => p.topics.some((t) => module.topics.includes(t)));
  const taken = module.lessons.map((l) => quizzes[l.id]).filter(Boolean);

  const submissions = attempted.reduce((sum, p) => sum + p.row.attempts, 0);
  const evidence = submissions + ticks.length + 2 * taken.length;

  const counts = {
    submissions,
    attempted: attempted.length,
    accepted: accepted.length,
    marked: ticks.length,
    quizzes: taken.length,
  };
  for (const kind of MISTAKES) counts[kind] = tried.reduce((sum, p) => sum + p.row[kind], 0);

  const times = [
    ...tried.map((p) => Date.parse(p.row.last_at)),
    ...ticks.map((p) => p.time),
    ...taken.map((q) => q.time),
  ].filter(Number.isFinite);

  let score = null;
  let parts = null;
  if (evidence > 0) {
    const points =
      accepted.reduce((sum, p) => sum + ACCEPTED_POINTS * LEVEL_WORTH[p.level], 0) +
      ticks.reduce((sum, p) => sum + MARKED_POINTS * LEVEL_WORTH[p.difficulty], 0);
    parts = {
      accuracy: average(attempted.map((p) => accuracyOf(p.row))),
      // Nothing to cover where there are neither judge problems nor topics.
      coverage: own.length || module.topics.length ? Math.min(points / FULL_POINTS, 1) : null,
      concept: average(taken.map((q) => q.score)),
      freshness: times.length ? freshnessOf(Math.max(...times), now) : null,
    };
    score = combine(parts);
  }

  const status =
    evidence < ENOUGH_EVIDENCE ? "unknown"
    : score < WEAK_BELOW ? "weak"
    : score < STRONG_FROM ? "medium"
    : "strong";

  const next = own
    .filter(([title]) => !rows.get(title)?.attempts_to_accept)
    .sort((a, b) => LEVEL_ORDER[a[2]] - LEVEL_ORDER[b[2]])
    .slice(0, 3)
    .map(([title]) => title);

  return { id: module.id, title: module.title, score, status, evidence, parts, counts, next };
}

/**
 * `modules` as in the curriculum; `stats` from GET /submissions/stats; `marked`
 * the LeetCode problems ticked as solved ({topics, difficulty, time}); `quizzes`
 * lesson id to {score: 0-1, time}; `importance` module id to 0-1, how often
 * companies ask it.
 */
export function analyse({ modules, stats = [], marked = [], quizzes = {}, importance = {}, judged = JUDGED, now = Date.now() }) {
  const rows = new Map(stats.map((row) => [row.title, row]));
  const results = modules.map((module) => moduleResult(module, { judged, rows, marked, quizzes, now }));

  // Weakest first; a topic that companies ask more often counts for more.
  const urgency = (m) => (100 - m.score) * (1 + (importance[m.id] ?? 0));
  const focus = results
    .filter((m) => m.status === "weak" || m.status === "medium")
    .sort((a, b) => urgency(b) - urgency(a))
    .slice(0, FOCUS_LIMIT)
    .map((m) => m.id);

  const attempted = stats.filter((row) => row.attempts > 0);
  const solved = attempted.filter((row) => row.attempts_to_accept);
  const summary = {
    submissions: stats.reduce((sum, row) => sum + row.attempts + row.compile_error, 0),
    attempted: attempted.length,
    accepted: solved.length,
    firstTry: solved.filter((row) => row.attempts_to_accept === 1).length,
  };
  const mistakes = Object.fromEntries(MISTAKES.map((kind) => [kind, stats.reduce((sum, row) => sum + row[kind], 0)]));

  return { modules: results, focus, summary, mistakes };
}
