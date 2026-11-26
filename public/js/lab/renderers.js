// Draws one state of an algorithm. A state's view is a list of parts, each with
// a `kind`. Colour is never the only signal: states also carry text or shape.
import { h, svg } from "../dom.js";

const caption = (text) => text && h("p", { class: "viz-caption", text });

/** { kind: "array", values, marks: {i: tone}, pointers: {name: i}, bars, range: [lo, hi] } */
function array({ values, marks = {}, pointers = {}, bars = false, range, label }) {
  const peak = Math.max(1, ...values.map((v) => Math.abs(v)));
  const names = (i) => Object.entries(pointers).filter(([, at]) => at === i).map(([name]) => name);
  // A pointer can stand just past either end (lo = n, hi = -1).
  const before = Object.entries(pointers).filter(([, at]) => at < 0).map(([name]) => name);
  const after = Object.entries(pointers).filter(([, at]) => at >= values.length).map(([name]) => name);
  const outside = (list) => list.length > 0 && h("div", { class: "cell ghost-cell" }, h("span", { class: "pointers", text: `${list.join(" ")} ↓` }), h("span", { class: "box", text: "·" }), h("span", { class: "index", text: "" }));
  return h("div", null, caption(label),
    h("div", { class: `viz-array${bars ? " bars" : ""}` },
      outside(before),
      values.map((value, i) => {
        const tone = marks[i] ?? "";
        const outsideRange = range && (i < range[0] || i > range[1]);
        return h("div", { class: `cell ${tone}${outsideRange ? " out" : ""}` },
          h("span", { class: "pointers", text: names(i).length ? `${names(i).join(" ")} ↓` : "" }),
          bars && h("span", { class: "bar", vars: { "--size": `${12 + (68 * Math.abs(value)) / peak}px` } }),
          h("span", { class: "box", text: value }),
          h("span", { class: "index", text: i }));
      }),
      outside(after)));
}

/** { kind: "chips", label, items, active } : queues, stacks, output and the like. */
function chips({ label, items, active, empty = "empty" }) {
  return h("div", null, caption(label),
    h("div", { class: "viz-chips" },
      items.length
        ? items.map((item, i) => h("span", { class: i === active ? "chip-box active" : "chip-box", text: item }))
        : h("span", { class: "viz-empty", text: empty })));
}

function arrow(x1, y1, x2, y2, tone = "") {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (offset) => `${x2 - 9 * Math.cos(angle - offset)},${y2 - 9 * Math.sin(angle - offset)}`;
  return svg("g", { class: `arrow ${tone}` },
    svg("line", { x1, y1, x2, y2 }),
    svg("polygon", { points: `${x2},${y2} ${head(0.45)} ${head(-0.45)}` }));
}

/** { kind: "list", values, next: [index or null], pointers: {name: index or null}, marks } */
function list({ values, next, pointers = {}, marks = {}, label }) {
  const gap = 92;
  const width = values.length * gap + 70;
  const x = (i) => 62 + i * gap;
  const drawing = svg("svg", { class: "viz-svg", viewBox: `0 0 ${width} 118`, role: "img", "aria-label": "Linked list" });
  drawing.style.minWidth = `${Math.min(width, 560)}px`;
  next.forEach((to, i) => {
    if (to === null) return;
    const forward = to > i;
    drawing.append(arrow(x(i) + (forward ? 20 : -20), forward ? 50 : 66, x(to) + (forward ? -20 : 20), forward ? 50 : 66, forward ? "" : "turned"));
  });
  values.forEach((value, i) => {
    const names = Object.entries(pointers).filter(([, at]) => at === i).map(([name]) => name);
    drawing.append(svg("g", { class: `node ${marks[i] ?? ""}` },
      svg("rect", { x: x(i) - 20, y: 38, width: 40, height: 40 }),
      svg("text", { x: x(i), y: 63 }, value),
      next[i] === null ? svg("text", { class: "small", x: x(i), y: 92 }, "→ null") : "",
      svg("text", { class: "pointer", x: x(i), y: 24 }, names.join(" "))));
  });
  const nowhere = Object.entries(pointers).filter(([, at]) => at === null).map(([name]) => name);
  if (nowhere.length) drawing.append(svg("text", { class: "small", x: 8, y: 112, "text-anchor": "start" }, `${nowhere.join(", ")} = null`));
  return h("div", null, caption(label), h("div", { class: "viz-scroll" }, drawing));
}

function circles(drawing, points, marks, labels) {
  points.forEach(([x, y], i) => {
    if (x === null) return;
    drawing.append(svg("g", { class: `node ${marks[i] ?? ""}` },
      svg("circle", { cx: x, cy: y, r: 19 }),
      svg("text", { x, y: y + 5 }, labels[i]),
      marks[i] === "current" ? svg("circle", { class: "halo", cx: x, cy: y, r: 25 }) : ""));
  });
}

/** { kind: "tree", values, left: [], right: [], root, marks } */
function tree({ values, left, right, root, marks = {}, label }) {
  // In-order position gives each node its own column.
  const points = values.map(() => [null, null]);
  let column = 0;
  let depth = 0;
  const place = (node, level) => {
    if (node === null) return;
    place(left[node], level + 1);
    points[node] = [32 + column++ * 54, 32 + level * 66];
    depth = Math.max(depth, level);
    place(right[node], level + 1);
  };
  place(root, 0);
  const width = Math.max(1, column) * 54 + 10;
  const drawing = svg("svg", { class: "viz-svg", viewBox: `0 0 ${width} ${depth * 66 + 70}`, role: "img", "aria-label": "Binary tree" });
  drawing.style.maxWidth = `${width * 1.4}px`;
  values.forEach((_, i) => {
    for (const child of [left[i], right[i]]) {
      if (child === null) continue;
      drawing.append(svg("line", { class: "edge", x1: points[i][0], y1: points[i][1], x2: points[child][0], y2: points[child][1] }));
    }
  });
  circles(drawing, points, marks, values);
  return h("div", null, caption(label), drawing);
}

/** { kind: "graph", count, edges: [[a, b]], marks, active: [a, b] } */
function graph({ count, edges, marks = {}, active, label }) {
  const points = Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return [170 + 125 * Math.cos(angle), 160 + 125 * Math.sin(angle)];
  });
  const drawing = svg("svg", { class: "viz-svg graph", viewBox: "0 0 340 320", role: "img", "aria-label": "Graph" });
  for (const [a, b] of edges) {
    const on = active && ((active[0] === a && active[1] === b) || (active[0] === b && active[1] === a));
    drawing.append(svg("line", { class: on ? "edge active" : "edge", x1: points[a][0], y1: points[a][1], x2: points[b][0], y2: points[b][1] }));
  }
  circles(drawing, points, marks, points.map((_, i) => i));
  return h("div", null, caption(label), drawing);
}

const KINDS = { array, chips, list, tree, graph };

export function draw(parts) {
  return h("div", { class: "viz" }, parts.map((part) => KINDS[part.kind](part)));
}

/** What the tones mean, for the legend under the picture. */
export const TONES = [
  ["current", "Being looked at"],
  ["compare", "Compared"],
  ["done", "Finished"],
  ["waiting", "Waiting"],
];
