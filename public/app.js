// The CodeArena page. Everything from the server is shown with textContent:
// compiler messages are built from user code and must never become HTML.
"use strict";

const $ = (id) => document.getElementById(id);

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

let problem = null; // the problem on screen
let sending = false;

// Storage can be unavailable (private windows), so it is only a convenience.
function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* not important */ }
}

const history = []; // newest first

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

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

// ---- editor ----

const code = $("code");
const draftKey = () => `draft:${problem.id}:${$("language").value}`;

function updateGutter() {
  const lines = code.value.split("\n").length;
  $("gutter").textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  $("gutter").scrollTop = code.scrollTop;
}

function loadDraft() {
  code.value = load(draftKey()) ?? STARTERS[$("language").value];
  code.scrollTop = 0;
  updateGutter();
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
  if (problem) save(draftKey(), code.value);
});
code.addEventListener("scroll", () => { $("gutter").scrollTop = code.scrollTop; });

$("language").addEventListener("change", () => {
  save("language", $("language").value);
  if (problem) loadDraft();
});

$("reset").addEventListener("click", () => {
  if (!problem || !confirm("Replace your code with the starting template?")) return;
  code.value = STARTERS[$("language").value];
  save(draftKey(), code.value);
  updateGutter();
});

// ---- problems ----

function showSamples(samples) {
  const box = $("samples");
  box.replaceChildren();
  samples.forEach((sample, index) => {
    const pair = element("div", undefined, "sample");
    for (const [label, text] of [["Input", sample.input], ["Output", sample.expected_output]]) {
      const part = element("div");
      part.append(element("span", label), element("pre", text));
      pair.append(part);
    }
    box.append(element("h3", `Sample ${index + 1}`), pair);
  });
}

let wanted = null; // the last problem asked for; slow older replies are ignored

async function openProblem(id) {
  wanted = id;
  for (const link of document.querySelectorAll("#problem-list a")) {
    link.setAttribute("aria-current", String(link.hash === `#${id}`));
  }
  try {
    const data = await api(`/problems/${encodeURIComponent(id)}`);
    if (wanted !== id) return;
    problem = data;
    $("title").textContent = data.title;
    $("limits").textContent =
      `Time limit ${data.time_limit_ms / 1000} s · Memory limit ${data.memory_limit_mb} MB`;
    $("statement").textContent = data.statement;
    showSamples(data.samples);
    loadDraft();
  } catch (error) {
    if (wanted !== id) return;
    problem = null;
    $("title").textContent = "Could not load the problem";
    $("limits").textContent = "";
    $("statement").textContent = error.message;
    $("samples").replaceChildren();
  }
  render();
}

// ---- submitting ----

const finished = (entry) => entry.status === "DONE" || entry.status === "FAILED" || entry.error;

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
  const slow = entry.status === "PENDING" && Date.now() - entry.sentAt > 15000;
  return [label, "busy", slow ? "Still waiting. Is `npm run worker` running?" : ""];
}

function render() {
  const mine = history.find((entry) => entry.problemId === problem?.id);
  const [label, tone, detail] = mine ? describe(mine) : ["Not submitted yet", "", ""];

  // Only write changes, so screen readers do not repeat themselves on each poll.
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  set($("verdict"), label);
  $("verdict").className = `verdict ${tone}`;
  set($("detail"), detail);
  const message = mine?.status === "DONE" ? mine.message ?? "" : "";
  set($("message"), message);
  $("message").hidden = !message;

  $("submit").disabled = !problem || sending || Boolean(mine && !finished(mine));

  $("history").replaceChildren(
    ...(history.length
      ? history.slice(0, 10).map((entry) => {
          const [text, textTone] = describe(entry);
          const row = element("li");
          row.append(
            element("span", `#${entry.id} ${entry.title} (${entry.language === "cpp" ? "C++" : "Python"})`),
            element("span", text, textTone),
          );
          return row;
        })
      : [element("li", "No submissions yet.", "empty")]),
  );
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
    render();
  }
}

function showProblemWithSending(text) {
  $("verdict").textContent = "Not sent";
  $("verdict").className = "verdict bad";
  $("detail").textContent = text;
  $("message").hidden = true;
}

async function submit() {
  if ($("submit").disabled) return;
  if (!code.value.trim()) return showProblemWithSending("Write some code first.");

  const target = problem;
  const language = $("language").value;
  sending = true;
  $("submit").disabled = true;
  try {
    const { id } = await api("/submissions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ problem_id: target.id, language, code: code.value }),
    });
    const entry = {
      id, problemId: target.id, title: target.title, language,
      status: "PENDING", sentAt: Date.now(),
    };
    history.unshift(entry);
    sending = false;
    render();
    follow(entry);
  } catch (error) {
    sending = false;
    render();
    showProblemWithSending(error.message);
  }
}

$("submit").addEventListener("click", submit);

// ---- start ----

async function start() {
  const language = load("language");
  if (language && language in STARTERS) $("language").value = language;
  render();
  try {
    const problems = await api("/problems");
    if (!problems.length) throw new Error("There are no problems yet. Run `npm run seed`.");
    $("problem-list").replaceChildren(
      ...problems.map((item) => {
        const link = element("a", item.title);
        link.href = `#${item.id}`;
        const row = element("li");
        row.append(link);
        return row;
      }),
    );
    const fromAddress = () => {
      const id = Number(location.hash.slice(1));
      openProblem(problems.some((item) => item.id === id) ? id : problems[0].id);
    };
    addEventListener("hashchange", fromAddress);
    fromAddress();
  } catch (error) {
    $("title").textContent = "Could not load problems";
    $("statement").textContent = error.message;
  }
}

start();
