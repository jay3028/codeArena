// The study hub, revision, flashcards, pattern practice, plan and concept map.
import { h, svg, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { MODULES, ROADMAPS, lessonById, moduleById } from "../lab/curriculum.js";
import { DECKS } from "../study/flashcards.js";
import { PATTERN_NAMES, PATTERN_QUESTIONS, options } from "../study/pattern-questions.js";
import { GRADES, dayNumber, gapText, review } from "../study/srs.js";
import { JUDGED_WORTH, PREREQUISITES, PRACTICE_TARGET, depths, path } from "../study/graph.js";
import * as progress from "../study/progress.js";

function page(title, text, ...children) {
  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null, h("h1", { class: "page-title", text: title }), text && h("p", { text }))),
    ...children);
}
const back = (href = "#/study", name = "Today") => h("a", { class: "back", href, text: `← ${name}` });
const toLearn = () => back("#/learn", "Learn");

/** The two views of the plan. The map is too wide for a phone. */
const views = (current) =>
  h("div", { class: "filters plan-views" },
    [["#/study/plan", "List"], ["#/study/map", "Map"]].map(([href, name]) =>
      h("a", { class: name === current ? "btn small" : "btn ghost small", href, text: name, "aria-current": name === current ? "page" : false })));

const STATUS = {
  mastered: "✓ Mastered",
  started: "In progress",
  ready: "Ready to start",
  locked: "Needs prerequisites",
  untracked: "Not tracked",
};

const moduleHref = (module) =>
  module.lessons.length
    ? `#/learn/${module.lessons[0].id}`
    : module.topics.length ? `#/problems?topic=${encodeURIComponent(module.topics[0])}` : "#/learn";

// ---------- hub ----------

export async function studyHub(_params, ctx) {
  const { bySlug } = await data.catalog();
  const judged = await progress.syncJudged();
  const daily = await progress.dailyChallenge();
  const holder = h("div", { class: "dash" });
  const tile = (title, ...children) => h("div", { class: "frame pad half" }, h("h3", { text: title }), ...children);

  function render() {
    const revisions = progress.dueRevisions();
    const cards = progress.dueCards();
    const next = progress.recommendations(bySlug, 3);
    const stats = store.patternStats();
    const asked = Object.values(stats).reduce((n, s) => n + s.right + s.wrong, 0);
    const right = Object.values(stats).reduce((n, s) => n + s.right, 0);
    const unsolved = judged.find((p) => !store.isArenaSolved(p.id));
    const weak = Object.entries(stats)
      .map(([n, s]) => ({ n, accuracy: s.right / (s.right + s.wrong) }))
      .filter((p) => p.accuracy < 0.6)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3);

    holder.replaceChildren(
      tile("Solve here",
        unsolved
          ? [
              h("p", null, h("a", { href: `#/arena/${unsolved.id}`, text: unsolved.title })),
              h("p", { class: "muted", text: "Write it and let this machine's judge check it." }),
              h("a", { class: "btn small", href: `#/arena/${unsolved.id}`, text: "Open" }),
            ]
          : h("p", { class: "muted", text: judged.length ? "Every judged problem is solved." : "The judge's problem list is not available." })),
      tile("Daily challenge",
        daily
          ? [
              h("p", null, h("a", { href: data.leetcodeUrl(daily.problem.slug), target: "_blank", rel: "noopener", text: daily.problem.title })),
              h("p", { class: "muted", text: `${{ E: "Easy", M: "Medium" }[daily.problem.difficulty] ?? "Unrated"}${daily.module ? ` · picked for ${moduleById(daily.module).title}` : ""}` }),
              store.isSolved(daily.problem.slug)
                ? h("span", { class: "tag on", text: "✓ Done today" })
                : h("button", { type: "button", class: "btn small", text: "Mark as solved", onclick: () => store.toggleSolved(daily.problem.slug) }),
            ]
          : h("p", { class: "muted", text: "No suitable unsolved problem is left." })),
      tile("Revision",
        h("div", { class: "big", text: number(revisions.length) }),
        h("p", { class: "muted", text: "Solved problems and lessons due for review today." }),
        h("a", { class: "btn small", href: "#/study/revise", text: "Revise now" })),
      tile("Flashcards",
        h("div", { class: "big", text: number(cards.length) }),
        h("p", { class: "muted", text: "Cards to see today: due ones plus up to 10 new." }),
        h("a", { class: "btn small", href: "#/study/flashcards", text: "Study cards" })),
      tile("Pattern recognition",
        h("div", { class: "big", text: asked ? `${Math.round((100 * right) / asked)}%` : "–" }),
        h("p", { class: "muted", text: asked ? `${right} of ${asked} answered correctly.` : "Read a problem and name the approach." }),
        weak.length
          ? h("p", null, "Revisit: ", weak.map((p, i) => [i ? ", " : "", h("a", { href: `#/patterns/${p.n}`, text: PATTERN_NAMES[p.n] })]))
          : null,
        h("a", { class: "btn small", href: "#/study/patterns", text: "Practise" })),
      tile("Your next steps",
        h("p", { class: "muted", text: `Goal: ${progress.goalRoadmap().title}` }),
        next.length
          ? h("ul", { class: "links" }, next.map((id) => h("li", null, h("a", { href: moduleHref(moduleById(id)), text: moduleById(id).title }))))
          : h("p", { class: "muted", text: "Everything on this goal that can be measured is mastered." }),
        h("a", { class: "btn ghost small", href: "#/study/plan", text: "See the plan" })));
  }
  render();
  ctx.onCleanup(store.onChange(render));
  return page("Today", "What to do now, based on what you have done so far in this browser.", holder);
}

