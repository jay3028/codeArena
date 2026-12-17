// Checks how weak and strong topics are worked out. Needs no server or Docker.
import { accuracyOf, analyse, freshnessOf, ENOUGH_EVIDENCE } from "../public/js/analytics/score.js";
import { mistakeBreakdown, streak, weekStart, weeklyTrend } from "../public/js/analytics/trend.js";
import { JUDGED } from "../public/js/study/judged.js";
import { MODULES } from "../public/js/lab/curriculum.js";

let failures = 0;
function check(name, passed, detail) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

const now = Date.UTC(2026, 5, 10);
const daysAgo = (n) => now - n * 86_400_000;

/** One problem's row as the API returns it. `verdicts` in order, e.g. "WWA". */
function row(title, verdicts, at = now) {
  const count = (letter) => [...verdicts].filter((v) => v === letter).length;
  const graded = [...verdicts].filter((v) => v !== "C");
  const first = graded.indexOf("A");
  return {
    title,
    attempts: graded.length,
    attempts_to_accept: first < 0 ? null : first + 1,
    wrong_answer: count("W"),
    time_limit: count("T"),
    runtime_error: count("R"),
    compile_error: count("C"),
    last_at: new Date(at).toISOString(),
  };
}

const titles = (id) => JUDGED.filter(([, module]) => module === id).map(([title]) => title);
const run = (input) => analyse({ modules: MODULES, now, ...input });
const of = (result, id) => result.modules.find((m) => m.id === id);

{
  const empty = run({});
  check("with no activity every topic is unknown and nothing is advised", empty.modules.length === MODULES.length && empty.modules.every((m) => m.status === "unknown" && m.score === null) && empty.focus.length === 0);
}

{
  check("fewer tries before acceptance score higher", accuracyOf(row("x", "A")) === 1 && accuracyOf(row("x", "WA")) === 0.8 && accuracyOf(row("x", "WWWWA")) === 0.5 && accuracyOf(row("x", "WW")) === 0);
  check("a compilation error is not counted as a try", accuracyOf(row("x", "CCA")) === 1);
  check("practice stays fresh for two weeks and is stale at three months", freshnessOf(daysAgo(14), now) === 1 && freshnessOf(daysAgo(52), now) === 0.5 && freshnessOf(daysAgo(120), now) === 0);
}

{
  const [a, b, c] = titles("arrays");
  const good = run({ stats: [a, b, c].map((t) => row(t, "A")) });
  check("three first-try solves make a topic strong", of(good, "arrays").status === "strong", of(good, "arrays"));

  const bad = run({ stats: [row(a, "WWW")] });
  check("repeated failures make a topic weak", of(bad, "arrays").status === "weak", of(bad, "arrays"));
  check("a weak topic is advised, with its easy problems next", bad.focus[0] === "arrays" && of(bad, "arrays").next.length === 3, of(bad, "arrays"));
  check("a solved problem is not suggested again", !of(good, "arrays").next.includes(a));

  const little = run({ stats: [row(a, "W".repeat(ENOUGH_EVIDENCE - 1))] });
  check("too little activity is unknown, not weak", of(little, "arrays").status === "unknown" && little.focus.length === 0, of(little, "arrays"));

  const old = run({ stats: [a, b, c].map((t) => row(t, "A", daysAgo(100))) });
  check("old practice scores lower", of(old, "arrays").score < of(good, "arrays").score);

  const slips = run({ stats: [row(a, "CCCC")] });
  check("compilation errors alone say nothing about a topic", of(slips, "arrays").status === "unknown" && slips.summary.submissions === 4 && slips.summary.attempted === 0, slips.summary);
}

{
  const marked = Array.from({ length: 4 }, () => ({ topics: ["Array"], difficulty: "M", time: now }));
  const result = run({ marked });
  check("ticked problems count without any submission", of(result, "arrays").status !== "unknown" && of(result, "arrays").parts.accuracy === null, of(result, "arrays"));

  const lesson = MODULES.find((m) => m.lessons.length);
  const quizzed = (score) => of(run({ marked: [{ topics: lesson.topics, difficulty: "E", time: now }], quizzes: { [lesson.lessons[0].id]: { score, time: now } } }), lesson.id);
  check("a better quiz raises the score", quizzed(1).score > quizzed(0.2).score, [quizzed(1), quizzed(0.2)]);
}

{
  const stats = [row(titles("arrays")[0], "WWW"), row(titles("strings")[0], "WWW")];
  const plain = run({ stats, importance: { strings: 1 } });
  check("between equally weak topics, the one companies ask more comes first", plain.focus[0] === "strings" && plain.focus[1] === "arrays", plain.focus);
  check("mistakes and first tries are totalled", plain.mistakes.wrong_answer === 6 && plain.summary.firstTry === 0 && plain.summary.submissions === 6, plain);
}

// ---- weekly trend, mistakes and streaks ----
{
  const wednesday = new Date(2026, 5, 10, 15).getTime(); // 10 June 2026
  const monday = weekStart(wednesday);
  check("a week starts on Monday at local midnight", new Date(monday).getDay() === 1 && new Date(monday).getHours() === 0 && new Date(monday).getDate() === 8, new Date(monday));

  const at = (day, hour = 12) => new Date(2026, 5, day, hour).toISOString();
  const trend = weeklyTrend([
    { at: at(8, 0), verdict: "ACCEPTED" }, // Monday morning: this week
    { at: at(9), verdict: "WRONG_ANSWER" },
    { at: at(10), verdict: "COMPILATION_ERROR" }, // not counted
    { at: at(7, 23), verdict: "ACCEPTED" }, // Sunday night: last week
    { at: new Date(2026, 2, 1).toISOString(), verdict: "ACCEPTED" }, // long before the 12 weeks
  ], wednesday);
  const [last, current] = [trend.at(-2), trend.at(-1)];
  check("there are 12 weeks, oldest first, ending with this one", trend.length === 12 && trend.every((w, i) => !i || w.start > trend[i - 1].start) && current.start === monday);
  check("submissions fall in their own week", current.submissions === 2 && current.accepted === 1 && last.submissions === 1 && last.accepted === 1, trend.slice(-2));
  check("older and uncompiled submissions are left out", trend.reduce((n, w) => n + w.submissions, 0) === 3);

  const mix = mistakeBreakdown({ wrong_answer: 6, time_limit: 3, runtime_error: 0, compile_error: 1 });
  check("mistakes come most common first, with shares and no empty ones", mix.map((m) => m.kind).join() === "wrong_answer,time_limit,compile_error" && mix[0].share === 0.6, mix);
  check("no mistakes, no breakdown", mistakeBreakdown({}).length === 0);

  const day = (n) => {
    const d = new Date(2026, 5, 10, 12);
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const now = new Date(2026, 5, 10, 9);
  check("a streak counts back from today", streak(new Set([day(0), day(1), day(2), day(4)]), now) === 3);
  check("a streak is still alive if today is empty", streak(new Set([day(1), day(2)]), now) === 2);
  check("a streak is broken by a missed day", streak(new Set([day(2), day(3)]), now) === 0);
}

console.log(failures === 0 ? "All analytics checks passed." : `${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
