// Everything to practise on, in one place.
import { h, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { CATEGORIES, inCategory } from "../categories.js";
import { LEVEL_NAMES, syncJudged } from "../study/progress.js";

const card = (href, title, text, action) =>
  h("a", { class: "frame glow pad", href },
    h("h3", { text: title }), h("p", { class: "muted", text }), h("span", { class: "btn ghost small", text: action }));

export async function practice(_params, ctx) {
  const judged = await syncJudged();
  // The question lists need imported data; the judge and the drill do not.
  const catalog = await data.catalog().catch(() => null);
  const select = (label, options) =>
    h("select", { "aria-label": label }, options.map(([value, text]) => h("option", { value, text })));
  const search = h("input", { type: "search", placeholder: "Search by title", "aria-label": "Search judged problems" });
  const topic = select("Topic", [["", "All topics"], ...[...new Set(judged.map((p) => p.topic))].map((t) => [t, t])]);
  const level = select("Difficulty", [["", "Any difficulty"], ["E", "Easy"], ["M", "Medium"], ["H", "Hard"]]);
  const status = select("Status", [["", "Any status"], ["solved", "Solved"], ["unsolved", "Unsolved"]]);
  const count = h("p", { class: "count", role: "status" });
  const list = h("ul", { class: "links judged-list" });

  function render() {
    const wanted = search.value.trim().toLowerCase();
    const found = judged.filter((p) =>
      (!wanted || p.title.toLowerCase().includes(wanted)) &&
      (!topic.value || p.topic === topic.value) &&
      (!level.value || p.level === level.value) &&
      (!status.value || store.isArenaSolved(p.id) === (status.value === "solved")));
    const solved = judged.filter((p) => store.isArenaSolved(p.id)).length;
    count.textContent = `${found.length} of ${judged.length} problems · ${solved} solved`;
    list.replaceChildren(
      ...(found.length
        ? found.map((p) =>
            h("li", null,
              h("a", { href: `#/arena/${p.id}`, text: `${store.isArenaSolved(p.id) ? "✓ " : ""}${p.title}` }),
              h("span", { text: `${LEVEL_NAMES[p.level]} · ${p.topic}` })))
        : [h("li", { class: "muted", text: "No problems match these filters." })]));
  }
  search.addEventListener("input", render);
  for (const control of [topic, level, status]) control.addEventListener("change", render);
  render();
  ctx.onCleanup(store.onChange(render));

  const solve = h("div", { class: "frame pad" },
    h("h3", { text: "Solve here" }),
    h("p", { class: "muted", text: "Written and judged on this computer. Needs the worker: npm run worker." }),
    judged.length
      ? [h("div", { class: "filters" }, search, topic, level, status), count, list]
      : h("p", { class: "muted", text: "The judge's problem list is not available." }));

  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null, h("h1", { class: "page-title", text: "Practice" }))),
    solve,
    h("div", { class: "roadmaps practice-tools" },
      card("#/study/patterns", "Name the pattern", "Read a problem and choose the approach before any code.", "Practise"),
      card("#/problems", "All problems",
        catalog ? `${number(catalog.problems.length)} problems. They open on LeetCode.` : "Problems that open on LeetCode.", "Browse"),
      card("#/companies", "Company lists", "What people reported being asked.", "Browse")),
    catalog
      ? h("div", null,
          h("h4", { text: "By topic" }),
          h("div", { class: "chips" },
            CATEGORIES.map((c) =>
              h("a", { class: "chip", href: `#/category/${c.id}`, text: `${c.name} · ${number(inCategory(catalog.problems, c).length)}` }))))
      : null);
}
