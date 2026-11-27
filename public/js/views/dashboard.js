// Progress, worked out from what this browser has marked as solved.
import { h, svg, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { CATEGORIES, inCategory } from "../categories.js";
import { difficultyCounts, level, meter, solvedCount } from "../components.js";
import { LESSONS, lessonById, moduleById } from "../lab/curriculum.js";
import { PATTERN_NAMES } from "../study/pattern-questions.js";
import { dueCards, dueRevisions, goalRoadmap, recommendations } from "../study/progress.js";

const panel = (title, size, ...children) =>
  h("div", { class: `frame pad ${size}` }, h("h3", { text: title }), ...children);

function ring(label, tone, done, total) {
  const length = 2 * Math.PI * 42;
  const part = total ? done / total : 0;
  // A started ring is always visible.
  const arc = done ? Math.max(part * length, 4) : 0;
  return h("div", null,
    svg("svg", { viewBox: "0 0 100 100", role: "img", "aria-label": `${label}: ${done} of ${total} solved` },
      svg("circle", { class: "track", cx: 50, cy: 50, r: 42, fill: "none", "stroke-width": 8 }),
      arc > 0 && svg("circle", { class: tone, cx: 50, cy: 50, r: 42, fill: "none", "stroke-width": 8, "stroke-linecap": "round", "stroke-dasharray": `${arc} ${length}`, transform: "rotate(-90 50 50)" }),
      svg("text", { x: 50, y: 55, "text-anchor": "middle" }, number(done))),
    h("span", { text: label }),
    h("span", { text: `of ${number(total)}` }));
}

const rank = (company) => {
  const i = data.FEATURED.indexOf(company.id);
  return i < 0 ? data.FEATURED.length : i;
};

const DAYS = 7 * 12;

function activity(times) {
  const perDay = new Map();
  for (const time of times) {
    const day = store.dayOf(time);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const today = new Date();
  today.setHours(12, 0, 0, 0); // noon, so adding days survives clock changes
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };

  // Whole weeks as columns, ending with the current one.
  const total = DAYS - 7 + today.getDay() + 1;
  const cells = Array.from({ length: total }, (_, i) => {
    const date = daysAgo(total - 1 - i);
    const n = perDay.get(store.dayOf(date)) ?? 0;
    const shade = n === 0 ? "" : n === 1 ? "l1" : n <= 3 ? "l2" : n <= 6 ? "l3" : "l4";
    return h("i", { class: shade, title: `${date.toDateString()}: ${n} solved` });
  });

  // A streak may still be alive if nothing has been solved yet today.
  const streak = streakOf(new Set(perDay.keys()));
  const recent = Array.from({ length: 30 }, (_, n) => perDay.get(store.dayOf(daysAgo(n))) ?? 0)
    .reduce((a, b) => a + b, 0);

  return [
    h("p", { class: "muted", text: `${number(recent)} solved in the last 30 days · current streak ${streak} ${streak === 1 ? "day" : "days"}` }),
    h("div", { class: "heat", role: "img", "aria-label": `Problems solved per day over the last 12 weeks. ${recent} in the last 30 days.` }, cells),
    h("div", { class: "heat-key" }, "Less", ["", "l1", "l2", "l3", "l4"].map((c) => h("i", { class: c })), "More"),
  ];
}

/** Consecutive days ending today, or yesterday if today is still empty. */
function streakOf(days) {
  const ago = (n) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return store.dayOf(d);
  };
  let streak = 0;
  for (let n = days.has(ago(0)) ? 0 : 1; days.has(ago(n)); n++) streak++;
  return streak;
}

function learning() {
  const studied = LESSONS.filter((l) => store.lesson(l.id).opened);
  const quizzed = LESSONS.filter((l) => store.lesson(l.id).quiz !== undefined);
  const weak = quizzed.filter((l) => store.lesson(l.id).quiz < store.PASS_MARK);
  const average = quizzed.length
    ? Math.round((100 * quizzed.reduce((sum, l) => sum + store.lesson(l.id).quiz, 0)) / quizzed.length)
    : null;
  const resume = lessonById(store.lastLesson());
  const days = streakOf(new Set(store.studyDays()));

  return panel("Learning", "",
    h("div", { class: "bars" },
      meter(studied.length, LESSONS.length, "Algorithms studied"),
      meter(LESSONS.filter((l) => store.lesson(l.id).visualized).length, LESSONS.length, "Visualizations completed"),
      meter(LESSONS.filter((l) => store.isLessonDone(l.id)).length, LESSONS.length, "Lessons completed")),
    h("p", { class: "muted", text: `Quiz average: ${average === null ? "no quiz taken yet" : `${average}%`} · learning streak ${days} ${days === 1 ? "day" : "days"}` }),
    weak.length
      ? h("p", null, "Weak topics: ", weak.map((l, i) => [i ? ", " : "", h("a", { href: `#/learn/${l.id}`, text: l.title })]))
      : null,
    h("p", null, h("a", { class: "btn small", href: resume ? `#/learn/${resume.id}` : "#/learn", text: resume ? `Resume ${resume.title}` : "Start learning" })));
}

