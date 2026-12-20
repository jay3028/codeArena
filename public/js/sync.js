// Keeps this browser's progress and the signed-in user's saved progress equal.
// Signed out, nothing here runs and progress stays in this browser alone.

import { mergeProgress } from "./progress-merge.js";
import { api, onUser } from "./session.js";
import * as store from "./store.js";

const WAIT_MS = 1500;
const RETRIES = 3;

let user = null;
let version = null; // the saved version this browser last saw; null until pulled
let timer = null;
let running = Promise.resolve();
let adopting = false; // what we just took in is already saved

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function take(progress) {
  adopting = true;
  try {
    store.adopt(progress, user.id);
  } finally {
    adopting = false;
  }
}

/** Saves the browser's progress; if another browser saved first, combines and tries again. */
async function push() {
  for (let attempt = 0; attempt < RETRIES; attempt++) {
    const data = store.snapshot();
    try {
      const saved = await api("/progress", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, version }),
        keepalive: true,
      });
      version = saved.version;
      return;
    } catch (error) {
      if (error.status !== 409) return; // tried again at the next change
      const newer = await api("/progress").catch(() => null);
      if (!newer) return;
      take(mergeProgress(store.snapshot(), newer.data));
      version = newer.version;
    }
  }
}

/** First contact after signing in: take what the account has, add what is here. */
async function pull() {
  let remote;
  try {
    remote = await api("/progress");
  } catch {
    return; // not saved this time; the next change tries again
  }
  // Progress left here by someone else is not theirs to add to this account.
  const guest = store.owner() === null || store.owner() === user.id;
  const mine = guest ? store.snapshot() : store.empty();
  const merged = mergeProgress(mine, remote.data);
  take(merged);
  version = remote.version;
  if (!same(merged, remote.data)) await push();
}

const queue = (job) => (running = running.then(job, job));

/** Saves now instead of waiting, e.g. before signing out. */
export function flush() {
  clearTimeout(timer);
  timer = null;
  return user && version !== null ? queue(push) : running;
}

onUser((next) => {
  user = next;
  version = null;
  clearTimeout(timer);
  if (next) queue(pull);
});

store.onChange(() => {
  if (!user || version === null || adopting) return;
  clearTimeout(timer);
  timer = setTimeout(() => queue(push), WAIT_MS);
});

// Closing the tab inside the wait must not lose the last change.
addEventListener("pagehide", () => {
  if (timer) flush();
});
