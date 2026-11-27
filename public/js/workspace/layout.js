// Tabs and draggable dividers for the workspace.
import { h } from "../dom.js";

/**
 * `entries` are [id, title, panel]. Returns the tab buttons, the panels and
 * `show(id)`.
 */
export function tabs(name, entries) {
  const buttons = entries.map(([id, title]) =>
    h("button", { type: "button", role: "tab", id: `${name}-${id}-tab`, "aria-controls": `${name}-${id}`, text: title, onclick: () => show(id) }));
  const panels = entries.map(([id, , panel]) =>
    h("div", { class: "tab-panel", role: "tabpanel", id: `${name}-${id}`, "aria-labelledby": `${name}-${id}-tab`, tabindex: "0" }, panel));
  const list = h("div", { class: "tabs", role: "tablist" }, buttons);

  function show(wanted) {
    entries.forEach(([id], i) => {
      const on = id === wanted;
      buttons[i].setAttribute("aria-selected", String(on));
      buttons[i].tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
    });
  }
  list.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length;
    buttons[next].focus();
    show(entries[next][0]);
  });
  show(entries[0][0]);
  return { list, panels, show };
}

/**
 * A divider that sets `variable` on `target`, as a percentage of its size.
 * `fromEnd` measures from the right or bottom edge. The size is remembered.
 */
export function splitter({ target, variable, vertical, fromEnd = false, min, max, initial, label }) {
  const key = `workspace.${variable}`;
  let size = initial;
  const node = h("div", {
    class: `splitter ${vertical ? "upright" : "flat"}`,
    role: "separator",
    tabindex: "0",
    "aria-label": label,
    "aria-orientation": vertical ? "vertical" : "horizontal",
    "aria-valuemin": min,
    "aria-valuemax": max,
  });

  function set(value) {
    size = Math.round(Math.max(min, Math.min(max, value)));
    target.style.setProperty(variable, `${size}%`);
    node.setAttribute("aria-valuenow", String(size));
  }
  function remember() {
    try { localStorage.setItem(key, String(size)); } catch { /* a convenience only */ }
  }

  node.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
  });
  node.addEventListener("pointermove", (event) => {
    if (!node.hasPointerCapture(event.pointerId)) return;
    const box = target.getBoundingClientRect();
    const part = vertical ? (event.clientX - box.left) / box.width : (event.clientY - box.top) / box.height;
    set(100 * (fromEnd ? 1 - part : part));
  });
  node.addEventListener("pointerup", remember);
  node.addEventListener("keydown", (event) => {
    const [back, forward] = vertical ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    if (event.key !== back && event.key !== forward) return;
    event.preventDefault();
    set(size + (event.key === forward ? 3 : -3) * (fromEnd ? -1 : 1));
    remember();
  });

  let saved = NaN;
  try { saved = Number(localStorage.getItem(key) ?? NaN); } catch { /* use the initial size */ }
  set(Number.isFinite(saved) ? saved : initial);
  return node;
}