function advice(bySlug) {
  const next = recommendations(bySlug, 3);
  const lowPatterns = Object.entries(store.patternStats())
    .map(([n, s]) => ({ n, accuracy: s.right / (s.right + s.wrong), asked: s.right + s.wrong }))
    .filter((p) => p.accuracy < 0.6)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);
  const items = [
    ...next.map((id) => [`Study ${moduleById(id).title}`, "#/study/plan", `next on your ${goalRoadmap().title} goal`]),
    ...lowPatterns.map((p) => [`Revisit ${PATTERN_NAMES[p.n]}`, `#/patterns/${p.n}`, `${Math.round(p.accuracy * 100)}% in pattern practice (${p.asked} asked)`]),
  ];
  const revisions = dueRevisions().length;
  const cards = dueCards().length;
  if (revisions) items.push([`Revise ${revisions} item(s)`, "#/study/revise", "due today"]);
  if (cards) items.push([`${cards} flashcard(s)`, "#/study/flashcards", "due today"]);

  return panel("Recommended next", "",
    items.length
      ? h("ul", { class: "links" }, items.map(([title, href, why]) => h("li", null, h("a", { href, text: title }), h("span", { text: why }))))
      : h("p", { class: "muted", text: "Nothing to suggest right now." }));
}

function linkList(entries, bySlug, empty) {
  const known = entries.filter(([slug]) => bySlug.has(slug));
  if (!known.length) return h("p", { class: "muted", text: empty });
  return h("ul", { class: "links" },
    known.slice(0, 8).map(([slug, time]) => {
      const problem = bySlug.get(slug);
      return h("li", null,
        h("a", { href: data.leetcodeUrl(slug), target: "_blank", rel: "noopener", text: problem.title }),
        h("span", null, level(problem.difficulty), ` · ${store.dayOf(time)}`));
    }));
}

/** The dashboard grid. `compact` is the shorter version on the home page. */
export async function dashboard(ctx, loaded, { compact = false } = {}) {
  const { problems, bySlug, companies } = loaded;
  const arenaTotal = await data.arenaProblems().then((list) => list.length, () => null);
  const grid = h("div", { class: "dash" });

  function draw() {
    const solved = store.solved().filter(([slug]) => bySlug.has(slug));
    const done = difficultyCounts(solved.map(([slug]) => bySlug.get(slug)));
    const all = difficultyCounts(problems);
    const arena = store.arenaSolved();

    const byCompany = companies
      .map((c) => ({ company: c, done: solvedCount(c.problems) }))
      .filter((c) => c.done)
      // Most solved first; between equals, the well-known and then the larger.
      .sort((a, b) => b.done - a.done || rank(a.company) - rank(b.company) || b.company.problems.length - a.company.problems.length)
      .slice(0, compact ? 4 : 10);

    const total = panel("Total solved", "third",
      h("div", { class: "big" }, number(solved.length), h("small", { text: ` / ${number(problems.length)}` })),
      h("p", { class: "muted", text: "LeetCode problems you have marked as solved." }),
      arenaTotal !== null &&
        meter(Math.min(arena.length, arenaTotal), arenaTotal, "Accepted by the local judge"));

    const levels = panel("By difficulty", "third",
      h("div", { class: "rings" },
        ring("Easy", "easy", done.E, all.E),
        ring("Medium", "medium", done.M, all.M),
        ring("Hard", "hard", done.H, all.H)));

    const companyPanel = panel("Company preparation", "third",
      byCompany.length
        ? h("div", { class: "stack" },
            byCompany.map(({ company, done: n }) =>
              h("a", { href: `#/company/${company.id}` }, meter(n, company.problems.length, company.name))))
        : h("p", { class: "muted", text: "Mark a problem as solved to see which companies you are preparing for." }));

    const days = panel("Daily activity", compact ? "" : "half", activity(solved.map(([, time]) => time)));
    if (compact) {
      grid.replaceChildren(total, levels, companyPanel, days);
      return;
    }

    const topics = panel("Topic progress", "",
      h("div", { class: "bars" },
        CATEGORIES.map((category) => {
          const own = inCategory(problems, category);
          return meter(solvedCount(own), own.length, category.name);
        })));

    const marks = store.bookmarks();
    grid.replaceChildren(
      total, levels, companyPanel, days,
      panel("Recently solved", "half", linkList(solved, bySlug, "Nothing solved yet.")),
      advice(bySlug),
      topics,
      learning(),
      panel("Bookmarked problems", "",
        linkList(marks, bySlug, "No bookmarks yet. Use the star beside a problem."),
        marks.length > 8 && h("p", null, h("a", { href: "#/problems?status=bookmarked", text: `See all ${marks.length} bookmarks` }))));
  }

  draw();
  ctx.onCleanup(store.onChange(draw));
  return grid;
}

export async function dashboardPage(_params, ctx) {
  const [{ problems, bySlug }, companies] = await Promise.all([data.catalog(), data.companies()]);
  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null,
        h("h1", { class: "page-title", text: "Track your progress" }),
        h("p", { text: "Saved in this browser only. Clearing site data erases it." }))),
    await dashboard(ctx, { problems, bySlug, companies }));
}
