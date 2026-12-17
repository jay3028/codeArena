// Week-by-week activity, the mix of mistakes and streaks. No page code here: the
// check script uses it too.

export const WEEKS = 12;
const DAY = 86_400_000;

/** The Monday on or before `time`, at local midnight. */
export function weekStart(time) {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/**
 * The last WEEKS weeks, oldest first, from `rows` of {at, verdict}. Code that did
 * not compile is left out, as in the topic scores.
 */
export function weeklyTrend(rows, now = Date.now(), weeks = WEEKS) {
  const first = new Date(weekStart(now));
  first.setDate(first.getDate() - 7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(first);
    start.setDate(start.getDate() + 7 * i);
    return { start: start.getTime(), submissions: 0, accepted: 0 };
  });
  for (const { at, verdict } of rows) {
    const time = Date.parse(at);
    if (verdict === "COMPILATION_ERROR" || !Number.isFinite(time)) continue;
    // Not by dividing: a week is 167 or 169 hours when the clocks change.
    const week = out.findLast((w) => w.start <= time);
    if (!week || time >= week.start + 8 * DAY) continue;
    week.submissions++;
    if (verdict === "ACCEPTED") week.accepted++;
  }
  return out;
}

const ADVICE = {
  wrong_answer: "Check the edge cases: empty input, a single item, negatives and the largest values.",
  time_limit: "The approach is too slow. Look for a better algorithm or data structure.",
  runtime_error: "Look for crashes: indexes out of range, division by zero, very deep recursion.",
  compile_error: "Mostly typing slips. They are not counted against a topic.",
};

/** The mistakes that happened, most common first, with how to avoid each. */
export function mistakeBreakdown(mistakes) {
  const total = Object.values(mistakes).reduce((a, b) => a + b, 0);
  return Object.entries(ADVICE)
    .map(([kind, advice]) => ({ kind, count: mistakes[kind] ?? 0, share: total ? (mistakes[kind] ?? 0) / total : 0, advice }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Consecutive days ending today, or yesterday if today is still empty. `days` holds YYYY-MM-DD. */
export function streak(days, now = new Date()) {
  const key = (n) => {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0); // noon, so adding days survives clock changes
    d.setDate(d.getDate() - n);
    const two = (v) => String(v).padStart(2, "0");
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  };
  let count = 0;
  for (let n = days.has(key(0)) ? 0 : 1; days.has(key(n)); n++) count++;
  return count;
}
