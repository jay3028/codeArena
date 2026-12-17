// What the analytics pages gather before scoring. Needs the browser's storage.
import * as store from "../store.js";
import { MODULES } from "../lab/curriculum.js";

/** How often companies ask each module, from 0 to 1 for the most asked. */
export function importanceOf(problems) {
  const asked = MODULES.map((module) => [
    module.id,
    problems.reduce((sum, p) => sum + (p.topics.some((t) => module.topics.includes(t)) ? p.companies : 0), 0),
  ]);
  const most = Math.max(1, ...asked.map(([, n]) => n));
  return Object.fromEntries(asked.map(([id, n]) => [id, n / most]));
}

/** What this browser knows, in the shape analyse() takes. */
export function browserFacts(bySlug) {
  const marked = store.solved()
    .filter(([slug]) => bySlug.has(slug))
    .map(([slug, time]) => ({ topics: bySlug.get(slug).topics, difficulty: bySlug.get(slug).difficulty, time }));
  const quizzes = {};
  for (const lesson of MODULES.flatMap((m) => m.lessons)) {
    const saved = store.lesson(lesson.id);
    if (saved.quiz !== undefined) quizzes[lesson.id] = { score: saved.quiz, time: saved.quizzed ?? saved.opened };
  }
  return { marked, quizzes };
}
