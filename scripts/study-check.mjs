// Checks the logic behind the study tools. Needs no server or Docker.
import { existsSync, readFileSync } from "node:fs";
import { fresh, review, dayNumber, GRADES } from "../public/js/study/srs.js";
import { JUDGED_MODULES, JUDGED_WORTH, PREREQUISITES, assess, depths, distinctive, path, pickForDay, practicePoints, recommend, score } from "../public/js/study/graph.js";
import { ALL_CARDS, DECKS } from "../public/js/study/flashcards.js";
import { PATTERN_NAMES, PATTERN_QUESTIONS, options } from "../public/js/study/pattern-questions.js";
import { MODULES, ROADMAPS } from "../public/js/lab/curriculum.js";

let failures = 0;
function check(name, passed, detail) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

// ---- spaced repetition ----
{
  const gaps = [];
  let card = fresh(100);
  let day = 100;
  for (let i = 0; i < 5; i++) {
    card = review(card, "good", day);
    gaps.push(card.interval);
    day = card.due;
  }
  check("remembering widens the gap: 1, 3, then longer", gaps[0] === 1 && gaps[1] === 3 && gaps.every((g, i) => !i || g > gaps[i - 1]), gaps);

  const forgotten = review(card, "again", day);
  check("forgetting brings it back today and counts a lapse", forgotten.interval === 0 && forgotten.due === day && forgotten.reps === 0 && forgotten.lapses === 1, forgotten);

  const first = Object.fromEntries(GRADES.map(([g]) => [g, review(fresh(0), g, 0).interval]));
  check("a first review: forgot < hard <= good < easy", first.again < first.hard && first.hard <= first.good && first.good < first.easy, first);

  let worn = fresh(0);
  for (let i = 0; i < 20; i++) worn = review(worn, "again", i);
  let long = fresh(0);
  for (let i = 0; i < 30; i++) long = review(long, "easy", long.due);
  check("ease never drops below 1.3 and gaps stop at a year", worn.ease === 1.3 && long.interval === 365, { worn, long });

  const noon = new Date(2026, 5, 10, 12).getTime();
  check("a day number changes at local midnight", dayNumber(new Date(2026, 5, 10, 23, 59).getTime()) === dayNumber(noon) && dayNumber(new Date(2026, 5, 11, 0, 1).getTime()) === dayNumber(noon) + 1);
}

// ---- prerequisite graph ----
{
  const ids = MODULES.map((m) => m.id);
  const keys = Object.keys(PREREQUISITES);
  check("every module has a prerequisite entry, and no others", ids.length === keys.length && ids.every((id) => keys.includes(id)));
  check("prerequisites name real modules", Object.values(PREREQUISITES).flat().every((id) => ids.includes(id)));

  const visiting = new Set();
  const done = new Set();
  const acyclic = (id) => {
    if (done.has(id)) return true;
    if (visiting.has(id)) return false;
    visiting.add(id);
    const ok = PREREQUISITES[id].every(acyclic);
    done.add(id);
    return ok;
  };
  check("the graph has no cycle", keys.every(acyclic));

  const orderedProperly = ROADMAPS.every((roadmap) => {
    const order = path(roadmap.modules);
    return roadmap.modules.every((id) => order.includes(id)) && order.every((id, i) => PREREQUISITES[id].every((p) => order.indexOf(p) < i));
  });
  check("each goal's path lists prerequisites first", orderedProperly);
  const depth = depths();
  check("map columns put each topic after what it needs", keys.every((id) => PREREQUISITES[id].every((p) => depth[p] < depth[id])));

  const nothing = Object.fromEntries(MODULES.map((m) => [m.id, { lessons: m.lessons.length, lessonsDone: 0, hasTopics: m.topics.length > 0, solved: 0 }]));
  const start = assess(nothing);
  check("a new student starts at arrays, with later topics waiting", start.arrays.status === "ready" && start.graphs.status === "locked" && start.foundations.status === "untracked", { arrays: start.arrays, graphs: start.graphs });
  const next = recommend(ROADMAPS[0].modules, start);
  check("recommendations never include a locked module", next.length > 0 && next.every((id) => start[id].missing.length === 0), next);

  const some = structuredClone(nothing);
  some.arrays.solved = 5;
  const later = assess(some);
  check("practising arrays opens what builds on it and is suggested first", later.sorting.status === "ready" && recommend(ROADMAPS[0].modules, later)[0] === "arrays", recommend(ROADMAPS[0].modules, later));

  check("score: lessons and practice count half each", score({ lessons: 2, lessonsDone: 1, hasTopics: true, solved: 10 }) === 0.75 && score({ lessons: 0, lessonsDone: 0, hasTopics: false, solved: 0 }) === null);
}

