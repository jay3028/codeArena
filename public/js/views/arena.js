// The coding workspace: read a problem, write code, run it on samples or your
// own input, then submit it to the local judge. Everything from the server is
// shown as text: compiler messages and program output are built from user code.
import { h } from "../dom.js";
import * as store from "../store.js";
import { api, currentUser, onUser, send } from "../session.js";
import { LANGUAGE_NAMES, VERDICTS } from "../verdicts.js";
import { LEVEL_NAMES, syncJudged } from "../study/progress.js";
import { createEditor } from "../workspace/editor.js";
import { normalise } from "../workspace/editing.js";
import { splitter, tabs } from "../workspace/layout.js";

const STARTERS = {
  python: "# Read from standard input and print the answer.\n",
  cpp: "#include <iostream>\nusing namespace std;\n\nint main() {\n    \n}\n",
};
// Storage can be unavailable (private windows), so it is only a convenience.
function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* not important */ }
}

// The signed-in user's submissions, newest first, and each problem's last run.
// Kept here so that leaving the page and coming back does not lose them.
const history = [];
let historyOwner = null;
const runs = new Map();
let redraw = () => {};

// One user's submissions must never be shown to the next.
function ownHistory(user) {
  if ((user?.id ?? null) === historyOwner) return;
  historyOwner = user?.id ?? null;
  history.length = 0;
  redraw();
}
onUser(ownHistory);

