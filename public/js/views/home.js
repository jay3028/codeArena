import { h, svg, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { categoryGrid, companyCard, patternExplorer, sectionHead } from "../components.js";
import { dashboard } from "./dashboard.js";
import { LESSONS, MODULES } from "../lab/curriculum.js";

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

const stat = (href, value, label, note) =>
  h("a", { class: "frame glow stat", href },
    h("strong", { text: number(value) }), h("span", { text: label }), note && h("small", { text: note }));

export async function home(_params, ctx) {
  const stage = h("div", { class: "hero-stage" }, heroImage(), heroLines());
  const hero = h("section", { class: "hero" },
    h("h1", { text: "The ultimate DSA arena" }),
    h("div", { class: "hero-plate" },
      h("p", { text: "Master coding patterns. Conquer algorithmic challenges. Prepare for the world's top tech companies." }),
      h("div", { class: "hero-actions" },
        h("a", { class: "btn", href: "#/problems", text: "Start practicing" }),
        h("a", { class: "btn ghost", href: "#/companies", text: "Explore companies" }))),
    stage);
  parallax(ctx, stage);

  const rest = h("div", null, h("p", { class: "loading", text: "Loading the question data…" }));

  // The hero shows at once; the data sections follow when loaded.
  (async () => {
    try {
      const [{ problems, bySlug }, companies, patterns] = await Promise.all([
        data.catalog(), data.companies(), data.patterns(),
      ]);
      if (!ctx.alive()) return;

      const solvedStat = h("div", null);
      const drawSolved = () => solvedStat.replaceChildren(
        stat("#/dashboard", store.solved().length, "Problems you have solved", "Marked in this browser"));
      drawSolved();
      solvedStat.className = "stat-slot";
      ctx.onCleanup(store.onChange(drawSolved));

      const featured = data.FEATURED.map((id) => companies.find((c) => c.id === id)).filter(Boolean);
      const tracking = await dashboard(ctx, { problems, bySlug, companies }, { compact: true });
      if (!ctx.alive()) return;

      rest.replaceChildren(
        h("section", { class: "section reveal" },
          sectionHead("Your next level starts here", "Counted from the imported question data."),
          h("div", { class: "stats" },
            stat("#/problems", problems.length, "Coding problems"),
            stat("#/patterns", patterns.length, "DSA patterns"),
            stat("#/companies", companies.length, "Companies covered"),
            solvedStat)),
        h("section", { class: "section reveal" },
          sectionHead("Learn it by watching it",
            `The Learning Lab steps through real algorithms: ${LESSONS.length} lessons ready, across a ${MODULES.length}-module curriculum.`,
            h("a", { class: "btn", href: "#/learn", text: "Open the lab" })),
          h("div", { class: "chips" }, LESSONS.map((l) => h("a", { class: "chip", href: `#/learn/${l.id}`, text: l.title })))),
        h("section", { class: "section reveal" },
          sectionHead("Enter the DSA arena", "Pick a battleground. A problem can belong to more than one."),
          categoryGrid(problems)),
        h("section", { class: "section reveal" },
          sectionHead("Master the patterns", "Learn the shape of a problem once and recognise it everywhere.",
            h("a", { class: "btn ghost small", href: "#/patterns", text: "All patterns" })),
          patternExplorer(ctx, patterns, bySlug)),
        h("section", { class: "section reveal" },
          sectionHead("Prepare for the big leagues", "Questions reported for each company, from the public dataset.",
            h("a", { class: "btn ghost small", href: "#/companies", text: `All ${number(companies.length)} companies` })),
          h("div", { class: "companies" }, featured.map(companyCard))),
        h("section", { class: "section reveal" },
          sectionHead("Track your progress", "Mark problems as solved and watch the arena light up.",
            h("a", { class: "btn ghost small", href: "#/dashboard", text: "Open dashboard" })),
          tracking));
      ctx.reveal(rest);
    } catch (error) {
      if (ctx.alive()) rest.replaceChildren(h("p", { class: "notice", text: error.message }));
    }
  })();

  return h("div", null, hero, rest);
}
