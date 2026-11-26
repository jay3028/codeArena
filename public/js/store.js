// What this browser remembers: solved and bookmarked problems, with when.
// There are no accounts, so it is not shared with other browsers or devices.

const KEY = "codearena.progress.v1";

function read() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = null; // storage blocked or damaged: start empty
  }
  return {
    solved: saved?.solved ?? {},
    bookmarks: saved?.bookmarks ?? {},
    arena: saved?.arena ?? {},
  };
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
export function markArenaSolved(id) {
  if (Object.hasOwn(state.arena, id)) return;
  state.arena[id] = Date.now();
  save();
}
export const arenaSolved = () => newestFirst(state.arena);

/** The day in this computer's time zone, as YYYY-MM-DD. */
export function dayOf(time) {
  const d = new Date(time);
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