// ---- judged problems and company emphasis ----
{
  const seeded = [...readFileSync("src/seed-data.ts", "utf8").matchAll(/^    title: "([^"]+)"/gm)].map((m) => m[1]);
  const unmapped = seeded.filter((title) => !Object.hasOwn(JUDGED_MODULES, title));
  check(`all ${seeded.length} seeded problems are mapped to a module`, seeded.length > 0 && unmapped.length === 0, unmapped);
  check("judged problems name real modules", Object.values(JUDGED_MODULES).every((id) => id === null || MODULES.some((m) => m.id === id)));

  const ticks = [{ topics: ["Array"] }, { topics: ["String"] }];
  check("an accepted problem counts for its module, and for more than a tick",
    practicePoints("arrays", ["Array"], ticks, []) === 1 &&
    practicePoints("arrays", ["Array"], ticks, ["Maximum Element"]) === 1 + JUDGED_WORTH &&
    practicePoints("strings", ["String"], [], ["Maximum Element"]) === 0 && JUDGED_WORTH > 1);

  const modules = [{ id: "arrays", topics: ["Array"] }, { id: "graphs", topics: ["Graph"] }];
  const of = (arrays, graphs) => [...Array(arrays).fill({ topics: ["Array"] }), ...Array(graphs).fill({ topics: ["Graph"] })];
  const found = distinctive(of(20, 20), of(90, 10), modules);
  check("a company's emphasis is what it asks more than usual, not what it asks most",
    found.length === 1 && found[0].id === "graphs" && distinctive(of(5, 5), of(90, 10), modules).length === 0, found);
}

// ---- daily pick ----
{
  const items = Array.from({ length: 50 }, (_, i) => i);
  const days = Array.from({ length: 30 }, (_, i) => pickForDay(items, 20_000 + i));
  check("the daily pick is stable for a day and varies over days", pickForDay(items, 20_000) === days[0] && new Set(days).size > 20 && pickForDay([], 1) === null);
}

// ---- content ----
{
  const ids = ALL_CARDS.map((c) => c.id);
  check(`${ALL_CARDS.length} flashcards in ${DECKS.length} decks, ids unique, both sides filled`, new Set(ids).size === ids.length && ALL_CARDS.every((c) => c.front.trim() && c.back.trim()));

  const questionIds = PATTERN_QUESTIONS.map((q) => q.id);
  const perPattern = Object.keys(PATTERN_NAMES).map((n) => PATTERN_QUESTIONS.filter((q) => q.pattern === Number(n)).length);
  check(`${PATTERN_QUESTIONS.length} pattern questions, at least two for each of the 16 patterns`, new Set(questionIds).size === questionIds.length && perPattern.length === 16 && perPattern.every((n) => n >= 2) && PATTERN_QUESTIONS.every((q) => PATTERN_NAMES[q.pattern] && q.why));

  let valid = true;
  for (let i = 0; i < 200; i++) {
    const question = PATTERN_QUESTIONS[i % PATTERN_QUESTIONS.length];
    const choices = options(question);
    valid &&= choices.length === 4 && new Set(choices).size === 4 && choices.includes(question.pattern) && choices.every((c) => PATTERN_NAMES[c]);
  }
  check("each question offers four different choices including the answer", valid);

  const file = "public/data/patterns.json";
  if (existsSync(file)) {
    const imported = JSON.parse(readFileSync(file, "utf8")).map((p) => p.number).sort((a, b) => a - b);
    check("pattern numbers match the imported pattern list", imported.join() === Object.keys(PATTERN_NAMES).join(), imported);
  }
}

console.log(failures ? `${failures} check(s) failed.` : "All study checks passed.");
process.exitCode = failures ? 1 : 0;
