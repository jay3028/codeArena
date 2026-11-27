// The local judge: write code, submit it, watch the verdict. Everything from the
// server is shown as text: compiler messages are built from user code.
import { h } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";

const STARTERS = {
  python: "# Read from standard input and print the answer.\n",
  cpp: "#include <iostream>\nusing namespace std;\n\nint main() {\n    \n}\n",
};

const VERDICTS = {
  ACCEPTED: ["Accepted", "good"],
  WRONG_ANSWER: ["Wrong answer", "bad"],
  TIME_LIMIT_EXCEEDED: ["Time limit exceeded", "warn"],
  RUNTIME_ERROR: ["Runtime error", "bad"],
  COMPILATION_ERROR: ["Compilation error", "warn"],
};

// Storage can be unavailable (private windows), so it is only a convenience.
function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* not important */ }
}

// Submissions of this visit, newest first. Kept here so that leaving the page
// and coming back does not lose them.
const history = [];
let redraw = () => {};

async function api(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Cannot reach the server. Is `npm run dev` running?");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `The server answered ${response.status}`);
  return body;
}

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

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function follow(entry) {
  const giveUpAt = Date.now() + 5 * 60000;
  while (!finished(entry)) {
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

export async function arena(params, ctx) {
  const problems = await data.arenaProblems();
  if (!problems.length) throw new Error("There are no problems yet. Run `npm run seed`.");
  const wanted = Number(params.id);
  const id = problems.some((p) => p.id === wanted) ? wanted : problems[0].id;
  const problem = await api(`/problems/${id}`);

  let sending = false;

  const language = h("select", { id: "language", "aria-label": "Language" },
    h("option", { value: "python", text: "Python" }), h("option", { value: "cpp", text: "C++" }));
  if (Object.hasOwn(STARTERS, load("language") ?? "")) language.value = load("language");

  const gutter = h("pre", { "aria-hidden": "true" });
  const code = h("textarea", { id: "code", "aria-label": "Source code", "aria-describedby": "keys", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off" });
  const reset = h("button", { type: "button", class: "btn ghost small end", text: "Reset code" });
  const submitButton = h("button", { type: "button", class: "btn end", text: "Submit" });
  const verdict = h("p", { class: "verdict" });
  const detail = h("p", { class: "detail" });
  const compiler = h("pre", { class: "compiler", hidden: true });
  const past = h("ul", { class: "links" });

  const draftKey = () => `draft:${id}:${language.value}`;
  const updateGutter = () => {
    const lines = code.value.split("\n").length;
    gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
    gutter.scrollTop = code.scrollTop;
  };
  const loadDraft = () => {
    code.value = load(draftKey()) ?? STARTERS[language.value];
    updateGutter();
  };

  // Only write changes, so screen readers do not repeat themselves on each poll.
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  function render() {
    const mine = history.find((entry) => entry.problemId === id);
    const [label, tone, text] = mine ? describe(mine) : ["Not submitted yet", "", ""];
    set(verdict, label);
    verdict.className = `verdict ${tone}`;
    set(detail, text);
    const message = mine?.status === "DONE" ? mine.message ?? "" : "";
    set(compiler, message);
    compiler.hidden = !message;
    submitButton.disabled = sending || Boolean(mine && !finished(mine));

    past.replaceChildren(
      ...(history.length
        ? history.slice(0, 10).map((entry) => {
            const [state, stateTone] = describe(entry);
            const hint = waitingLong(entry) ? " Is the worker running?" : "";
            return h("li", null,
              h("a", { href: `#/arena/${entry.problemId}`, text: `#${entry.id} ${entry.title} (${entry.language === "cpp" ? "C++" : "Python"})` }),
              h("b", { class: stateTone, text: state + hint }));
          })
        : [h("li", { class: "muted", text: "No submissions yet." })]));
  }

  function notSent(text) {
    set(verdict, "Not sent");
    verdict.className = "verdict bad";
    set(detail, text);
    compiler.hidden = true;
  }

  async function submit() {
    if (submitButton.disabled) return;
    if (!code.value.trim()) return notSent("Write some code first.");
    const chosen = language.value;
    sending = true;
    submitButton.disabled = true;
    try {
      const { id: submissionId } = await api("/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ problem_id: id, language: chosen, code: code.value }),
      });
      const entry = { id: submissionId, problemId: id, title: problem.title, language: chosen, status: "PENDING", sentAt: Date.now() };
      history.unshift(entry);
      sending = false;
      redraw();
      follow(entry);
    } catch (error) {
      sending = false;
      render();
      notSent(error.message);
    }
  }

  function insert(text) {
    // execCommand keeps the browser's undo history, unlike setting .value.
    if (!document.execCommand("insertText", false, text)) {
      code.setRangeText(text, code.selectionStart, code.selectionEnd, "end");
      code.dispatchEvent(new Event("input"));
    }
  }

  let tabLeavesEditor = false;
  code.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      tabLeavesEditor = true;
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && !tabLeavesEditor) {
      event.preventDefault();
      insert("    ");
    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const before = code.value.slice(0, code.selectionStart);
      const line = before.slice(before.lastIndexOf("\n") + 1);
      const indent = line.match(/^[ \t]*/)[0];
      insert("\n" + indent + (/[{:]\s*$/.test(line) ? "    " : ""));
    }
    tabLeavesEditor = false;
  });
  code.addEventListener("input", () => {
    updateGutter();
    save(draftKey(), code.value);
  });
  code.addEventListener("scroll", () => { gutter.scrollTop = code.scrollTop; });
  language.addEventListener("change", () => {
    save("language", language.value);
    loadDraft();
  });
  reset.addEventListener("click", () => {
    if (!confirm("Replace your code with the starting template?")) return;
    code.value = STARTERS[language.value];
    save(draftKey(), code.value);
    updateGutter();
  });
  submitButton.addEventListener("click", submit);

  redraw = render;
  ctx.onCleanup(() => { redraw = () => {}; });
  loadDraft();
  render();

  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null,
        h("h1", { class: "page-title", text: "Code arena" }),
        h("p", { text: "These problems are judged on this computer. Needs the worker: npm run worker." }))),
    h("div", { class: "judge" },
      h("nav", { class: "frame pad", "aria-label": "Judged problems" },
        h("h3", { text: "Problems" }),
        h("ul", { class: "judge-list" },
          problems.map((p) => h("li", null,
            h("a", { href: `#/arena/${p.id}`, "aria-current": String(p.id === id), text: p.title }))))),
      h("article", { class: "frame pad" },
        h("h3", { text: problem.title }),
        h("p", { class: "limits", text: `Time limit ${problem.time_limit_ms / 1000} s · Memory limit ${problem.memory_limit_mb} MB` }),
        h("p", { class: "statement", text: problem.statement }),
        problem.samples.map((sample, i) => [
          h("h4", { text: `Sample ${i + 1}` }),
          h("div", { class: "sample" },
            h("div", null, h("span", { text: "Input" }), h("pre", { text: sample.input })),
            h("div", null, h("span", { text: "Output" }), h("pre", { text: sample.expected_output }))),
        ])),
      h("section", { class: "work", "aria-label": "Your solution" },
        h("div", { class: "frame pad" },
          h("div", { class: "toolbar" }, language, reset),
          h("div", { class: "editor" }, gutter, code),
          h("div", { class: "toolbar" },
            h("small", { id: "keys", text: "Ctrl+Enter submits. Press Esc, then Tab, to leave the editor." }),
            submitButton)),
        h("div", { class: "frame pad", "aria-live": "polite" }, h("h3", { text: "Verdict" }), verdict, detail, compiler),
        h("div", { class: "frame pad" }, h("h3", { text: "This session" }), past))));
}
