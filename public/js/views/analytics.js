// Where you are strong, where you are weak and what to work on next. The scores
// come from analytics/score.js; this only gathers what it needs and draws it.
import { h, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { analyse, WEAK_BELOW, STRONG_FROM } from "../analytics/score.js";
import { browserFacts, importanceOf } from "../analytics/facts.js";
import { MODULES } from "../lab/curriculum.js";
import { api, currentUser } from "../session.js";

const STATUS = {
  weak: ["Weak", "bad"],
  medium: ["Medium", "warn"],
  strong: ["Strong", "good"],
};

const MISTAKE_NAMES = {
  wrong_answer: "wrong answer",
  time_limit: "time limit",
  runtime_error: "runtime error",
};

const plural = (n, word) => `${number(n)} ${word}${n === 1 ? "" : "s"}`;

/** The facts behind a module's score, in words. */
function reasons(module) {
  const { counts, parts } = module;
  const out = [];
  if (counts.submissions) {
    out.push(`${counts.accepted} of ${plural(counts.attempted, "judge problem")} solved in ${plural(counts.submissions, "submission")}`);
    const mistakes = Object.entries(MISTAKE_NAMES)
      .filter(([kind]) => counts[kind])
      .map(([kind, name]) => `${counts[kind]} ${name}`);
    if (mistakes.length) out.push(mistakes.join(", "));
  }
  if (counts.marked) out.push(`${plural(counts.marked, "problem")} marked solved`);
  if (parts.concept !== null) out.push(`quiz ${Math.round(100 * parts.concept)}%`);
  if (parts.freshness !== null && parts.freshness < 1) out.push("not practised lately");
  return out.join(" · ");
}

function scoreRow(module) {
  const [label, tone] = STATUS[module.status];
  return h("li", { class: "score" },
    h("div", { class: "score-head" },
      h("span", { text: module.title }),
      h("b", { class: tone, text: `${label} · ${module.score}` })),
    h("div", { class: `score-bar ${module.status}`, role: "img", "aria-label": `${module.title}: score ${module.score} of 100, ${label}` },
      h("i", { vars: { "--value": `${Math.max(module.score, 2)}%` } })),
    h("small", { class: "muted", text: reasons(module) }));
}

function focusCard(module, place, ids) {
  const [label, tone] = STATUS[module.status];
  return h("section", { class: "frame pad" },
    h("h3", { text: `${place}. ${module.title}` }),
    h("p", null, h("b", { class: tone, text: `${label} · ${module.score}/100` })),
    h("p", { class: "muted", text: reasons(module) }),
    module.next.length
      ? [
          h("h4", { text: "Try next" }),
          h("ul", { class: "links" }, module.next.map((title) =>
            h("li", null, ids.has(title) ? h("a", { href: `#/arena/${ids.get(title)}`, text: title }) : h("span", { text: title })))),
        ]
      : h("p", { class: "muted", text: "You have solved all the judge problems here." }));
}

export async function analyticsPage(_params, ctx) {
  const [{ problems, bySlug }, , judged, user] = await Promise.all([
    data.catalog(),
    data.companies(), // fills in how many companies ask each problem
    data.arenaProblems().catch(() => []),
    currentUser(),
  ]);
  let stats = [];
  let failed = "";
  if (user) {
    try {
      stats = await api("/submissions/stats");
    } catch (error) {
      failed = error.message;
    }
  }
  const ids = new Map(judged.map((p) => [p.title, p.id]));
  const importance = importanceOf(problems);
  const body = h("div", { class: "analytics" });

  function draw() {
    const { modules, focus, summary } = analyse({ modules: MODULES, stats, importance, ...browserFacts(bySlug) });
    const byId = new Map(modules.map((m) => [m.id, m]));
    const known = modules.filter((m) => m.status !== "unknown").sort((a, b) => a.score - b.score);
    const started = modules.filter((m) => m.status === "unknown" && m.evidence > 0);
    const untouched = modules.filter((m) => m.status === "unknown" && !m.evidence);

    body.replaceChildren(...[
      !user && h("p", { class: "notice" },
        h("a", { href: "#/account", text: "Sign in" }),
        " to include your judge submissions. Until then only what this browser remembers is counted."),
      failed && h("p", { class: "notice", text: `Your submissions could not be loaded: ${failed}` }),
      user && !failed && h("p", { class: "muted", text: `${plural(summary.submissions, "submission")} · ${summary.accepted} of ${plural(summary.attempted, "problem")} solved · ${summary.firstTry} at the first try` }),

      h("h2", { class: "analytics-title", text: "Where to work harder" }),
      focus.length
        ? h("div", { class: "focus" }, focus.map((id, i) => focusCard(byId.get(id), i + 1, ids)))
        : h("p", { class: "muted", text: known.length
            ? "No weak or medium topic right now. Try a new one."
            : "Not enough activity yet. Solve a few problems, mark some solved or take a lesson quiz." }),

      h("div", { class: "frame pad" },
        h("h3", { text: "Topic strength" }),
        h("p", { class: "muted", text: `Weakest first. Below ${WEAK_BELOW} is weak, ${STRONG_FROM} and above is strong.` }),
        known.length
          ? h("ul", { class: "scores" }, known.map(scoreRow))
          : h("p", { class: "muted", text: "No topic has enough activity to be scored yet." })),

      (started.length || untouched.length) && h("div", { class: "frame pad" },
        h("h3", { text: "Not enough data yet" }),
        started.length > 0 && h("p", null, "Started: ", started.map((m) => m.title).join(", ")),
        untouched.length > 0 && h("p", { class: "muted", text: `Not tried: ${untouched.map((m) => m.title).join(", ")}` })),
    ].filter(Boolean));
  }

  draw();
  ctx.onCleanup(store.onChange(draw));

  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null,
        h("h1", { class: "page-title", text: "Analytics" }),
        h("p", { text: "Your weak and strong topics, worked out from your submissions, solved marks and quizzes." })),
      h("a", { class: "btn ghost small", href: "#/dashboard", text: "Back to progress" })),
    body);
}
