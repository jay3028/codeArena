// What the editor does with a key press, bracket matching and output
// comparison. No page code here: the check script uses it too.

const STEP = "    ";
const PAIRS = { "(": ")", "[": "]", "{": "}" };
const CLOSERS = new Set(Object.values(PAIRS));
const QUOTES = new Set(['"', "'"]);

const lineStart = (text, at) => text.lastIndexOf("\n", at - 1) + 1;
const lineEnd = (text, at) => {
  const end = text.indexOf("\n", at);
  return end < 0 ? text.length : end;
};

/** Replace [from, to) with `insert`, then select [start, end]. */
const edit = (from, to, insert, start, end = start) => ({ from, to, insert, start, end });

/** Rewrites every line the selection touches. */
function lines(text, start, end, change) {
  const from = start === 0 ? 0 : lineStart(text, start);
  // A selection ending at the start of a line does not include that line.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const to = lineEnd(text, last);
  const before = text.slice(from, to).split("\n");
  const after = change(before);
  const insert = after.join("\n");
  const shift = after[0].length - before[0].length;
  if (start === end) {
    const at = Math.max(from, start + shift);
    return edit(from, to, insert, at);
  }
  return edit(from, to, insert, from, from + insert.length);
}

const indent = (rows) => rows.map((row) => (row ? STEP + row : row));
const outdent = (rows) => rows.map((row) => row.replace(/^( {1,4}|\t)/, ""));

function toggleComment(rows, language) {
  const mark = language === "python" ? "#" : "//";
  const code = rows.filter((row) => row.trim());
  if (code.every((row) => row.trimStart().startsWith(mark))) {
    return rows.map((row) => row.replace(new RegExp(`^(\\s*)${mark} ?`), "$1"));
  }
  const depth = Math.min(...code.map((row) => row.length - row.trimStart().length));
  return rows.map((row) => (row.trim() ? `${row.slice(0, depth)}${mark} ${row.slice(depth)}` : row));
}

/**
 * The edit for a key, or null to leave the key to the browser.
 * `key` is a KeyboardEvent key, "Shift+Tab" or "Comment".
 */
export function keyEdit({ text, start, end }, key, language) {
  const selected = start !== end;
  const next = text[end] ?? "";
  const previous = text[start - 1] ?? "";
  const head = text.slice(lineStart(text, start), start);

  if (key === "Comment") return lines(text, start, end, (rows) => toggleComment(rows, language));
  if (key === "Shift+Tab") return lines(text, start, end, outdent);
  if (key === "Tab") {
    if (text.slice(start, end).includes("\n")) return lines(text, start, end, indent);
    const spaces = " ".repeat(STEP.length - (head.length % STEP.length));
    return edit(start, end, spaces, start + spaces.length);
  }

  if (key === "Enter") {
    const margin = head.match(/^[ \t]*/)[0];
    const opens = language === "python" ? /[([{:]\s*$/ : /[([{]\s*$/;
    const inner = margin + (opens.test(head) ? STEP : "");
    // Between a pair, the closer gets a line of its own.
    const between = !selected && PAIRS[previous] && PAIRS[previous] === next;
    const insert = `\n${inner}${between ? `\n${margin}` : ""}`;
    return edit(start, end, insert, start + 1 + inner.length);
  }

  if (key === "Backspace") {
    if (selected || start === 0) return null;
    if ((PAIRS[previous] && PAIRS[previous] === next) || (QUOTES.has(previous) && previous === next)) {
      return edit(start - 1, start + 1, "", start - 1);
    }
    if (head && !head.trim() && !head.includes("\t")) {
      const remove = head.length % STEP.length || STEP.length;
      return edit(start - remove, start, "", start - remove);
    }
    return null;
  }

  if (PAIRS[key] || QUOTES.has(key)) {
    // Typing a quote just before the same quote steps over it.
    if (!selected && QUOTES.has(key) && next === key) return edit(start, start, "", start + 1);
    if (selected) {
      const close = PAIRS[key] ?? key;
      return edit(start, end, key + text.slice(start, end) + close, start + 1, end + 1);
    }
    // Pair only where something new is being started.
    if (next && !/[\s)\]},;:]/.test(next)) return null;
    // An apostrophe after a word, and the end of a string, stay single.
    if (QUOTES.has(key) && /[\w"'\\]/.test(previous)) return null;
    return edit(start, start, key + (PAIRS[key] ?? key), start + 1);
  }

  if (CLOSERS.has(key) && !selected) {
    if (next === key) return edit(start, start, "", start + 1);
    // A closer alone on its line moves back one level.
    if (head && !head.trim() && head.endsWith(STEP)) {
      return edit(start - STEP.length, start, key, start - STEP.length + 1);
    }
  }
  return null;
}

/** True at positions inside a string or a comment. */
function quietPositions(text, language) {
  const quiet = new Uint8Array(text.length);
  const line = language === "python" ? "#" : "//";
  for (let i = 0; i < text.length; i++) {
    let end = i;
    if (text.startsWith(line, i)) {
      end = lineEnd(text, i);
    } else if (language !== "python" && text.startsWith("/*", i)) {
      const close = text.indexOf("*/", i + 2);
      end = close < 0 ? text.length : close + 2;
    } else if (QUOTES.has(text[i])) {
      for (end = i + 1; end < text.length && text[end] !== text[i] && text[end] !== "\n"; end++) {
        if (text[end] === "\\") end++;
      }
      end++;
    } else continue;
    quiet.fill(1, i, end);
    i = end - 1;
  }
  return quiet;
}

/**
 * The positions of the bracket beside the caret and its partner, or null.
 * Brackets in strings and comments do not count.
 */
export function matchBracket(text, caret, language) {
  const quiet = quietPositions(text, language);
  const isBracket = (i) => i >= 0 && !quiet[i] && (PAIRS[text[i]] !== undefined || CLOSERS.has(text[i]));
  const at = isBracket(caret - 1) ? caret - 1 : isBracket(caret) ? caret : null;
  if (at === null) return null;

  const own = text[at];
  const forward = PAIRS[own] !== undefined;
  const partner = forward ? PAIRS[own] : Object.keys(PAIRS).find((open) => PAIRS[open] === own);
  let depth = 0;
  for (let i = at; i >= 0 && i < text.length; i += forward ? 1 : -1) {
    if (quiet[i]) continue;
    if (text[i] === own) depth++;
    else if (text[i] === partner && --depth === 0) return forward ? [at, i] : [i, at];
  }
  return null;
}

/** The judge's rule for comparing output (src/judge/judge.ts). */
export function normalise(output) {
  return output
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}
