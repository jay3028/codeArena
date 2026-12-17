// The top of the progress page: headline numbers, the weekly chart and the mix
// of mistakes. Drawn from the judge's submissions, so a signed-out visitor is
// asked to sign in instead.
import { h, svg, number } from "../dom.js";
import * as store from "../store.js";
import { analyse } from "../analytics/score.js";
import { browserFacts, importanceOf } from "../analytics/facts.js";
import { mistakeBreakdown, streak, weeklyTrend } from "../analytics/trend.js";
import { MODULES } from "../lab/curriculum.js";
import { api, currentUser } from "../session.js";

const MISTAKE_NAMES = {
  wrong_answer: "Wrong answer",
  time_limit: "Time limit exceeded",
  runtime_error: "Runtime error",
  compile_error: "Compilation error",
};

const card = (label, value, note, link) =>
  h("div", { class: "frame pad stat" },
    h("span", { class: "stat-label", text: label }),
    h("b", { class: "stat-value", text: value }),
    link ? h("a", { href: link, text: note }) : h("small", { class: "muted", text: note }));

const dateLabel = (time) => new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Stacked bars: judged submissions each week, the accepted ones in green. */
function weeklyChart(weeks) {
  const top = Math.max(4, ...weeks.map((w) => w.submissions));
  const width = 600;
  const height = 180;
  const slot = width / weeks.length;
  const bars = weeks.map((week, i) => {
    const x = i * slot + slot * 0.15;
    const barWidth = slot * 0.7;
    const total = (week.submissions / top) * height;
    const good = (week.accepted / top) * height;
    return svg("g", null,
      svg("title", null, `Week of ${dateLabel(week.start)}: ${week.accepted} accepted of ${week.submissions} submissions`),
      week.submissions > week.accepted && svg("rect", { class: "bar-miss", x, y: height - total, width: barWidth, height: total - good }),
      week.accepted > 0 && svg("rect", { class: "bar-good", x, y: height - good, width: barWidth, height: good }),
      svg("text", { x: x + barWidth / 2, y: height + 16, "text-anchor": "middle" }, i % 2 === 0 || weeks.length < 7 ? dateLabel(week.start) : ""));
  });
  const all = weeks.reduce((sum, w) => sum + w.submissions, 0);
  const accepted = weeks.reduce((sum, w) => sum + w.accepted, 0);
  return svg("svg", {
    class: "chart", viewBox: `0 0 ${width} ${height + 24}`, role: "img",
    "aria-label": `Judged submissions per week over the last ${weeks.length} weeks: ${accepted} accepted of ${all}.`,
  }, bars);
}

function mistakesPanel(mistakes, signedIn) {
  const items = mistakeBreakdown(mistakes);
  if (!items.length) return h("p", { class: "muted", text: signedIn ? "No mistakes yet. Mistakes from judged submissions show up here." : "Sign in to see your mistakes." });
  // Typing slips are not the lesson; advise on the most common real mistake.
  const main = items.find((m) => m.kind !== "compile_error") ?? items[0];
  return h("div", null,
    h("ul", { class: "mistakes" }, items.map((m) =>
      h("li", null,
        h("span", null, h("em", { text: MISTAKE_NAMES[m.kind] }), h("b", { text: `${number(m.count)} · ${Math.round(100 * m.share)}%` })),
        h("div", { class: "score-bar warn", "aria-hidden": "true" }, h("i", { vars: { "--value": `${Math.max(m.share * 100, 2)}%` } }))))),
    h("p", { class: "advice" }, h("b", { text: `${MISTAKE_NAMES[main.kind]} is your most common. ` }), main.advice));
}

const panel = (title, size, ...children) =>
  h("div", { class: `frame pad ${size}` }, h("h3", { text: title }), ...children);

/**
 * The panels for the top of the progress page. `problems` and `bySlug` are the
 * question data; `daysStudied` the days with any activity in this browser.
 */
export async function performancePanels({ problems, bySlug, daysStudied }) {
  const user = await currentUser();
  let stats = [];
  let activity = [];
  let failed = "";
  if (user) {
    try {
      [stats, activity] = await Promise.all([api("/submissions/stats"), api("/submissions/activity")]);
    } catch (error) {
      failed = error.message;
    }
  }

  const result = analyse({ modules: MODULES, stats, importance: importanceOf(problems), ...browserFacts(bySlug) });
  const { summary, mistakes } = result;
  const weakest = result.modules.find((m) => m.id === result.focus[0]);
  const days = new Set([...daysStudied, ...activity.map((a) => store.dayOf(Date.parse(a.at)))]);
  const marked = store.solved().filter(([slug]) => bySlug.has(slug)).length;

  const signIn = h("p", { class: "notice" },
    h("a", { href: "#/account", text: "Sign in" }), " to see your judge accuracy, weekly chart and mistakes.");
  const note = !user ? signIn : failed ? h("p", { class: "notice", text: `Your submissions could not be loaded: ${failed}` }) : null;

  const cards = h("div", { class: "stats" },
    card("Solved", number(marked + summary.accepted), `${number(marked)} marked · ${number(summary.accepted)} by the judge`),
    card("First-try rate", summary.accepted ? `${Math.round((100 * summary.firstTry) / summary.accepted)}%` : "–",
      summary.accepted ? `${summary.firstTry} of ${summary.accepted} judge problems` : "Solve a judge problem to see it"),
    card("Streak", `${streak(days)} ${streak(days) === 1 ? "day" : "days"}`, "Days in a row with any activity"),
    weakest
      ? card("Weakest topic", weakest.title, `Score ${weakest.score}/100 · see why`, "#/analytics")
      : card("Weakest topic", "–", "Not enough data yet", "#/analytics"));

  const weeks = weeklyTrend(activity);
  const hasWeeks = weeks.some((w) => w.submissions);
  return [
    note && h("div", null, note),
    cards,
    panel("Judged submissions per week", "half",
      hasWeeks
        ? [weeklyChart(weeks), h("p", { class: "muted legend" }, h("i", { class: "key good" }), "Accepted ", h("i", { class: "key miss" }), "Not accepted")]
        : h("p", { class: "muted", text: user ? "No judged submissions in the last 12 weeks." : "Sign in to see your weeks." })),
    panel("Your mistakes", "half", mistakesPanel(mistakes, Boolean(user))),
  ].filter(Boolean);
}
