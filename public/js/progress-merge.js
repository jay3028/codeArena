// Combines the progress kept in this browser with the progress saved in an
// account, when both have changed. Nothing is lost: what either side has done
// is kept. (Something un-marked on one side comes back if the other side still
// has it.) No page code here: the check script uses it too.

const earliest = (a, b) => (a === undefined ? b : b === undefined ? a : Math.min(a, b));

/** Both maps' keys, each with the earlier time. */
function union(a = {}, b = {}) {
  const out = { ...a };
  for (const [key, time] of Object.entries(b)) out[key] = typeof time === "number" ? earliest(out[key], time) : (out[key] ?? time);
  return out;
}

/** The lesson record of the side that opened it last, with the best of both added. */
function mergeLesson(a, b) {
  if (!a) return b;
  if (!b) return a;
  const [older, newer] = (a.opened ?? 0) <= (b.opened ?? 0) ? [a, b] : [b, a];
  const merged = { ...older, ...newer };
  for (const key of ["firstOpened", "visualized", "quizzed"]) {
    const first = earliest(a[key], b[key]);
    if (first !== undefined) merged[key] = first;
  }
  if (a.quiz !== undefined || b.quiz !== undefined) merged.quiz = Math.max(a.quiz ?? 0, b.quiz ?? 0);
  return merged;
}

const reviewCount = (card) => (card.reps ?? 0) + (card.lapses ?? 0);

/** `local` wins where there is nothing to combine. Both are the store's state. */
export function mergeProgress(local, remote) {
  remote ??= {};
  const lessons = {};
  for (const id of new Set([...Object.keys(local.lessons ?? {}), ...Object.keys(remote.lessons ?? {})])) {
    lessons[id] = mergeLesson(local.lessons?.[id], remote.lessons?.[id]);
  }

  // The card that has been reviewed more has seen more of the history.
  const review = { ...remote.review };
  for (const [id, card] of Object.entries(local.review ?? {})) {
    if (!review[id] || reviewCount(card) >= reviewCount(review[id])) review[id] = card;
  }

  // Counts cannot be added: the same answer may be in both. Keep the larger.
  const patterns = { ...remote.patterns };
  for (const [number, stats] of Object.entries(local.patterns ?? {})) {
    const other = patterns[number] ?? { right: 0, wrong: 0 };
    patterns[number] = { right: Math.max(stats.right, other.right), wrong: Math.max(stats.wrong, other.wrong) };
  }

  const newCards = {};
  for (const source of [remote.newCards, local.newCards]) {
    for (const [day, count] of Object.entries(source ?? {})) newCards[day] = Math.max(newCards[day] ?? 0, count);
  }

  const lastOpened = (id) => lessons[id]?.opened ?? 0;
  const last = [local.last, remote.last].filter(Boolean).sort((a, b) => lastOpened(b) - lastOpened(a))[0] ?? null;

  return {
    solved: union(local.solved, remote.solved),
    bookmarks: union(local.bookmarks, remote.bookmarks),
    arena: union(local.arena, remote.arena),
    arenaTitles: { ...remote.arenaTitles, ...local.arenaTitles },
    lessons,
    days: { ...remote.days, ...local.days },
    last,
    review,
    newCards,
    patterns,
    // A goal that was never changed does not override one that was.
    goal: local.goal && local.goal !== "beginner" ? local.goal : (remote.goal ?? local.goal ?? "beginner"),
    daily: local.daily ?? remote.daily ?? null,
  };
}
