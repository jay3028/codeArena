// Pieces shared by several pages.
import { h, number } from "./dom.js";
import { leetcodeUrl } from "./data.js";
import { CATEGORIES, inCategory } from "./categories.js";
import { PATTERN_NOTES } from "./pattern-notes.js";
import * as store from "./store.js";

export const LEVELS = {
  E: ["Easy", "easy"],
  M: ["Medium", "medium"],
  H: ["Hard", "hard"],
  "?": ["Unrated", "unrated"],
};

export function sectionHead(title, text, ...extra) {
  return h("div", { class: "section-head" },
    h("div", null, h("h2", { text: title }), text && h("p", { text })),
    ...extra);
}

export const level = (difficulty) => {
  const [label, tone] = LEVELS[difficulty];
  return h("span", { class: "level" }, h("i", { class: `dot ${tone}`, "aria-hidden": "true" }), label);
};

export function difficultyCounts(problems) {
  const counts = { E: 0, M: 0, H: 0, "?": 0 };
  for (const p of problems) counts[p.difficulty]++;
  return counts;
}

/** A stacked Easy / Medium / Hard bar with its numbers written out. */
export function difficultySplit(problems) {
  const counts = difficultyCounts(problems);
  const present = Object.keys(LEVELS).filter((key) => counts[key]);
  return h("div", null,
    h("div", { class: "split", "aria-hidden": "true" },
      present.map((key) => h("i", { class: LEVELS[key][1], vars: { "flex-grow": String(counts[key]) } }))),
    h("div", { class: "split-key" },
      present.map((key) =>
        h("span", null, h("i", { class: `dot ${LEVELS[key][1]}`, "aria-hidden": "true" }),
          `${LEVELS[key][0]} ${number(counts[key])}`))));
}

export function meter(done, total, label = "Solved") {
  const percent = total ? (100 * done) / total : 0;
  return h("div", { class: "meter" },
    h("span", null, h("em", { text: label }), h("em", { text: `${number(done)} / ${number(total)}` })),
    h("div", { role: "progressbar", "aria-label": label, "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": String(done) },
      // A started bar is always visible, even at a fraction of a percent.
      h("i", { vars: { "--value": done ? `${Math.max(percent, 1.5)}%` : "0%" } })));
}

export const solvedCount = (problems) => problems.reduce((n, p) => n + (store.isSolved(p.slug) ? 1 : 0), 0);

export const badge = (name) =>
  h("span", { class: "badge", "aria-hidden": "true", text: (name.match(/[A-Za-z0-9]/)?.[0] ?? "?").toUpperCase() });

export function companyCard(company) {
  return h("a", { class: "frame glow pad company", href: `#/company/${company.id}` },
    h("header", null, badge(company.name), h("h3", { text: company.name })),
    h("p", { text: `${number(company.problems.length)} questions` }),
    difficultySplit(company.problems),
    meter(solvedCount(company.problems), company.problems.length),
    h("span", { class: "btn small explore", text: "Explore questions" }));
}

export function categoryGrid(problems) {
  return h("div", { class: "categories" },
    CATEGORIES.map((category, index) => {
      const own = inCategory(problems, category);
      // Every sixth panel is wider, for an uneven layout.
      const wide = index % 6 === 0 || index === 9;
      return h("a", { class: `frame glow pad category${wide ? " wide" : ""}`, href: `#/category/${category.id}` },
        h("h3", null, category.name, h("em", { text: number(own.length) })),
        h("p", { text: category.blurb }),
        difficultySplit(own),
        meter(solvedCount(own), own.length),
        h("span", { class: "btn small explore", text: "Explore" }));
    }));
}

/** Solve and bookmark buttons plus the link out to LeetCode. */
function problemRow(problem, metric, subtitle) {
  const toggle = (kind, symbol, isOn, flip, name) => {
    const button = h("button", {
      type: "button",
      class: `toggle ${kind}`,
      "aria-label": `${name}: ${problem.title}`,
      title: name,
      text: symbol,
      onclick: () => flip(problem.slug),
    });
    button.sync = () => button.setAttribute("aria-pressed", String(isOn(problem.slug)));
    button.sync();
    return button;
  };
  const solve = toggle("solve", "✓", store.isSolved, store.toggleSolved, "Solved");
  const mark = toggle("mark", "★", store.isBookmarked, store.toggleBookmark, "Bookmark");

  const row = h("li", { class: "row" },
    solve,
    h("div", { class: "title" },
      h("a", { href: leetcodeUrl(problem.slug), target: "_blank", rel: "noopener", text: problem.title }),
      h("small", { text: subtitle ?? problem.topics.slice(0, 4).join(" · ") })),
    level(problem.difficulty),
    h("span", { class: "metric", text: metric }),
    mark);
  row.sync = () => {
    solve.sync();
    mark.sync();
  };
  return row;
}

