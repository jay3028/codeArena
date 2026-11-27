// One lesson: theory, the visualiser with its code in step, dry run, complexity,
// examples, mistakes and a quiz.
import { h } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { lessonById, moduleById } from "../lab/curriculum.js";
import { createPlayer } from "../lab/engine.js";
import { LANGUAGES, around, listing, shuffled, tokens } from "../lab/format.js";
import { draw, TONES } from "../lab/renderers.js";

const bullets = (items, tag = "ul") => h(tag, null, items.map((text) => h("li", { text })));
const box = (title, ...children) => h("div", { class: "frame pad" }, h("h4", { text: title }), ...children);
const show = (value) => (Array.isArray(value) ? value.join(", ") : String(value));

function preferredLanguage() {
  try {
    const saved = localStorage.getItem("lab.language");
    return LANGUAGES.some(([id]) => id === saved) ? saved : "python";
  } catch {
    return "python";
  }
}

function codePanel() {
  let language = preferredLanguage();
  let source = null; // { cpp: listing, ... }
  let label = null;

  const view = h("div", { class: "code", role: "tabpanel", tabindex: "0", "aria-label": "Source code" });
  // On a phone the full listing is far below the picture, so a few lines of it
  // are repeated there. Hidden from screen readers, which have the listing.
  const peek = h("div", { class: "code peek", "aria-hidden": "true" });
  const tabs = LANGUAGES.map(([id, name]) =>
    h("button", { type: "button", role: "tab", text: name, onclick: () => choose(id) }));
  const copy = h("button", { type: "button", class: "btn ghost small copy", text: "Copy code" });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${source[language].text}\n`);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy failed";
    }
    setTimeout(() => (copy.textContent = "Copy code"), 1600);
  });

  function highlight() {
    const on = new Set(source[language].labels.get(label) ?? []);
    let first = null;
    [...view.children].forEach((line, i) => {
      line.classList.toggle("on", on.has(i));
      if (on.has(i)) first ??= line;
    });
    const [from, to] = around([...on], source[language].lines.length);
    peek.replaceChildren(...source[language].lines.slice(from, to).map((line, i) => codeLine(line, from + i, on.has(from + i))));
    // Scroll inside the code box only, never the whole page.
    if (first) {
      const top = first.offsetTop - view.offsetTop;
      if (top < view.scrollTop || top > view.scrollTop + view.clientHeight - 30) view.scrollTop = Math.max(0, top - 80);
    }
  }

  function render() {
    tabs.forEach((tab, i) => tab.setAttribute("aria-selected", String(LANGUAGES[i][0] === language)));
    view.replaceChildren(...source[language].lines.map((line, i) => codeLine(line, i)));
    highlight();
  }

  function codeLine(line, i, on = false) {
    return h("div", { class: on ? "on" : false },
      h("span", { class: "no", text: i + 1 }),
      h("span", null, tokens(line, language).map(([kind, text]) => (kind ? h("span", { class: kind, text }) : text))));
  }

  function choose(id) {
    language = id;
    try { localStorage.setItem("lab.language", id); } catch { /* a convenience only */ }
    render();
  }

  return {
    peek,
    node: h("div", { class: "frame pad" },
      h("div", { class: "code-tabs", role: "tablist", "aria-label": "Language" }, tabs, copy),
      view),
    load(lesson, input) {
      source = Object.fromEntries(LANGUAGES.map(([id]) => [id, listing(lesson.code[id](input))]));
      render();
    },
    at(next) {
      label = next;
      highlight();
    },
  };
}

function visualiser(ctx, lesson) {
  const saved = store.lesson(lesson.id).position;
  const defaults = Object.fromEntries(lesson.input.fields.map((f) => [f.name, f.value]));
  let steps = [];
  let player = null;
  const code = codePanel();

  const inputs = new Map(lesson.input.fields.map((field) =>
    [field.name, h("input", { type: "text", value: field.value, autocomplete: "off", spellcheck: "false" })]));
  const error = h("p", { class: "input-error", role: "alert" });
  const form = h("form", { class: "lab-input" },
    lesson.input.fields.map((field) => h("label", null, field.label, inputs.get(field.name))),
    h("button", { type: "submit", class: "btn small", text: "Visualize" }),
    error);

  const stage = h("div", { class: "stage" });
  const operation = h("p", { class: "operation" });
  const vars = h("div", { class: "vars" });
  const counter = h("span", { class: "counter" });
  const scrubber = h("input", { type: "range", min: "0", value: "0", "aria-label": "Step" });
  const control = (text, action, className = "btn ghost small") =>
    h("button", { type: "button", class: className, text, onclick: action });
  const reset = control("Reset", () => player.reset());
  const previous = control("◀ Previous", () => player.previous());
  const play = control("Play", () => player.toggle(), "btn small");
  const next = control("Next ▶", () => player.next());
  const speed = h("select", { "aria-label": "Animation speed" },
    [["1800", "0.5×"], ["900", "1×"], ["450", "2×"], ["220", "4×"]].map(([value, text]) => h("option", { value, text })));
  speed.value = "900";
  speed.addEventListener("change", () => player.setDelay(Number(speed.value)));
  scrubber.addEventListener("input", () => player.seek(Number(scrubber.value)));

  const dryRun = h("tbody", null);
  const dryBox = h("div", { class: "table-wrap" },
    h("table", null,
      h("thead", null, h("tr", null, h("th", { text: "Step" }), h("th", { text: "What happens" }), h("th", { text: "Variables" }))),
      dryRun));
  dryRun.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-step]");
    if (row) player.seek(Number(row.dataset.step));
  });

  let positions = null; // what to remember for next time

  function update({ index, playing }) {
    const step = steps[index];
    stage.replaceChildren(draw(step.view));
    operation.textContent = step.note;
    // Announce steps taken by hand, not a stream of them during playback.
    operation.setAttribute("aria-live", playing ? "off" : "polite");
    vars.replaceChildren(...Object.entries(step.vars).map(([name, value]) => h("div", null, h("b", { text: name }), show(value))));
    counter.textContent = `Step ${index + 1} of ${steps.length}`;
    scrubber.value = String(index);
    play.textContent = playing ? "Pause" : "Play";
    previous.disabled = reset.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    code.at(step.at);

    dryRun.querySelector("tr.on")?.classList.remove("on");
    const row = dryRun.children[index];
    row.classList.add("on");
    const top = row.offsetTop;
    if (top < dryBox.scrollTop + 30 || top > dryBox.scrollTop + dryBox.clientHeight - 40) dryBox.scrollTop = Math.max(0, top - 90);

    if (index === steps.length - 1) store.markVisualized(lesson.id);
    if (positions) store.savePosition(lesson.id, { raw: positions, step: index });
  }

  function start(raw, at = 0) {
    let input;
    try {
      input = lesson.input.parse(raw);
    } catch (problem) {
      error.textContent = problem.message;
      return false;
    }
    error.textContent = "";
    player?.destroy();
    steps = lesson.run(input);
    code.load(lesson, input);
    dryRun.replaceChildren(...steps.map((step, i) =>
      h("tr", { "data-step": i },
        h("td", null, h("button", { type: "button", "aria-label": `Go to step ${i + 1}`, text: i + 1 })),
        h("td", { text: step.note }),
        h("td", null, h("span", { class: "values", text: Object.entries(step.vars).map(([k, v]) => `${k}=${show(v)}`).join("  ") })))));
    scrubber.max = String(steps.length - 1);
    player = createPlayer(steps.length, update);
    player.setDelay(Number(speed.value));
    positions = raw;
    player.seek(at);
    return true;
  }

  const currentRaw = () => Object.fromEntries([...inputs].map(([name, el]) => [name, el.value]));
  function load(raw, at = 0) {
    for (const [name, el] of inputs) el.value = raw[name] ?? "";
    return start(raw, at);
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    start(currentRaw());
  });

  // Resume where this lesson was left, if that still makes sense.
  if (!(saved?.raw && load(saved.raw, saved.step))) load(defaults);

  // On a phone the dock stays at the bottom of the screen while the picture is
  // above it, and the legend moves below.
  const panel = h("div", { class: "frame pad player" },
    stage,
    h("div", { class: "legend" }, TONES.map(([tone, text]) => h("span", null, h("i", { class: tone }), text))),
    h("div", { class: "dock" },
      code.peek,
      operation,
      h("div", { class: "controls" }, reset, previous, play, next, speed, counter, scrubber)),
    vars);
  panel.addEventListener("keydown", (event) => {
    if (event.target.matches("input, select, button")) return;
    if (event.key === "ArrowRight") player.next();
    else if (event.key === "ArrowLeft") player.previous();
    else if (event.key === " ") player.toggle();
    else return;
    event.preventDefault();
  });
  panel.tabIndex = 0;
  panel.setAttribute("aria-label", "Visualizer. Left and right arrows step, space plays or pauses.");
  ctx.onCleanup(() => player?.destroy());

  return {
    visual: h("div", null, form, h("div", { class: "lab-grid" }, panel, code.node)),
    dryRun: h("div", { class: "frame pad" }, dryBox),
    load,
  };
}

function quiz(lesson) {
  const holder = h("div", { class: "quiz" });

  function build() {
    const answered = new Map();
    const result = h("p", { role: "status" });
    holder.replaceChildren(
      ...lesson.quiz.map((question, number) => {
        const feedback = h("p", { class: "answer", role: "status" });
        const check = h("button", { type: "submit", class: "btn ghost small", text: "Check answer" });
        // A new order each time, so that a position never gives the answer away.
        // Each button keeps the option's own number as its value.
        const options = shuffled(question.options.map((_, i) => i)).map((i) =>
          h("label", null, h("input", { type: "radio", name: `q${number}`, value: i }), h("span", { text: question.options[i] })));
        const fieldset = h("fieldset", null,
          h("legend", { text: `${number + 1}. ${question.q}` }), options, check, feedback);
        const form = h("form", null, fieldset);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const chosen = form.querySelector("input:checked");
          if (!chosen) {
            feedback.textContent = "Choose an option first.";
            return;
          }
          const right = Number(chosen.value) === question.answer;
          answered.set(number, right);
          feedback.className = `answer ${right ? "good" : "bad"}`;
          feedback.textContent = `${right ? "Correct." : `Not quite. The answer is "${question.options[question.answer]}".`} ${question.why}`;
          // The first answer counts: no changing it after seeing the reason.
          check.disabled = true;
          for (const input of form.querySelectorAll("input")) input.disabled = true;
          if (answered.size === lesson.quiz.length) {
            const score = [...answered.values()].filter(Boolean).length;
            store.saveQuiz(lesson.id, score / lesson.quiz.length);
            result.replaceChildren(
              h("b", { text: `Score: ${score} of ${lesson.quiz.length}. ` }),
              h("button", { type: "button", class: "btn small", text: "Try again", onclick: build }));
          }
        });
        return form;
      }),
      result);
  }
  build();
  return holder;
}

export async function lessonPage(params, ctx) {
  const lesson = lessonById(params.id);
  if (!lesson) throw new Error("There is no such lesson yet.");
  // Practice titles come from the question data, which may not be imported.
  const catalog = await data.catalog().catch(() => null);
  if (!ctx.alive()) return h("div", null);
  store.openLesson(lesson.id);

  const parts = visualiser(ctx, lesson);
  const status = h("p", null);
  const drawStatus = () => {
    const progress = store.lesson(lesson.id);
    status.replaceChildren(
      h("span", { class: progress.visualized ? "tag on" : "tag", text: progress.visualized ? "✓ Visualization finished" : "Visualization not finished" }), " ",
      h("span", {
        class: (progress.quiz ?? 0) >= store.PASS_MARK ? "tag on" : "tag",
        text: progress.quiz === undefined ? "Quiz not taken" : `Quiz best ${Math.round(progress.quiz * 100)}%`,
      }));
  };
  drawStatus();
  ctx.onCleanup(store.onChange(drawStatus));

  const { intro, concept, complexity } = lesson;
  const sections = [
    ["intro", "Introduction",
      h("div", { class: "cols" },
        box("What is it?", h("p", { text: intro.what })),
        box("Why do we need it?", h("p", { text: intro.why })),
        box("What problem does it solve?", h("p", { text: intro.solves })),
        box("Prerequisites", bullets(concept.prerequisites)),
        box("Use it when", bullets(intro.use)),
        box("Avoid it when", bullets(intro.avoid)))],
    ["concept", "The concept",
      h("div", { class: "cols" },
        box("Core idea", h("p", { text: concept.idea })),
        box("How it works", bullets(concept.how, "ol")),
        box("Important observations", bullets(concept.observations)),
        box("Real-world uses", bullets(concept.realWorld)))],
    ["visualize", "Visualize it", parts.visual],
    ["dry-run", "Dry run", parts.dryRun],
    ["code", "About the code",
      h("div", { class: "cols" },
        box("Lines that matter", h("ul", null, lesson.explain.map(([title, text]) => h("li", null, h("b", { text: `${title}: ` }), text)))),
        box("Input and output",
          h("p", { class: "muted", text: "Each listing above is a complete program that uses your current input. With the default input it prints:" }),
          h("pre", { text: lesson.output(lesson.input.parse(Object.fromEntries(lesson.input.fields.map((f) => [f.name, f.value])))) })))],
    ["complexity", "Complexity",
      h("div", { class: "frame pad" },
        h("table", null,
          h("thead", null, h("tr", null, h("th", { text: "Case" }), h("th", { text: "Time" }), h("th", { text: "Why" }))),
          h("tbody", null, complexity.time.map(([name, cost, why]) => h("tr", null, h("td", { text: name }), h("td", { text: cost }), h("td", { text: why }))))),
        h("p", null, h("b", { text: `Space: ${complexity.space[0]}. ` }), complexity.space[1]))],
    ["examples", "Examples and practice",
      h("div", { class: "cols" },
        box("Try these in the visualizer",
          h("ul", null, lesson.examples.map((example) =>
            h("li", null,
              h("b", { text: `${example.level}: ${example.title}. ` }), `${example.note} `,
              h("button", {
                type: "button", class: "btn ghost small", text: "Load",
                onclick: () => {
                  parts.load(example.values);
                  document.getElementById("lesson-visualize").scrollIntoView();
                },
              }))))),
        box("Edge cases to test", bullets(lesson.edgeCases)),
        box("Practice on LeetCode",
          h("ul", null, lesson.practice.map((slug) => {
            const problem = catalog?.bySlug.get(slug);
            return h("li", null,
              h("a", { href: data.leetcodeUrl(slug), target: "_blank", rel: "noopener", text: problem?.title ?? slug.replace(/-/g, " ") }),
              problem && ` (${{ E: "Easy", M: "Medium", H: "Hard" }[problem.difficulty] ?? "Unrated"})`);
          }))))],
    ["mistakes", "Common mistakes", h("div", { class: "frame pad" }, bullets(lesson.mistakes))],
    ["quiz", "Knowledge check", quiz(lesson)],
  ];

  const module = moduleById(lesson.module);
  return h("div", { class: "section page lesson" },
    h("a", { class: "back", href: "#/learn", text: "← Learning lab" }),
    h("h4", { text: `Module ${module.number} · ${module.title}` }),
    h("h1", { class: "page-title", text: lesson.title }),
    h("p", { class: "muted", text: lesson.summary }),
    status,
    h("nav", { class: "lesson-nav", "aria-label": "Lesson sections" },
      sections.map(([id, title]) =>
        h("button", { type: "button", text: title, onclick: () => document.getElementById(`lesson-${id}`).scrollIntoView() }))),
    sections.map(([id, title, body]) => h("section", { id: `lesson-${id}` }, h("h2", { text: title }), body)));
}
