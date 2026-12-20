// Checks how progress from two browsers is combined. Needs no server or Docker.
import { mergeProgress } from "../public/js/progress-merge.js";

let failures = 0;
function check(name, passed, detail) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

const blank = { solved: {}, bookmarks: {}, arena: {}, arenaTitles: {}, lessons: {}, days: {}, last: null, review: {}, newCards: {}, patterns: {}, goal: "beginner", daily: null };
const make = (changes) => ({ ...blank, ...changes });

const merged = mergeProgress(
  make({ solved: { a: 200, b: 500 }, bookmarks: { x: 1 }, arena: { 3: 900 }, arenaTitles: { 3: "Three" }, days: { "2026-06-01": true } }),
  make({ solved: { b: 100, c: 300 }, bookmarks: { y: 2 }, arena: { 4: 800 }, arenaTitles: { 4: "Four" }, days: { "2026-06-02": true } }),
);
check("solved problems from both sides are kept", ["a", "b", "c"].every((k) => k in merged.solved));
check("a problem solved on both keeps the earlier time", merged.solved.b === 100, merged.solved);
check("bookmarks from both sides are kept", "x" in merged.bookmarks && "y" in merged.bookmarks);
check("judged solves and their titles from both sides are kept", merged.arena[3] === 900 && merged.arena[4] === 800 && merged.arenaTitles[3] === "Three" && merged.arenaTitles[4] === "Four");
check("study days from both sides are kept", Object.keys(merged.days).length === 2);

const lessons = mergeProgress(
  make({ lessons: { bfs: { opened: 50, firstOpened: 10, visualized: 40, quiz: 0.6, quizzed: 45 }, dfs: { opened: 5 } } }),
  make({ lessons: { bfs: { opened: 90, firstOpened: 20, quiz: 1, quizzed: 80, position: { step: 3 } }, heap: { opened: 7 } } }),
).lessons;
check("lessons on one side only are kept", Boolean(lessons.dfs && lessons.heap));
check("the best quiz score wins", lessons.bfs.quiz === 1, lessons.bfs);
check("finishing the visualization on either side counts", lessons.bfs.visualized === 40, lessons.bfs);
check("the earliest first visit is kept", lessons.bfs.firstOpened === 10, lessons.bfs);
check("the resume position of the later visit is kept", lessons.bfs.position?.step === 3 && lessons.bfs.opened === 90, lessons.bfs);

const cards = mergeProgress(
  make({ review: { "card:1": { reps: 4, interval: 10, ease: 2.5, due: 20, lapses: 0 }, "card:2": { reps: 1, interval: 1, ease: 2.5, due: 5, lapses: 0 } } }),
  make({ review: { "card:1": { reps: 2, interval: 3, ease: 2.4, due: 8, lapses: 0 }, "card:3": { reps: 1, interval: 1, ease: 2.5, due: 6, lapses: 0 } } }),
).review;
check("the more reviewed card wins", cards["card:1"].reps === 4, cards);
check("cards on one side only are kept", Boolean(cards["card:2"] && cards["card:3"]));

const stats = mergeProgress(
  make({ patterns: { 1: { right: 5, wrong: 1 } }, newCards: { "2026-06-01": 3 } }),
  make({ patterns: { 1: { right: 3, wrong: 4 }, 2: { right: 1, wrong: 0 } }, newCards: { "2026-06-01": 5 } }),
);
check("pattern counts are not added twice", stats.patterns[1].right === 5 && stats.patterns[1].wrong === 4 && stats.patterns[2].right === 1, stats.patterns);
check("new cards of a day keep the larger count", stats.newCards["2026-06-01"] === 5, stats.newCards);

check("an unchanged goal does not override a chosen one", mergeProgress(make({}), make({ goal: "interview" })).goal === "interview");
check("a chosen goal wins", mergeProgress(make({ goal: "contest" }), make({ goal: "interview" })).goal === "contest");
check("last lesson is the one opened later", mergeProgress(
  make({ last: "a", lessons: { a: { opened: 1 } } }),
  make({ last: "b", lessons: { b: { opened: 2 } } }),
).last === "b");

const same = mergeProgress(merged, merged);
check("merging the same progress changes nothing", JSON.stringify(same) === JSON.stringify(merged));
check("nothing saved yet leaves this browser's progress", JSON.stringify(mergeProgress(merged, null)) === JSON.stringify(merged));

if (failures) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll progress checks passed");