const PAGE = 40;
const askedBy = (p) => (p.companies ? `${p.companies} ${p.companies === 1 ? "company" : "companies"}` : "");

/**
 * A searchable, filterable list of problems.
 * `frequency` (problem to number) is given on company pages.
 */
export function problemExplorer(ctx, { problems, frequency = null, status = "all", topic = "all" }) {
  const filters = { text: "", difficulty: "all", status, topic, sort: "popular" };
  let source = problems;
  let frequencies = frequency;
  let shown = PAGE;

  const search = h("input", { type: "search", placeholder: "Search by title", "aria-label": "Search problems by title" });
  const levels = h("div", { class: "segmented", role: "group", "aria-label": "Difficulty" },
    [["all", "All"], ["E", "Easy"], ["M", "Medium"], ["H", "Hard"]].map(([value, label]) =>
      h("button", { type: "button", "data-value": value, "aria-pressed": String(value === "all"), text: label })));
  const select = (label, options) =>
    h("select", { "aria-label": label }, options.map(([value, text]) => h("option", { value, text })));
  const statusSelect = select("Status", [["all", "Any status"], ["solved", "Solved"], ["unsolved", "Unsolved"], ["bookmarked", "Bookmarked"]]);
  statusSelect.value = status;
  const topicSelect = select("Topic", []);
  const sortSelect = select("Sort by", [
    ["popular", frequency ? "Most frequent" : "Most asked"],
    ["title", "Title A-Z"],
    ["easy", "Easiest first"],
    ["hard", "Hardest first"],
  ]);

  const count = h("p", { class: "count", role: "status" });
  const rows = h("ul", { class: "rows" });
  const more = h("button", { type: "button", class: "btn ghost small", text: "Show more" });

  function fillTopics() {
    const tally = new Map();
    for (const p of source) for (const t of p.topics) tally.set(t, (tally.get(t) ?? 0) + 1);
    const sorted = [...tally].sort((a, b) => b[1] - a[1]);
    topicSelect.replaceChildren(
      h("option", { value: "all", text: "All topics" }),
      ...sorted.map(([t, n]) => h("option", { value: t, text: `${t} (${n})` })));
    if (!tally.has(filters.topic)) filters.topic = "all";
    topicSelect.value = filters.topic;
    topicSelect.hidden = !tally.size;
  }

  function matching() {
    const text = filters.text.trim().toLowerCase();
    const order = { E: 0, M: 1, H: 2, "?": 3 };
    const byTitle = (a, b) => a.title.localeCompare(b.title);
    const popularity = (p) => (frequencies ? frequencies.get(p) ?? 0 : p.companies);
    const sorters = {
      popular: (a, b) => popularity(b) - popularity(a) || byTitle(a, b),
      title: byTitle,
      easy: (a, b) => order[a.difficulty] - order[b.difficulty] || byTitle(a, b),
      hard: (a, b) => order[b.difficulty] - order[a.difficulty] || byTitle(a, b),
    };
    return source
      .filter((p) =>
        (!text || p.title.toLowerCase().includes(text)) &&
        (filters.difficulty === "all" || p.difficulty === filters.difficulty) &&
        (filters.topic === "all" || p.topics.includes(filters.topic)) &&
        (filters.status === "all" ||
          (filters.status === "solved" && store.isSolved(p.slug)) ||
          (filters.status === "unsolved" && !store.isSolved(p.slug)) ||
          (filters.status === "bookmarked" && store.isBookmarked(p.slug))))
      .sort(sorters[filters.sort]);
  }

  function render() {
    const found = matching();
    count.textContent = `${number(found.length)} of ${number(source.length)} problems · ${number(solvedCount(source))} solved`;
    rows.replaceChildren(
      ...(found.length
        ? found.slice(0, shown).map((p) =>
            problemRow(p, frequencies ? `Frequency ${Math.round(frequencies.get(p) ?? 0)}` : askedBy(p)))
        : [h("li", { class: "empty", text: "No problems match these filters." })]));
    more.hidden = found.length <= shown;
  }

  const refilter = () => {
    shown = PAGE;
    render();
  };
  search.addEventListener("input", () => { filters.text = search.value; refilter(); });
  levels.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    filters.difficulty = button.dataset.value;
    for (const b of levels.children) b.setAttribute("aria-pressed", String(b === button));
    refilter();
  });
  statusSelect.addEventListener("change", () => { filters.status = statusSelect.value; refilter(); });
  topicSelect.addEventListener("change", () => { filters.topic = topicSelect.value; refilter(); });
  sortSelect.addEventListener("change", () => { filters.sort = sortSelect.value; refilter(); });
  more.addEventListener("click", () => { shown += PAGE; render(); });

  // Update the buttons in place, so focus stays where it is. A row that no
  // longer matches the status filter stays until the filters are next changed.
  ctx.onCleanup(store.onChange(() => {
    for (const row of rows.children) row.sync?.();
    const found = matching().length;
    count.textContent = `${number(found)} of ${number(source.length)} problems · ${number(solvedCount(source))} solved`;
  }));

  fillTopics();
  render();

  const node = h("div", null,
    h("div", { class: "filters" }, search, levels, statusSelect, topicSelect, sortSelect),
    count, rows, h("div", { class: "more" }, more));
  node.setProblems = (next, nextFrequency) => {
    source = next;
    frequencies = nextFrequency;
    fillTopics();
    refilter();
  };
  return node;
}

