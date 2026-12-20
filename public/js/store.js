// What this browser remembers: solved and bookmarked problems, with when.
// Signed in, sync.js also keeps it in the account, so that other browsers and
// devices have it too.

const KEY = "codearena.progress.v1";

function normalise(saved) {
  return {
    solved: saved?.solved ?? {},
    bookmarks: saved?.bookmarks ?? {},
    arena: saved?.arena ?? {},
    arenaTitles: saved?.arenaTitles ?? {},
    lessons: saved?.lessons ?? {},
    days: saved?.days ?? {},
    last: saved?.last ?? null,
    review: saved?.review ?? {},
    newCards: saved?.newCards ?? {},
    patterns: saved?.patterns ?? {},
    goal: saved?.goal ?? "beginner",
    daily: saved?.daily ?? null,
    // The account this belongs to, once it has been saved to one.
    owner: saved?.owner ?? null,
  };
}

function read() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = null; // storage blocked or damaged: start empty
  }
  return normalise(saved);
}

let state = read();
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Still works for this visit.
  }
  notify();
}

// Another tab changed it.
addEventListener("storage", (event) => {
  if (event.key !== KEY) return;
  state = read();
  notify();
});

/** The progress to save to the account. Which account it is in is not part of it. */
export function snapshot() {
  const { owner: _, ...rest } = state;
  return structuredClone(rest);
}

export function empty() {
  const { owner: _, ...rest } = normalise(null);
  return rest;
}
export const owner = () => state.owner;

/** Replaces everything, for progress that came from the account. */
export function adopt(next, ownerId) {
  state = normalise({ ...next, owner: ownerId });
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Still works for this visit.
  }
  notify();
}

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function toggle(map, key) {
  if (Object.hasOwn(map, key)) delete map[key];
  else map[key] = Date.now();
  save();
}

const newestFirst = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]);

export const isSolved = (slug) => Object.hasOwn(state.solved, slug);
export const isBookmarked = (slug) => Object.hasOwn(state.bookmarks, slug);
export const toggleSolved = (slug) => toggle(state.solved, slug);
export const toggleBookmark = (slug) => toggle(state.bookmarks, slug);
export const solved = () => newestFirst(state.solved);
export const bookmarks = () => newestFirst(state.bookmarks);

/** A problem of the local judge that got Accepted. */
export function markArenaSolved(id, title) {
  if (Object.hasOwn(state.arena, id)) return;
  state.arena[id] = Date.now();
  state.arenaTitles[id] = title;
  state.days[dayOf(Date.now())] = true;
  save();
}
export const arenaSolved = () => newestFirst(state.arena);
export const isArenaSolved = (id) => Object.hasOwn(state.arena, id);
export const arenaTitles = () => Object.keys(state.arena).map((id) => state.arenaTitles[id]).filter(Boolean);

/** Fills in titles of solves saved before titles were kept. Quietly. */
export function nameArenaSolves(problems) {
  let changed = false;
  for (const { id, title } of problems) {
    if (!isArenaSolved(id) || state.arenaTitles[id] === title) continue;
    state.arenaTitles[id] = title;
    changed = true;
  }
  if (!changed) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Filled in again next time.
  }
}

// ---- lessons ----

export const lesson = (id) => (Object.hasOwn(state.lessons, id) ? state.lessons[id] : {});

function updateLesson(id, changes) {
  state.lessons[id] = { ...lesson(id), ...changes };
  state.days[dayOf(Date.now())] = true;
}

export function openLesson(id) {
  updateLesson(id, { opened: Date.now(), firstOpened: lesson(id).firstOpened ?? lesson(id).opened ?? Date.now() });
  state.last = id;
  save();
}

export function markVisualized(id) {
  if (lesson(id).visualized) return;
  updateLesson(id, { visualized: Date.now() });
  save();
}

/** Keeps the best score, as a fraction of 1. */
export function saveQuiz(id, score) {
  updateLesson(id, { quiz: Math.max(score, lesson(id).quiz ?? 0), quizzed: lesson(id).quizzed ?? Date.now() });
  save();
}

/** Where to resume. Written on every step, so it does not notify listeners. */
export function savePosition(id, position) {
  updateLesson(id, { position });
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Only the resume position is lost.
  }
}

export const lastLesson = () => state.last;
export const studyDays = () => Object.keys(state.days);

/** Watched to the end and at least 4 of 5 in the quiz. */
export const PASS_MARK = 0.8;
export const isLessonDone = (id) => Boolean(lesson(id).visualized) && (lesson(id).quiz ?? 0) >= PASS_MARK;

// ---- study tools ----

/** Lessons whose visualization or quiz was finished, with when first. */
export const studiedLessons = () =>
  Object.entries(state.lessons)
    .filter(([, l]) => l.visualized || l.quiz !== undefined)
    // Quiz results saved before their time was kept fall back to the first visit.
    .map(([id, l]) => [id, Math.min(l.visualized ?? Infinity, l.quizzed ?? (l.quiz === undefined ? Infinity : l.firstOpened ?? l.opened))]);

export const reviewState = (id) => (Object.hasOwn(state.review, id) ? state.review[id] : null);

export function saveReview(id, result, wasNew) {
  if (wasNew && id.startsWith("card:") && !state.review[id]) {
    const today = dayOf(Date.now());
    state.newCards = { [today]: (state.newCards[today] ?? 0) + 1 };
  }
  state.review[id] = result;
  state.days[dayOf(Date.now())] = true;
  save();
}

export const newCardsToday = () => state.newCards[dayOf(Date.now())] ?? 0;

export const patternStats = () => state.patterns;

export function recordPattern(number, right) {
  const stats = state.patterns[number] ?? { right: 0, wrong: 0 };
  stats[right ? "right" : "wrong"]++;
  state.patterns[number] = stats;
  state.days[dayOf(Date.now())] = true;
  save();
}

export const goal = () => state.goal;
export function setGoal(id) {
  state.goal = id;
  state.daily = null; // a new goal may call for a different challenge
  save();
}

export const daily = () => state.daily;
/** Quietly: choosing today's challenge must not redraw the page that asked. */
export function setDaily(value) {
  state.daily = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // It is simply chosen again next time.
  }
}

/** The day in this computer's time zone, as YYYY-MM-DD. */
export function dayOf(time) {
  const d = new Date(time);
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
