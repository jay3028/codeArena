// Checks the workspace editor's key handling, bracket matching and output
// comparison. Needs no server or Docker.
import { keyEdit, matchBracket, normalise } from "../public/js/workspace/editing.js";

let failures = 0;
function check(name, passed, detail) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) {
    failures++;
    if (detail !== undefined) console.log(detail);
  }
}

// "|" is the caret; a second "|" ends a selection.
function press(marked, key, language = "cpp") {
  const start = marked.indexOf("|");
  const second = marked.indexOf("|", start + 1);
  const text = marked.replaceAll("|", "");
  const end = second < 0 ? start : second - 1;
  const edit = keyEdit({ text, start, end }, key, language);
  if (!edit) return null;
  const out = text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
  return edit.start === edit.end
    ? `${out.slice(0, edit.start)}|${out.slice(edit.start)}`
    : `${out.slice(0, edit.start)}|${out.slice(edit.start, edit.end)}|${out.slice(edit.end)}`;
}

// [what, text before, key, expected text after (null: the browser handles it), language]
const cases = [
  ["an opening bracket brings its closer", "f|", "(", "f(|)"],
  ["no closer in front of a word", "|x", "(", null],
  ["typing the closer steps over it", "f(|)", ")", "f()|"],
  ["brackets wrap a selection", "|a + b|", "(", "(|a + b|)"],
  ["quotes pair", "s = |", '"', 's = "|"'],
  ["an apostrophe after a word stays single", "don|", "'", null],
  ["backspace removes an empty pair", "f(|)", "Backspace", "f|"],
  ["backspace removes one indent level", "        |x", "Backspace", "    |x"],
  ["backspace inside text is left alone", "ab|", "Backspace", null],
  ["enter keeps the indent", "    x = 1;|", "Enter", "    x = 1;\n    |"],
  ["enter after a brace indents", "if (a) {|", "Enter", "if (a) {\n    |"],
  ["enter between braces opens a block", "int main() {|}", "Enter", "int main() {\n    |\n}"],
  ["enter after a colon indents Python", "def f():|", "Enter", "def f():\n    |", "python"],
  ["a colon means nothing to C++", "case 1:|", "Enter", "case 1:\n|"],
  ["a closer alone on its line moves back", "{\n    |", "}", "{\n}|"],
  ["tab goes to the next stop", "ab|", "Tab", "ab  |"],
  ["tab indents selected lines", "|a\nb|", "Tab", "|    a\n    b|"],
  ["shift+tab outdents the line", "    a|", "Shift+Tab", "a|"],
  ["shift+tab on the first line start", "|    a", "Shift+Tab", "|a"],
  ["comment a line", "    x();|", "Comment", "    // x();|"],
  ["uncomment a line", "    # x = 1|", "Comment", "    x = 1|", "python"],
  ["comment several lines at their common depth", "|  a\n    b|", "Comment", "|  // a\n  //   b|"],
  ["other keys are left to the browser", "a|", "x", null],
];
for (const [what, before, key, after, language] of cases) {
  const got = press(before, key, language);
  check(what, got === after, { before, key, expected: after, got });
}

const pair = (text, caret, language = "cpp") => JSON.stringify(matchBracket(text, caret, language));
check("the bracket before the caret finds its partner", pair("a(b[c])", 7) === "[1,6]" && pair("a(b[c])", 2) === "[1,6]" && pair("a(b[c])", 4) === "[3,5]");
check("brackets in strings and comments do not count",
  pair('f(")")', 6) === "[1,5]" && pair("f( // )\n)", 9) === "[1,8]" && pair("f( /* ) */ )", 12) === "[1,11]" && pair("f( # )\n)", 8, "python") === "[1,7]");
check("an unmatched bracket matches nothing", pair("(a", 1) === "null" && pair("abc", 1) === "null");

check("output comparison ignores line endings and trailing space, nothing else",
  normalise("1 \r\n2\r\n\r\n") === "1\n2" && normalise(" 1") !== normalise("1") && normalise("a\n\nb") !== normalise("a\nb"));

console.log(failures ? `${failures} check(s) failed.` : "All workspace checks passed.");
process.exitCode = failures ? 1 : 0;