/** Pattern list on the left, the chosen pattern's guide and problems on the right. */
export function patternExplorer(ctx, patterns, bySlug, selected = 1) {
  let current = patterns.find((p) => p.number === selected) ?? patterns[0];
  const panel = h("div", { class: "frame pad pattern-panel", role: "tabpanel", id: "pattern-panel", tabindex: "0" });

  const tabs = h("div", { class: "pattern-tabs", role: "tablist", "aria-label": "Coding patterns" },
    patterns.map((pattern) =>
      h("button", { type: "button", role: "tab", "aria-controls": "pattern-panel", "data-number": pattern.number },
        h("b", { text: String(pattern.number).padStart(2, "0") }), pattern.name)));

  function render() {
    for (const tab of tabs.children) {
      const on = Number(tab.dataset.number) === current.number;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    const notes = PATTERN_NOTES[current.number];
    const own = current.problems.map((p) => bySlug.get(p.slug)).filter(Boolean);
    panel.replaceChildren(
      h("h3", { text: current.name }),
      notes && h("p", { class: "intro", text: notes.summary }),
      notes && h("div", { class: "pattern-cols" },
        h("div", null, h("h4", { text: "When to use it" }), h("ul", null, notes.when.map((w) => h("li", { text: w })))),
        h("div", null, h("h4", { text: "Important concepts" }), h("ul", null, notes.concepts.map((c) => h("li", { text: c }))))),
      difficultySplit(own),
      meter(solvedCount(own), own.length),
      h("h4", { text: "Example problems" }),
      h("ul", { class: "rows" },
        current.problems.map((entry) => {
          const problem = bySlug.get(entry.slug);
          // The notes' name for it, then what it is called on LeetCode.
          const subtitle = entry.name === problem.title ? undefined : `In the notes: ${entry.name}`;
          return problemRow(problem, askedBy(problem), subtitle);
        })),
      h("p", null, h("a", { class: "btn ghost small", href: current.source, target: "_blank", rel: "noopener", text: "Read the source notes" })));
  }

  function choose(tab) {
    current = patterns.find((p) => p.number === Number(tab.dataset.number));
    render();
  }
  tabs.addEventListener("click", (event) => {
    const tab = event.target.closest("button");
    if (tab) choose(tab);
  });
  tabs.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const all = [...tabs.children];
    const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
    next.focus();
    choose(next);
  });

  ctx.onCleanup(store.onChange(() => {
    for (const row of panel.querySelectorAll(".row")) row.sync?.();
  }));
  render();
  return h("div", { class: "patterns" }, tabs, panel);
}
