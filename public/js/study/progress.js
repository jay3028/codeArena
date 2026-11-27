// Joins what the browser remembers with the curriculum and question data.
import * as data from "../data.js";
import * as store from "../store.js";
import { MODULES, ROADMAPS, moduleById } from "../lab/curriculum.js";
import { judgedInfo } from "./judged.js";
import { dayNumber, fresh } from "./srs.js";
import { assess, pickForDay, practicePoints, recommend } from "./graph.js";
import { ALL_CARDS } from "./flashcards.js";

export const goalRoadmap = () => ROADMAPS.find((r) => r.id === store.goal()) ?? ROADMAPS[0];

export const LEVEL_NAMES = { E: "Easy", M: "Medium", H: "Hard", "?": "Unrated" };
const LEVEL_ORDER = { E: 0, M: 1, H: 2, "?": 3 };

/** Curriculum order, then easiest first. Adds module, level and topic. */
function inStudyOrder(problems) {
  const place = (p) => (p.module ? moduleById(p.module).number : 0);
  return problems
    .map((p) => {
      const info = judgedInfo(p.title);
      return { ...p, ...info, topic: info.module ? moduleById(info.module).title : "Basics" };
    })
    .sort((a, b) => place(a) - place(b) || LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.order - b.order);
}

/**
 * The judge's problems, noting the titles of accepted ones. An empty list if the
 * API or its database is not running: the rest of the site works without it.
 */
export async function syncJudged() {
  const problems = await data.arenaProblems().catch(() => []);
  store.nameArenaSolves(problems);
  return inStudyOrder(problems);
}

export function assessment(bySlug) {
  const solved = store.solved().map(([slug]) => bySlug.get(slug)).filter(Boolean);
  const accepted = store.arenaTitles();
  const facts = Object.fromEntries(
    MODULES.map((module) => [
      module.id,
      {
        lessons: module.lessons.length,
        lessonsDone: module.lessons.filter((l) => store.isLessonDone(l.id)).length,
        hasTopics: module.topics.length > 0,
        solved: practicePoints(module.id, module.topics, solved, accepted),
      },
    ]),
  );
  return assess(facts);
}

export const recommendations = (bySlug, limit) =>
  recommend(goalRoadmap().modules, assessment(bySlug), limit);

// ---- revision ----

const NEW_CARDS_A_DAY = 10;

/** Solved problems and finished lessons that are due today. */
export function dueRevisions(today = dayNumber()) {
  const items = [
    // A problem first comes back the day after it was solved.
    ...store.solved().map(([slug, time]) => ({ id: `problem:${slug}`, kind: "problem", key: slug, first: dayNumber(time) + 1 })),
    ...store.arenaSolved().map(([id, time]) => ({ id: `judged:${id}`, kind: "judged", key: id, first: dayNumber(time) + 1 })),
    // A lesson comes back two days after it was studied. Opening it is not enough.
    ...store.studiedLessons().map(([id, time]) => ({ id: `lesson:${id}`, kind: "lesson", key: id, first: dayNumber(time) + 2 })),
  ];
  return items
    .map((item) => ({ ...item, card: store.reviewState(item.id) ?? fresh(item.first) }))
    .filter((item) => item.card.due <= today)
    .sort((a, b) => a.card.due - b.card.due);
}

/** Flashcards to see now: those due again, then a few unseen ones. */
export function dueCards(deck = null, today = dayNumber()) {
  const cards = ALL_CARDS.filter((c) => !deck || c.deck === deck);
  const seen = [];
  const unseen = [];
  for (const card of cards) {
    const state = store.reviewState(`card:${card.id}`);
    if (!state) unseen.push({ ...card, state: fresh(today) });
    else if (state.due <= today) seen.push({ ...card, state });
  }
  const room = Math.max(0, NEW_CARDS_A_DAY - store.newCardsToday(today));
  return [...seen.sort((a, b) => a.state.due - b.state.due), ...unseen.slice(0, room)];
}

// ---- daily challenge ----

/**
 * One unsolved problem for today, from a recommended module when possible,
 * among those at least ten companies list. Chosen once, then kept all day.
 */
export async function dailyChallenge() {
  const [{ problems, bySlug }] = await Promise.all([data.catalog(), data.companies()]);
  const today = dayNumber();
  const kept = store.daily();
  if (kept?.day === today && bySlug.has(kept.slug)) return { problem: bySlug.get(kept.slug), module: kept.module };

  const popular = problems.filter((p) => p.companies >= 10 && p.difficulty !== "H" && !store.isSolved(p.slug));
  const module = MODULES.find((m) =>
    m.id === recommendations(bySlug).find((id) => {
      const topics = MODULES.find((x) => x.id === id).topics;
      return popular.some((p) => p.topics.some((t) => topics.includes(t)));
    }));
  const pool = module ? popular.filter((p) => p.topics.some((t) => module.topics.includes(t))) : popular;
  const problem = pickForDay(pool, today);
  if (!problem) return null;
  store.setDaily({ day: today, slug: problem.slug, module: module?.id ?? null });
  return { problem, module: module?.id ?? null };
}
