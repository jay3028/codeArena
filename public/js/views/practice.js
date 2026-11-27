// Everything to practise on, in one place.
import { h, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { CATEGORIES, inCategory } from "../categories.js";
import { syncJudged } from "../study/progress.js";

const card = (href, title, text, action) =>
  h("a", { class: "frame glow pad", href },
    h("h3", { text: title }), h("p", { class: "muted", text }), h("span", { class: "btn ghost small", text: action }));

export async function practice(_params, ctx) {
  const judged = await syncJudged();
  // The question lists need imported data; the judge and the drill do not.
  const catalog = await data.catalog().catch(() => null);
  const solve = h("div", { class: "frame pad" });

  function render() {
    solve.replaceChildren(
      h("h3", { text: "Solve here" }),
      h("p", { class: "muted", text: "Written and judged on this computer. Needs the worker: npm run worker." }),
      judged.length
        ? h("ul", { class: "links" },
            judged.map((p) =>
              h("li", null,
                h("a", { href: `#/arena/${p.id}`, text: p.title }),
                h("span", { class: store.isArenaSolved(p.id) ? "good" : "", text: store.isArenaSolved(p.id) ? "✓ Accepted" : "Not solved yet" }))))
        : h("p", { class: "muted", text: "The judge's problem list is not available." }));
  }
  render();
  ctx.onCleanup(store.onChange(render));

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