// ---------- review sessions ----------

/**
 * Shows items one at a time. `show(item)` returns the question and, optionally,
 * the answer to reveal. A forgotten item returns at the end of the session.
 */
function session(items, idOf, stateOf, show, done) {
  const box = h("div", { class: "frame pad review" });
  const queue = [...items];
  let handled = 0;

  function next() {
    const item = queue.shift();
    if (!item) {
      box.replaceChildren(h("h3", { text: "Session finished" }), h("p", { class: "muted", text: done(handled) }));
      return;
    }
    const { question, answer } = show(item);
    const state = stateOf(item);
    const today = dayNumber();

    const grades = h("div", { class: "grades", hidden: Boolean(answer) },
      GRADES.map(([grade, label]) => {
        const result = review(state, grade, today);
        return h("button", {
          type: "button", class: "btn ghost small", "data-grade": grade,
          onclick: () => {
            store.saveReview(idOf(item), result, state.reps === 0 && state.lapses === 0);
            if (grade === "again") queue.push({ ...item, again: result });
            else handled++;
            next();
          },
        }, label, h("small", { text: gapText(result.interval) }));
      }));
    const answerBox = answer && h("div", { class: "answer-box", hidden: true }, answer);
    const reveal = answer && h("button", {
      type: "button", class: "btn small", text: "Show answer",
      onclick: () => {
        answerBox.hidden = false;
        grades.hidden = false;
        reveal.hidden = true;
        grades.querySelector("button").focus();
      },
    });
    box.replaceChildren(
      h("p", { class: "muted", text: `${queue.length + 1} left` }),
      question, answerBox ?? "", reveal ?? "", grades);
  }
  next();
  return box;
}

export async function revise() {
  const { bySlug } = await data.catalog();
  const judged = new Map((await progress.syncJudged()).map((p) => [String(p.id), p.title]));
  const known = { problem: (key) => bySlug.has(key), lesson: lessonById, judged: (key) => judged.has(key) };
  const items = progress.dueRevisions().filter((i) => known[i.kind](i.key));
  const body = items.length
    ? session(
        items,
        (item) => item.id,
        (item) => item.again ?? item.card,
        (item) => {
          const again = "Solve it again from memory, or explain the approach aloud. Then say how it went.";
          const [title, href, external, task] =
            item.kind === "problem" ? [bySlug.get(item.key).title, data.leetcodeUrl(item.key), true, again]
            : item.kind === "judged" ? [judged.get(item.key), `#/arena/${item.key}`, false, again]
            : [lessonById(item.key).title, `#/learn/${item.key}`, false, "Explain how it works and its complexity. Open the lesson to check yourself. Then say how it went."];
          return {
            question: h("div", null,
              h("h3", null, h("a", { href, text: title, ...(external ? { target: "_blank", rel: "noopener" } : {}) })),
              h("p", { class: "muted", text: task })),
          };
        },
        (n) => `You reviewed ${n} item(s).`)
    : h("div", { class: "frame pad" },
        h("h3", { text: "Nothing is due" }),
        h("p", { class: "muted", text: "Problems you solve or mark come back the next day. Lessons come back two days after you finish the visualization or the quiz." }));
  return page("Revision", "Spaced repetition: the better you remember something, the later it returns.", back(), body);
}