/** Adds the saved submissions that are not listed yet. */
async function loadHistory() {
  const user = await currentUser();
  ownHistory(user);
  if (!user) return;
  const rows = await api("/submissions");
  if (user.id !== historyOwner) return;
  for (const { problem_id: problemId, created_at, ...row } of rows) {
    if (history.some((entry) => entry.id === row.id)) continue;
    const entry = { ...row, problemId, sentAt: Date.now() };
    history.push(entry);
    if (!finished(entry)) followSubmission(entry);
  }
  history.sort((a, b) => b.id - a.id);
  redraw();
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------- submissions ----------

const finished = (entry) => entry.status === "DONE" || entry.status === "FAILED" || Boolean(entry.error);
const waitingLong = (entry) => entry.status === "PENDING" && Date.now() - entry.sentAt > 15000;

function describe(entry) {
  if (entry.error) return ["Not judged", "bad", entry.error];
  if (entry.status === "FAILED") return ["Judge failed", "warn", entry.message ?? ""];
  if (entry.status === "DONE") {
    const [label, tone] = VERDICTS[entry.verdict] ?? [entry.verdict, "busy"];
    const parts = [];
    if (entry.failed_test) parts.push(`Failed on test ${entry.failed_test}`);
    if (entry.runtime_ms !== null) parts.push(`Slowest test ${entry.runtime_ms} ms`);
    return [label, tone, parts.join(" · ")];
  }
  const label = entry.status === "RUNNING" ? "Running…" : "In the queue…";
  return [label, "busy", waitingLong(entry) ? "Still waiting. Is `npm run worker` running?" : ""];
}

async function followSubmission(entry) {
  const giveUpAt = Date.now() + 5 * 60000;
  // Stops if the entry is dropped because the user changed.
  while (!finished(entry) && history.includes(entry)) {
    await pause(Date.now() - entry.sentAt < 20000 ? 800 : 2500);
    try {
      const { status, verdict, runtime_ms, failed_test, message } = await api(`/submissions/${entry.id}`);
      Object.assign(entry, { status, verdict, runtime_ms, failed_test, message });
    } catch (error) {
      // A restarting server is normal; keep trying until the deadline.
      if (Date.now() > giveUpAt) entry.error = error.message;
    }
    if (!finished(entry) && Date.now() > giveUpAt) entry.error = "Gave up waiting after 5 minutes.";
    if (entry.verdict === "ACCEPTED") store.markArenaSolved(entry.problemId, entry.title);
    redraw();
  }
}

// ---------- runs ----------

const runFinished = (run) => run.status === "DONE" || run.status === "FAILED" || Boolean(run.error);

async function followRun(run) {
  const giveUpAt = Date.now() + 90_000;
  while (!runFinished(run)) {
    await pause(Date.now() - run.sentAt < 10_000 ? 400 : 2000);
    try {
      Object.assign(run, await api(`/runs/${run.id}`));
    } catch (error) {
      if (Date.now() > giveUpAt) run.error = error.message;
    }
    if (!runFinished(run) && Date.now() > giveUpAt) {
      run.error = "Gave up waiting. Is the worker running? One started before Run existed must be restarted.";
    }
    redraw();
  }
}

const block = (title, text, empty = "(nothing)") =>
  h("div", null, h("span", { text: title }), h("pre", { class: text ? false : "none", text: text || empty }));

/** One input's outcome. `expected` is null for the user's own input. */
function caseView(name, input, expected, result) {
  let [label, tone] = ["Not run: an earlier input ran out of time", "warn"];
  if (result) {
    if (result.status === "TIME_LIMIT_EXCEEDED") [label, tone] = ["Time limit exceeded", "warn"];
    else if (result.status === "RUNTIME_ERROR") [label, tone] = [`Runtime error: ${result.message}`, "bad"];
    else if (expected === null) [label, tone] = ["Finished", "good"];
    else if (normalise(result.stdout) === normalise(expected)) [label, tone] = ["✓ Matches the expected output", "good"];
    else [label, tone] = ["✗ Different from the expected output", "bad"];
  }
  return h("section", { class: "case" },
    h("h4", null, `${name} · `, h("b", { class: tone, text: label }), result ? ` · ${result.runtimeMs} ms` : null),
    h("div", { class: expected === null ? "case-grid two" : "case-grid" },
      block("Input", input),
      expected === null ? null : block("Expected", expected),
      result ? block("Your output", result.stdout) : null),
    result?.stderr ? block("Error output", result.stderr) : null,
    result?.truncated ? h("p", { class: "muted", text: "Long output was cut short." }) : null);
}

function runView(run) {
  if (!run) return [h("p", { class: "muted", text: "Press Run to see what your code prints." })];
  if (run.error) return [h("p", { class: "bad", text: run.error })];
  if (run.status === "FAILED") return [h("p", { class: "warn", text: "The code could not be run. Try again." })];
  if (run.status !== "DONE") {
    const slow = Date.now() - run.sentAt > 8000;
    return [
      h("p", { class: "busy", text: run.status === "RUNNING" ? "Running…" : "Waiting for the worker…" }),
      slow ? h("p", { class: "muted", text: "Still waiting. Is `npm run worker` running? One started before Run existed must be restarted." }) : null,
    ];
  }
  if (run.compileError !== undefined) {
    return [h("p", { class: "warn", text: "Compilation error" }), h("pre", { class: "compiler", text: run.compileError })];
  }
  return run.cases.length || run.inputs.length
    ? run.inputs.map((input, i) =>
        caseView(
          run.expected ? `Sample ${i + 1}` : "Your input",
          input,
          run.expected ? run.expected[i] : null,
          run.cases[i]))
    : [];
}

// ---------- the page ----------

export async function arena(params, ctx) {
  const problems = await syncJudged();
  if (!problems.length) throw new Error("No problems to show. Is the database running, and has `npm run seed` been run?");
  const wanted = Number(params.id);
  const index = Math.max(0, problems.findIndex((p) => p.id === wanted));
  const id = problems[index].id;
  const problem = await api(`/problems/${id}`);

  let sending = false;
  let startingRun = false;
  let inputMode = "samples";

  // ----- header -----
  const picker = h("select", { "aria-label": "Problem", class: "picker" },
    [...new Set(problems.map((p) => p.topic))].map((topic) =>
      h("optgroup", { label: topic },
        problems.filter((p) => p.topic === topic).map((p) =>
          h("option", { value: p.id, text: `${store.isArenaSolved(p.id) ? "✓ " : ""}${p.title} · ${LEVEL_NAMES[p.level]}` })))));
  const current = problems[index];
  picker.value = String(id);
  picker.addEventListener("change", () => (location.hash = `#/arena/${picker.value}`));
  const move = (step, text) => {
    const target = problems[index + step];
    return h("button", { type: "button", class: "btn ghost small", text, disabled: !target, onclick: () => (location.hash = `#/arena/${target.id}`) });
  };
  const solvedTag = h("span", { class: "tag" });

  // ----- editor -----
  const language = h("select", { "aria-label": "Language" },
    Object.entries(LANGUAGE_NAMES).map(([value, text]) => h("option", { value, text })));
  if (Object.hasOwn(STARTERS, load("language") ?? "")) language.value = load("language");
  const draftKey = () => `draft:${id}:${language.value}`;

  const editor = createEditor({
    label: "Source code",
    describedBy: "keys",
    onInput: (text) => save(draftKey(), text),
    onSubmit: () => submit(),
    onRun: () => startRun(),
  });
  const loadDraft = () => editor.load(load(draftKey()) ?? STARTERS[language.value], language.value);
  language.addEventListener("change", () => {
    save("language", language.value);
    loadDraft();
  });
  const reset = h("button", { type: "button", class: "btn ghost small end", text: "Reset code" });
  reset.addEventListener("click", () => {
    if (!confirm("Replace your code with the starting template?")) return;
    save(draftKey(), STARTERS[language.value]);
    loadDraft();
  });

  // ----- input -----
  const custom = h("textarea", { class: "custom-input", "aria-label": "Your own input", spellcheck: "false", placeholder: "Type the input your program should read" });
  custom.value = load(`input:${id}`) ?? problem.samples[0]?.input ?? "";
  custom.addEventListener("input", () => save(`input:${id}`, custom.value));
  custom.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    if (event.shiftKey) startRun();
    else submit();
  });
  const sampleInputs = h("div", { class: "sample-inputs" },
    problem.samples.map((sample, i) => block(`Sample ${i + 1}`, sample.input)));
  const modes = h("div", { class: "segmented", role: "group", "aria-label": "What Run uses" },
    [["samples", "Samples"], ["custom", "Your own input"]].map(([value, text]) =>
      h("button", { type: "button", "data-mode": value, text, onclick: () => chooseMode(value) })));
  function chooseMode(mode) {
    inputMode = problem.samples.length ? mode : "custom";
    for (const button of modes.children) button.setAttribute("aria-pressed", String(button.dataset.mode === inputMode));
    sampleInputs.hidden = inputMode !== "samples";
    custom.hidden = inputMode !== "custom";
  }
  chooseMode(load("arena.input") === "custom" ? "custom" : "samples");
  modes.addEventListener("click", () => save("arena.input", inputMode));

  // ----- output and result -----
  const output = h("div", { class: "run-output" });
  const verdict = h("p", { class: "verdict" });
  const detail = h("p", { class: "detail" });
  const compiler = h("pre", { class: "compiler", hidden: true });
  const past = h("ul", { class: "links" });

  const console_ = tabs("console", [
    ["input", "Input", [modes, sampleInputs, custom]],
    ["output", "Output", output],
    ["result", "Result", h("div", { "aria-live": "polite" }, verdict, detail, compiler)],
  ]);

  const runButton = h("button", { type: "button", class: "btn ghost small", text: "Run", title: "Ctrl+Shift+Enter" });
  const submitButton = h("button", { type: "button", class: "btn small", text: "Submit", title: "Ctrl+Enter" });

  const about = tabs("about", [
    ["description", "Description", [
      h("h1", { text: problem.title }),
      h("p", { class: "problem-tags" },
        h("span", { class: "tag", text: LEVEL_NAMES[current.level] }), " ",
        h("span", { class: "tag", text: current.topic })),
      h("p", { class: "limits", text: `Time limit ${problem.time_limit_ms / 1000} s · Memory limit ${problem.memory_limit_mb} MB` }),
      h("p", { class: "statement", text: problem.statement }),
      problem.samples.map((sample, i) => [
        h("h4", { text: `Sample ${i + 1}` }),
        h("div", { class: "sample" }, block("Input", sample.input), block("Output", sample.expected_output)),
      ]),
    ]],
    ["submissions", "Submissions", [past]],
  ]);

  // Only write changes, so screen readers do not repeat themselves on each poll.
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let shownRun = "";

  function render() {
    solvedTag.textContent = store.isArenaSolved(id) ? "✓ Solved" : "Not solved";
    solvedTag.className = store.isArenaSolved(id) ? "tag on" : "tag";

    const mine = history.find((entry) => entry.problemId === id);
    const [label, tone, text] = mine ? describe(mine) : ["Not submitted yet", "", ""];
    set(verdict, label);
    verdict.className = `verdict ${tone}`;
    set(detail, text);
    const message = mine?.status === "DONE" ? mine.message ?? "" : "";
    set(compiler, message);
    compiler.hidden = !message;
    submitButton.disabled = sending || Boolean(mine && !finished(mine));

    const run = runs.get(id);
    runButton.disabled = startingRun || Boolean(run && !runFinished(run));
    // Redrawn only when something changed, so that scrolling is not lost.
    const state = run ? `${run.id} ${run.status} ${run.error ?? ""} ${Date.now() - run.sentAt > 8000}` : "";
    if (state !== shownRun || !output.hasChildNodes()) {
      shownRun = state;
      output.replaceChildren(...runView(run).filter(Boolean));
    }

    past.replaceChildren(
      ...(history.length
        ? history.slice(0, 20).map((entry) => {
            const [stateText, stateTone] = describe(entry);
            return h("li", null,
              h("a", { href: `#/arena/${entry.problemId}`, text: `#${entry.id} ${entry.title} (${LANGUAGE_NAMES[entry.language]})` }),
              h("b", { class: stateTone, text: stateText }));
          })
        : [h("li", { class: "muted" },
            historyOwner === null
              ? h("a", { href: "#/account", text: "Sign in to submit and see your history." })
              : "No submissions yet.")]));
  }

  function refuse(panel, text) {
    console_.show(panel);
    if (panel === "output") {
      shownRun = "refused";
      output.replaceChildren(h("p", { class: "bad", text }));
      return;
    }
    set(verdict, "Not sent");
    verdict.className = "verdict bad";
    set(detail, text);
    compiler.hidden = true;
  }

  async function startRun() {
    if (runButton.disabled) return;
    if (!editor.value.trim()) return refuse("output", "Write some code first.");
    const samples = inputMode === "samples" ? problem.samples : null;
    const inputs = samples ? samples.map((s) => s.input) : [custom.value];
    startingRun = true;
    runButton.disabled = true;
    console_.show("output");
    try {
      const { id: runId } = await send("/runs", { problem_id: id, language: language.value, code: editor.value, inputs });
      const run = {
        id: runId, status: "PENDING", sentAt: Date.now(), inputs,
        expected: samples ? samples.map((s) => s.expected_output) : null,
      };
      runs.set(id, run);
      startingRun = false;
      redraw();
      followRun(run);
    } catch (error) {
      startingRun = false;
      render();
      refuse("output", error.message);
    }
  }

  async function submit() {
    if (submitButton.disabled) return;
    if (!editor.value.trim()) return refuse("result", "Write some code first.");
    if (!(await currentUser())) {
      refuse("result", "");
      detail.replaceChildren(h("a", { href: "#/account", text: "Sign in or create an account to submit." }), " Your code is kept.");
      return;
    }
    const chosen = language.value;
    sending = true;
    submitButton.disabled = true;
    console_.show("result");
    try {
      const { id: submissionId } = await send("/submissions", { problem_id: id, language: chosen, code: editor.value });
      const entry = { id: submissionId, problemId: id, title: problem.title, language: chosen, status: "PENDING", sentAt: Date.now() };
      history.unshift(entry);
      sending = false;
      redraw();
      followSubmission(entry);
    } catch (error) {
      sending = false;
      render();
      refuse("result", error.message);
    }
  }

  runButton.addEventListener("click", startRun);
  submitButton.addEventListener("click", submit);

  // ----- layout -----
  const work = h("div", { class: "ws-work" });
  const space = h("div", { class: "ws" });
  work.append(
    h("div", { class: "frame ws-pane ws-editor" },
      h("div", { class: "toolbar" }, language, reset),
      editor.node,
      h("small", { id: "keys", class: "keys", text: "Ctrl+Shift+Enter runs · Ctrl+Enter submits · Ctrl+/ comments · Esc, then Tab, leaves the editor" })),
    splitter({ target: work, variable: "--console", vertical: false, fromEnd: true, min: 20, max: 70, initial: 36, label: "Resize the input and output panel" }),
    h("div", { class: "frame ws-pane ws-console" },
      h("div", { class: "toolbar" }, console_.list, h("div", { class: "toolbar end" }, runButton, submitButton)),
      console_.panels));
  space.append(
    h("div", { class: "frame ws-pane ws-about" }, about.list, about.panels),
    splitter({ target: space, variable: "--about", vertical: true, min: 22, max: 60, initial: 38, label: "Resize the problem panel" }),
    work);

  redraw = render;
  ctx.onCleanup(() => { redraw = () => {}; });
  // The page is usable without it, so a failure is not an error.
  loadHistory().catch(() => {});
  ctx.onCleanup(store.onChange(render));
  loadDraft();
  render();

  return h("div", { class: "ws-page" },
    h("div", { class: "ws-head" },
      picker, move(-1, "◀ Prev"), move(1, "Next ▶"), solvedTag,
      h("small", { class: "muted", text: "Judged on this computer" })),
    space);
}
