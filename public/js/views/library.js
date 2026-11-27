// The pages that browse questions: all problems, a category, patterns,
// companies and one company.
import { h, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { CATEGORIES, inCategory } from "../categories.js";
import { MODULES, moduleById } from "../lab/curriculum.js";
import { distinctive } from "../study/graph.js";
import {
  badge, companyCard, difficultySplit, meter, patternExplorer, problemExplorer, solvedCount,
} from "../components.js";

function page(title, text, ...children) {
  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null, h("h1", { class: "page-title", text: title }), text && h("p", { text }))),
    ...children);
}

const progressFor = (ctx, problems) => {
  const box = h("div", { class: "frame pad" });
  const draw = () => box.replaceChildren(difficultySplit(problems), meter(solvedCount(problems), problems.length));
  draw();
  ctx.onCleanup(store.onChange(draw));
  return box;
};

export async function problems(params, ctx) {
  const [{ problems: all }] = await Promise.all([data.catalog(), data.companies()]);
  return page("All problems", "Every problem in the imported data. Titles open on LeetCode.",
    problemExplorer(ctx, { problems: all, status: params.status ?? "all", topic: params.topic ?? "all" }));
}

export async function category(params, ctx) {
  const chosen = CATEGORIES.find((c) => c.id === params.id);
  if (!chosen) throw new Error("There is no such category.");
  const [{ problems: all }] = await Promise.all([data.catalog(), data.companies()]);
  const own = inCategory(all, chosen);
  return page(chosen.name, `${chosen.blurb} Topics included: ${chosen.topics.join(", ")}.`,
    h("a", { class: "back", href: "#/practice", text: "← Practice" }),
    progressFor(ctx, own),
    h("h4", { text: "Questions" }),
    problemExplorer(ctx, { problems: own }));
}

export async function patterns(params, ctx) {
  const [{ bySlug }, list] = await Promise.all([data.catalog(), data.patterns(), data.companies()]);
  return page("Master the patterns", "Sixteen patterns, each with a short guide and practice problems.",
    patternExplorer(ctx, list, bySlug, Number(params.id) || 1));
}

export async function companies(_params, ctx) {
  const list = await data.companies();
  const bySize = [...list].sort((a, b) => b.problems.length - a.problems.length);
  const byName = [...list].sort((a, b) => a.name.localeCompare(b.name));
  const STEP = 24;
  let shown = STEP;

  const search = h("input", { type: "search", placeholder: "Search companies", "aria-label": "Search companies" });
  const sort = h("select", { "aria-label": "Sort companies" },
    h("option", { value: "size", text: "Most questions" }), h("option", { value: "name", text: "Name A-Z" }));
  const count = h("p", { class: "count", role: "status" });
  const grid = h("div", { class: "companies" });
  const more = h("button", { type: "button", class: "btn ghost small", text: "Show more" });

  function render() {
    const text = search.value.trim().toLowerCase();
    const found = (sort.value === "size" ? bySize : byName).filter((c) => c.name.toLowerCase().includes(text));
    count.textContent = `${number(found.length)} of ${number(list.length)} companies`;
    grid.replaceChildren(...found.slice(0, shown).map(companyCard));
    if (!found.length) grid.replaceChildren(h("p", { class: "empty", text: "No company matches that name." }));
    more.hidden = found.length <= shown;
  }
  const reset = () => { shown = STEP; render(); };
  search.addEventListener("input", reset);
  sort.addEventListener("change", reset);
  more.addEventListener("click", () => { shown += STEP; render(); });
  ctx.onCleanup(store.onChange(render));
  render();

  return page("Prepare for the big leagues", "Company question lists from the public dataset. They show what has been reported, not what you will be asked.",
    h("div", { class: "filters" }, search, sort), count, grid, h("div", { class: "more" }, more));
}

const PERIODS = [
  ["all", "All time"],
  ["d30", "Last 30 days"],
  ["d90", "Last 3 months"],
  ["d180", "Last 6 months"],
  ["older", "Older than 6 months"],
];

/** What this company's list has more of than usual, if the list is big enough. */
function emphasis(own, all) {
  const found = distinctive(own, all, MODULES);
  if (!found.length) return null;
  const percent = (share) => `${Math.round(share * 100)}%`;
  return h("div", { class: "frame pad" },
    h("h4", { text: "Asked more than usual here" }),
    h("ul", { class: "links" },
      found.map((m) =>
        h("li", null,
          h("a", { href: `#/problems?topic=${encodeURIComponent(moduleById(m.id).topics[0])}`, text: moduleById(m.id).title }),
          h("span", { text: `${percent(m.share)} here, ${percent(m.overall)} of all problems` })))));
}

export async function company(params, ctx) {
  const [info, , { problems: all }] = await Promise.all([data.company(params.id), data.companies(), data.catalog()]);
  const available = PERIODS.filter(([key]) => info.periods[key]?.length);
  const everything = [...new Set(Object.values(info.periods).flat().map(([problem]) => problem))];

  const view = (key) => {
    const entries = info.periods[key];
    return [entries.map(([problem]) => problem), new Map(entries)];
  };
  const [first, frequency] = view(available[0][0]);
  const explorer = problemExplorer(ctx, { problems: first, frequency });

  const period = h("select", { "aria-label": "Time period" },
    available.map(([key, label]) => h("option", { value: key, text: `${label} (${info.periods[key].length})` })));
  period.addEventListener("change", () => explorer.setProblems(...view(period.value)));

  return h("div", { class: "section page" },
    h("a", { class: "back", href: "#/companies", text: "← All companies" }),
    h("div", { class: "section-head" },
      badge(info.name),
      h("div", null,
        h("h1", { class: "page-title", text: info.name }),
        h("p", { text: `${number(everything.length)} questions. Periods and frequency scores are the dataset's own.` }))),
    progressFor(ctx, everything),
    emphasis(everything, all),
    h("div", { class: "filters" }, h("h4", { text: "Time period" }), period),
    explorer);
}
