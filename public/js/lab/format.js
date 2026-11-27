// Input parsing and code listings. No page code here.

/** "3, 1, 2" to [3, 1, 2], with a clear message when it cannot be. */
export function numberList(text, { min = 1, max = 12, low = -999, high = 999 } = {}) {
  const parts = String(text).split(/[\s,]+/).filter(Boolean);
  if (parts.length < min) throw new Error(`Enter at least ${min} number${min === 1 ? "" : "s"}.`);
  if (parts.length > max) throw new Error(`Use at most ${max} numbers, so the picture stays readable.`);
  return parts.map((part) => whole(part, { low, high }));
}

export function whole(text, { low = -999, high = 999, name = "Each value" } = {}) {
  const value = Number(String(text).trim());
  if (String(text).trim() === "" || !Number.isInteger(value)) throw new Error(`"${text}" is not a whole number.`);
  if (value < low || value > high) throw new Error(`${name} must be between ${low} and ${high}.`);
  return value;
}

const MARKER = /\s*(?:\/\/|#)@([\w-]+)\s*$/;

/**
 * A listing marks the lines each step refers to with a trailing "//@label"
 * (or "#@label"). Returns the clean lines and which line numbers carry a label.
 */
export function listing(source) {
  const labels = new Map();
  const lines = source.replace(/\n$/, "").split("\n").map((line, i) => {
    const marker = MARKER.exec(line);
    if (!marker) return line;
    if (!labels.has(marker[1])) labels.set(marker[1], []);
    labels.get(marker[1]).push(i);
    return line.replace(MARKER, "");
  });
  return { lines, labels, text: lines.join("\n") };
}

/** A shuffled copy. */
export function shuffled(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The first line and the one past the last of a short extract around the
 * highlighted lines: `size` lines, or a few more if the highlight is longer.
 */
export function around(highlighted, total, size = 5, most = 7) {
  const first = highlighted.length ? Math.min(...highlighted) : 0;
  const last = highlighted.length ? Math.max(...highlighted) : 0;
  const length = Math.min(total, most, Math.max(size, last - first + 3));
  const start = Math.max(0, Math.min(first - 1, total - length));
  return [start, start + length];
}

export const LANGUAGES = [
  ["cpp", "C++"],
  ["java", "Java"],
  ["python", "Python"],
  ["javascript", "JavaScript"],
];

const KEYWORDS = {
  cpp: "include using namespace int void bool char auto const for while if else return break continue struct vector string stack queue nullptr new true false cout endl size_t long short unsigned float double class struct public private protected template typename sizeof do switch case default static",
  java: "public class static void int boolean char for while if else return break continue new null true false import final",
  python: "def return for while if elif else break continue in and or not None True False class from import range len print try except finally raise with as lambda yield global nonlocal pass assert del is",
  javascript: "function const let var for while if else return break continue new null true false of class",
};

/** Splits one line into [kind, text] pieces for syntax colouring. */
export function tokens(line, language) {
  const keywords = new Set(KEYWORDS[language].split(" "));
  const comment = language === "python" ? "#" : "//";
  const pattern = new RegExp(
    `(${comment}.*$)|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')|\\b(\\d+)\\b|([A-Za-z_]\\w*)`,
    "g",
  );
  const out = [];
  let last = 0;
  for (const match of line.matchAll(pattern)) {
    if (match.index > last) out.push(["", line.slice(last, match.index)]);
    const [text, isComment, isString, isNumber, word] = match;
    const kind = isComment ? "comment" : isString ? "string" : isNumber ? "number" : keywords.has(word) ? "keyword" : "";
    out.push([kind, text]);
    last = match.index + text.length;
  }
  if (last < line.length) out.push(["", line.slice(last)]);
  return out;
}
