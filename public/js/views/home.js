// The front page: what this is, where to start, and where you stopped.
// It loads no question data, so it appears at once.
import { h, svg } from "../dom.js";
import * as store from "../store.js";
import { LESSONS, MODULES, lessonById } from "../lab/curriculum.js";

function heroImage() {
  const image = h("img", {
    class: "hero-image",
    alt: "A developer in a gaming chair, coding on two monitors in a room lit pink and red",
    width: "2720",
    height: "1536",
    fetchpriority: "high",
  });
  const sources = ["/images/hero-developer.jpg", "/images/hero-developer.png", "/images/hero-developer.webp"];
  image.addEventListener("error", () => {
    if (sources.length) {
      image.src = sources.shift();
      return;
    }
    // Say plainly that the picture is missing instead of faking one.
    image.replaceWith(
      h("div", { class: "hero-missing" },
        h("b", { text: "Hero image not added yet" }),
        h("span", null, "Save the developer image as ", h("code", { text: "public/images/hero-developer.jpg" }), " and reload.")));
  });
  image.src = sources.shift();
  return image;
}

// Thin angled lines framing the picture, with a light running along two of them.
function heroLines() {
  const paths = [
    "M0 6 L8 22 L8 70 L0 82",
    "M100 4 L92 18 L92 72 L100 88",
    "M8 22 L18 22",
    "M92 72 L80 72",
    "M0 94 L30 94 L34 99 L66 99 L70 94 L100 94",
  ];
  const lines = svg("svg", { class: "hero-lines", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" });
  for (const d of paths) lines.append(svg("path", { d }));
  for (const d of [paths[0], paths[1]]) lines.append(svg("path", { d, class: "run", pathLength: "100" }));
  return lines;
}

function parallax(ctx, stage) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let waiting = false;
  const move = () => {
    waiting = false;
    const image = stage.querySelector(".hero-image");
    if (image) image.style.translate = `0 ${Math.min(scrollY * 0.08, 48)}px`;
  };
  const onScroll = () => {
    if (!waiting) {
      waiting = true;
      requestAnimationFrame(move);
    }
  };
  addEventListener("scroll", onScroll, { passive: true });
  ctx.onCleanup(() => removeEventListener("scroll", onScroll));
}

/** Only for someone who has done something here before. */
function resume() {
  const last = lessonById(store.lastLesson());
  if (!last && !store.solved().length && !store.arenaSolved().length) return null;
  return h("section", { class: "section" },
    h("div", { class: "frame pad" },
      h("h4", { text: "Welcome back" }),
      h("h3", { text: last ? last.title : "Carry on where you stopped" }),
      h("div", { class: "filters" },
        last ? h("a", { class: "btn small", href: `#/learn/${last.id}`, text: "Resume lesson" }) : null,
        h("a", { class: "btn ghost small", href: "#/study", text: "What to do today" }))));
}

const step = (href, title, text) =>
  h("a", { class: "frame glow pad", href }, h("h3", { text: title }), h("p", { class: "muted", text }));

export async function home(_params, ctx) {
  const stage = h("div", { class: "hero-stage" }, heroImage(), heroLines());
  const hero = h("section", { class: "hero" },
    h("h1", { text: "The ultimate DSA arena" }),
    h("div", { class: "hero-plate" },
      h("p", { text: "Watch algorithms run, solve problems and remember what you learn." }),
      h("div", { class: "hero-actions" },
        h("a", { class: "btn", href: `#/learn/${LESSONS[0].id}`, text: "Start learning" }),
        h("a", { class: "btn ghost", href: "#/practice", text: "Practise" }))),
    stage);
  parallax(ctx, stage);

  return h("div", null,
    hero,
    resume(),
    h("section", { class: "section reveal" },
      h("div", { class: "section-head" },
        h("div", null,
          h("h2", { text: "How it works" }),
          h("p", { text: `${LESSONS.length} lessons are ready, in a ${MODULES.length}-module curriculum.` }))),
      h("div", { class: "roadmaps" },
        step("#/learn", "1. Learn", "Follow each algorithm step by step on your own input."),
        step("#/practice", "2. Practise", "Solve here, name patterns and work through company lists."),
        step("#/study", "3. Remember", "Reviews come back after a gap that grows as you remember."),
        step("#/dashboard", "4. Track", "See what you have done, saved in this browser."))));
}
