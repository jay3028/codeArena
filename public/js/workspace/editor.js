// A small code editor: a transparent text box over a coloured copy of its text.
// Written here so that the page needs no library and keeps its strict content
// security policy.
import { h } from "../dom.js";
import { tokens } from "../lab/format.js";
import { keyEdit, matchBracket } from "./editing.js";

// Colouring very large files on every key press would make typing slow.
const COLOUR_LIMIT = 20_000;

export function createEditor({ label, describedBy, onInput, onSubmit, onRun }) {
  let language = "python";
  const numbers = h("div", null);
  const paint = h("div", null);
  const input = h("textarea", {
    "aria-label": label, "aria-describedby": describedBy,
    spellcheck: "false", autocomplete: "off", autocapitalize: "off", autocorrect: "off", wrap: "off",
  });
  const node = h("div", { class: "code-editor" },
    h("pre", { class: "gutter", "aria-hidden": "true" }, numbers),
    h("div", { class: "surface" },
      h("pre", { class: "paint", "aria-hidden": "true" }, paint),
      input));

  function follow() {
    paint.style.transform = `translate(${-input.scrollLeft}px, ${-input.scrollTop}px)`;
    numbers.style.transform = `translateY(${-input.scrollTop}px)`;
  }

  function render() {
    const text = input.value;
    const rows = text.split("\n");
    numbers.textContent = rows.map((_, i) => i + 1).join("\n");

    const caret = input.selectionStart === input.selectionEnd ? input.selectionStart : null;
    const colour = text.length <= COLOUR_LIMIT;
    const matched = colour && caret !== null && document.activeElement === input
      ? matchBracket(text, caret, language)
      : null;

    let offset = 0;
    paint.replaceChildren(...rows.map((row) => {
      const pieces = colour ? tokens(row, language) : [["", row]];
      const line = h("div", null);
      let at = offset;
      for (const [kind, piece] of pieces) {
        // Cut the piece around a matched bracket, if one is inside it.
        const marks = (matched ?? []).filter((m) => m >= at && m < at + piece.length);
        let done = 0;
        for (const mark of marks) {
          const i = mark - at;
          line.append(h("span", { class: kind || false, text: piece.slice(done, i) }), h("span", { class: "match", text: piece[i] }));
          done = i + 1;
        }
        const rest = piece.slice(done);
        line.append(kind ? h("span", { class: kind, text: rest }) : rest);
        at += piece.length;
      }
      // An empty line still needs its height.
      if (!row) line.append("​");
      offset += row.length + 1;
      return line;
    }));
    follow();
  }

  /** Makes an edit through the browser, so that undo keeps working. */
  function apply({ from, to, insert, start, end }) {
    if (from !== to || insert) {
      input.setSelectionRange(from, to);
      const done = insert ? document.execCommand("insertText", false, insert) : document.execCommand("delete");
      if (!done) {
        input.setRangeText(insert, from, to, "end");
        input.dispatchEvent(new Event("input"));
      }
    }
    input.setSelectionRange(start, end);
    render();
  }

  let tabLeaves = false;
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      tabLeaves = true;
      return;
    }
    const command = event.ctrlKey || event.metaKey;
    if (command && event.key === "Enter") {
      event.preventDefault();
      (event.shiftKey ? onRun : onSubmit)();
      return;
    }
    let key = event.key;
    if (command && key === "/") key = "Comment";
    else if (command && !event.altKey) return; // the browser's own shortcuts
    else if (key === "Tab") {
      if (tabLeaves) {
        tabLeaves = false;
        return;
      }
      if (event.shiftKey) key = "Shift+Tab";
    } else if (key === "Enter" && event.shiftKey) return;
    // Shift alone must not cancel "Esc, then Shift+Tab".
    if (key !== "Shift") tabLeaves = false;

    const change = keyEdit(
      { text: input.value, start: input.selectionStart, end: input.selectionEnd },
      key,
      language,
    );
    if (!change) return;
    event.preventDefault();
    apply(change);
  });
  input.addEventListener("input", () => {
    render();
    onInput(input.value);
  });
  input.addEventListener("scroll", follow);
  // Moving the caret changes which brackets are marked.
  for (const type of ["keyup", "pointerup", "focus", "blur"]) {
    input.addEventListener(type, (event) => {
      if (type !== "keyup" || /^(Arrow|Home|End|Page)/.test(event.key)) render();
    });
  }

  return {
    node,
    get value() {
      return input.value;
    },
    load(text, nextLanguage) {
      language = nextLanguage;
      input.value = text;
      input.setSelectionRange(0, 0);
      input.scrollTop = input.scrollLeft = 0;
      render();
    },
  };
}