export async function flashcards(params) {
  const deck = DECKS.some((d) => d.id === params.deck) ? params.deck : null;
  const cards = progress.dueCards(deck);
  const body = cards.length
    ? session(
        cards,
        (card) => `card:${card.id}`,
        (card) => card.again ?? card.state,
        (card) => ({
          question: h("p", { class: "card-front", text: card.front }),
          answer: h("p", { class: "card-back", text: card.back }),
        }),
        (n) => `You went through ${n} card(s). Come back tomorrow.`)
    : h("div", { class: "frame pad" },
        h("h3", { text: "No cards due" }),
        h("p", { class: "muted", text: "You have seen today's new cards and none is due again yet." }));

  return page("Flashcards", "Answer in your head first, then reveal and rate yourself honestly.", toLearn(),
    h("div", { class: "filters" },
      [[null, "All decks"], ...DECKS.map((d) => [d.id, `${d.title} (${d.cards.length})`])].map(([id, label]) =>
        h("a", { class: id === deck ? "btn small" : "btn ghost small", href: id ? `#/study/flashcards?deck=${id}` : "#/study/flashcards", text: label }))),
    body);
}

// ---------- pattern recognition ----------

export async function patternPractice() {
  const ROUND = 8;
  const box = h("div", { class: "frame pad review" });
  let round = [];
  let index = 0;
  let score = 0;

  function start() {
    const stats = store.patternStats();
    const weight = (q) => {
      const s = stats[q.pattern];
      // Unseen patterns and ones often missed come up first.
      return (s ? s.right / (s.right + s.wrong) : 0.4) + Math.random() * 0.6;
    };
    round = PATTERN_QUESTIONS.map((q) => [weight(q), q]).sort((a, b) => a[0] - b[0]).slice(0, ROUND).map(([, q]) => q);
    index = 0;
    score = 0;
    ask();
  }

  function ask() {
    const question = round[index];
    if (!question) {
      box.replaceChildren(
        h("h3", { text: `Score: ${score} of ${round.length}` }),
        h("button", { type: "button", class: "btn small", text: "Another round", onclick: start }));
      return;
    }
    const feedback = h("div", { role: "status" });
    const buttons = options(question).map((number_) =>
      h("button", { type: "button", class: "btn ghost small choice", "data-pattern": number_, text: PATTERN_NAMES[number_] }));
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const chosen = Number(button.dataset.pattern);
        const right = chosen === question.pattern;
        if (right) score++;
        store.recordPattern(question.pattern, right);
        for (const other of buttons) other.disabled = true;
        const next = h("button", { type: "button", class: "btn small", text: index + 1 === round.length ? "See score" : "Next", onclick: () => { index++; ask(); } });
        feedback.replaceChildren(
          h("p", { class: right ? "good" : "bad", text: right ? "✓ Correct." : `✗ Not quite. It is ${PATTERN_NAMES[question.pattern]}.` }),
          h("p", { class: "muted", text: question.why }),
          next, " ",
          h("a", { class: "btn ghost small", href: `#/patterns/${question.pattern}`, text: "Read about the pattern" }));
        next.focus();
      });
    }
    box.replaceChildren(
      h("p", { class: "muted", text: `Question ${index + 1} of ${round.length}` }),
      h("p", { class: "card-front", text: question.scenario }),
      h("div", { class: "choices" }, buttons),
      feedback);
  }
  start();
  return page("Pattern recognition", "Which approach fits? Name it before you think about code.", back("#/practice", "Practice"), box);
}

// ---------- plan ----------

export async function plan(_params, ctx) {
  const { bySlug } = await data.catalog();
  await progress.syncJudged();
  const holder = h("div", null);
  const goal = h("select", { "aria-label": "Your goal" }, ROADMAPS.map((r) => h("option", { value: r.id, text: r.title })));
  goal.value = progress.goalRoadmap().id;
  goal.addEventListener("change", () => store.setGoal(goal.value));

  function render() {
    const state = progress.assessment(bySlug);
    const next = progress.recommendations(bySlug, 3);
    holder.replaceChildren(h("ol", { class: "steps-list" },
      path(progress.goalRoadmap().modules).map((id) => {
        const module = moduleById(id);
        const info = state[id];
        const tone = info.status === "mastered" ? "done" : next.includes(id) ? "current" : "";
        return h("li", null,
          h("span", { class: `status ${tone}`, text: next.includes(id) ? "▶ Do next" : STATUS[info.status] }),
          h("div", { class: "frame pad" },
            h("h3", null, h("a", { href: moduleHref(module), text: module.title })),
            h("p", { class: "muted", text: PREREQUISITES[id].length ? `After: ${PREREQUISITES[id].map((p) => moduleById(p).title).join(", ")}` : "No prerequisite." }),
            info.missing.length ? h("p", { class: "warn", text: `Not yet ready: ${info.missing.map((p) => moduleById(p).title).join(", ")}` }) : null,
            module.lessons.length
              ? h("p", null, "Lessons: ", module.lessons.map((l, i) => [i ? ", " : "", h("a", { href: `#/learn/${l.id}`, text: l.title })]))
              : h("p", { class: "muted", text: "No lesson written yet." }),
            module.topics.length ? h("a", { class: "tag", href: `#/problems?topic=${encodeURIComponent(module.topics[0])}`, text: `Practice ${module.topics[0]} problems` }) : null,
            info.score === null
              ? h("p", { class: "muted", text: "No lessons or question topic to measure this by." })
              : h("div", { class: "meter" },
                  h("span", null, h("em", { text: STATUS[info.status] }), h("em", { text: `${Math.round(info.score * 100)}%` })),
                  h("div", null, h("i", { vars: { "--value": `${info.score * 100}%` } })))));
      })));
  }
  render();
  ctx.onCleanup(store.onChange(render));
  return page("Your plan",
    `Modules for your goal and what they rest on, in order. A module's score comes from its finished lessons and from solved problems in its topics. A problem you mark counts 1 point, one the local judge accepts counts ${JUDGED_WORTH}, and ${PRACTICE_TARGET} points are full practice. Nothing is locked: the order is advice.`,
    toLearn(), views("List"), h("div", { class: "filters" }, h("h4", { text: "Goal" }), goal), holder);
}

// ---------- knowledge map ----------

export async function knowledgeMap() {
  const { bySlug } = await data.catalog();
  await progress.syncJudged();
  const state = progress.assessment(bySlug);
  const depth = depths();
  const columns = [];
  for (const module of MODULES) (columns[depth[module.id]] ??= []).push(module);

  const W = 190;
  const H = 64;
  const tallest = Math.max(...columns.map((c) => c.length));
  const position = {};
  columns.forEach((column, x) => {
    column.forEach((module, y) => {
      position[module.id] = [x * W + 10, y * H + 10 + ((tallest - column.length) * H) / 2];
    });
  });
  const width = columns.length * W;
  const drawing = svg("svg", { class: "knowledge", viewBox: `0 0 ${width} ${tallest * H + 10}`, width, height: tallest * H + 10 });
  const lines = {};
  for (const [id, needs] of Object.entries(PREREQUISITES)) {
    for (const need of needs) {
      const [x1, y1] = position[need];
      const [x2, y2] = position[id];
      const line = svg("path", { d: `M${x1 + 160} ${y1 + 22} C${x1 + 180} ${y1 + 22} ${x2 - 22} ${y2 + 22} ${x2} ${y2 + 22}` });
      (lines[id] ??= []).push(line);
      (lines[need] ??= []).push(line);
      drawing.append(line);
    }
  }

  const details = h("div", { class: "frame pad", role: "status" }, h("p", { class: "muted", text: "Choose a topic to see what it needs and what it leads to." }));
  const short = (title) => (title.length > 24 ? `${title.slice(0, 23)}…` : title);

  function choose(module, node) {
    for (const el of drawing.querySelectorAll(".on")) el.classList.remove("on");
    node.classList.add("on");
    for (const line of lines[module.id] ?? []) line.classList.add("on");
    const unlocks = MODULES.filter((m) => PREREQUISITES[m.id].includes(module.id));
    const names = (list) => (list.length ? list.map((m) => m.title).join(", ") : "Nothing");
    details.replaceChildren(
      h("h3", { text: module.title }),
      h("p", { class: "muted", text: `${STATUS[state[module.id].status]}${state[module.id].score === null ? "" : ` · ${Math.round(state[module.id].score * 100)}%`}` }),
      h("p", null, h("b", { text: "Builds on: " }), names(PREREQUISITES[module.id].map(moduleById))),
      h("p", null, h("b", { text: "Leads to: " }), names(unlocks)),
      h("p", null, h("b", { text: "Lessons: " }),
        module.lessons.length ? module.lessons.map((l, i) => [i ? ", " : "", h("a", { href: `#/learn/${l.id}`, text: l.title })]) : "none written yet"),
      module.topics.length ? h("a", { class: "btn small", href: `#/problems?topic=${encodeURIComponent(module.topics[0])}`, text: `${module.topics[0]} problems` }) : null);
  }

  for (const module of MODULES) {
    const [x, y] = position[module.id];
    const info = state[module.id];
    const node = svg("g", { class: `topic ${info.status}`, tabindex: "0", role: "button", "aria-label": `${module.title}: ${STATUS[info.status]}` },
      svg("rect", { x, y, width: 160, height: 44 }),
      svg("text", { x: x + 80, y: y + 19 }, short(module.title)),
      svg("text", { class: "small", x: x + 80, y: y + 35 }, STATUS[info.status]));
    node.addEventListener("click", () => choose(module, node));
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      choose(module, node);
    });
    drawing.append(node);
  }

  return page("Knowledge map", "Topics on the left come first. Scroll sideways to follow them.", toLearn(), views("Map"),
    h("div", { class: "frame pad map-scroll" }, drawing), details);
}
