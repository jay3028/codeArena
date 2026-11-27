// Routing, navigation and scroll effects. Pages are chosen by the part of the
// address after "#".
import { h } from "./dom.js";
import { home } from "./views/home.js";
import * as library from "./views/library.js";
import { dashboardPage } from "./views/dashboard.js";
import { arena } from "./views/arena.js";
import { learn, roadmaps, companyRoadmap } from "./views/learn.js";
import { lessonPage } from "./views/lesson.js";
import * as study from "./views/study.js";

const ROUTES = [
  [/^\/$/, home, "home", "The ultimate DSA arena"],
  [/^\/learn$/, learn, "learn", "Learning lab"],
  [/^\/learn\/(?<id>[a-z-]+)$/, lessonPage, "learn", "Lesson"],
  [/^\/roadmaps(?:\/(?<id>[a-z]+))?$/, roadmaps, "learn", "Roadmaps"],
  [/^\/roadmaps\/company(?:\/(?<company>[a-z0-9-]+))?$/, companyRoadmap, "learn", "Company roadmap"],
  [/^\/study$/, study.studyHub, "study", "Study"],
  [/^\/study\/revise$/, study.revise, "study", "Revision"],
  [/^\/study\/flashcards$/, study.flashcards, "study", "Flashcards"],
  [/^\/study\/patterns$/, study.patternPractice, "study", "Pattern recognition"],
  [/^\/study\/plan$/, study.plan, "study", "Your plan"],
  [/^\/study\/map$/, study.knowledgeMap, "study", "Knowledge map"],
  [/^\/problems$/, library.problems, "problems", "Problems"],
  [/^\/category\/(?<id>[a-z-]+)$/, library.category, "problems", "Category"],
  [/^\/patterns(?:\/(?<id>\d+))?$/, library.patterns, "patterns", "Patterns"],
  [/^\/companies$/, library.companies, "companies", "Companies"],
  [/^\/company\/(?<id>[a-z0-9-]+)$/, library.company, "companies", "Company"],
  [/^\/dashboard$/, dashboardPage, "dashboard", "Dashboard"],
  [/^\/arena(?:\/(?<id>\d+))?$/, arena, "arena", "Code arena"],
];

const view = document.getElementById("view");
const links = document.getElementById("links");
const menu = document.querySelector(".menu");

// Sections fade in as they scroll into view.
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }
  },
  { rootMargin: "0px 0px -8% 0px" },
);
const reveal = (node) => node.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

let current = 0;
let cleanups = [];

async function route(isNavigation) {
  const address = location.hash.replace(/^#/, "") || "/";
  // Links from the first version of the judge looked like "#3".
  if (/^\d+$/.test(address)) return location.replace(`#/arena/${address}`);

  const [path, query] = address.split("?");
  const token = ++current;
  for (const cleanup of cleanups) cleanup();
  cleanups = [];
  observer.disconnect();

  const match = ROUTES.map(([pattern, ...rest]) => [pattern.exec(path), ...rest]).find(([found]) => found);
  const alive = () => token === current;
  const ctx = {
    alive,
    reveal,
    // A page that was left while still loading is cleaned up at once.
    onCleanup: (fn) => (alive() ? cleanups.push(fn) : fn()),
  };

  const section = match?.[2];
  for (const link of links.querySelectorAll("a")) {
    if (link.dataset.nav === section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  links.classList.remove("open");
  menu.setAttribute("aria-expanded", "false");
  document.title = `CodeArena · ${match?.[3] ?? "Not found"}`;

  const slow = setTimeout(() => {
    if (alive()) view.replaceChildren(h("p", { class: "loading", text: "Loading…" }));
  }, 250);

  let node;
  try {
    if (!match) throw new Error("There is no such page.");
    const params = { ...match[0].groups, ...Object.fromEntries(new URLSearchParams(query)) };
    node = await match[1](params, ctx);
  } catch (error) {
    node = h("div", { class: "notice" },
      h("p", { text: error.message }),
      h("a", { class: "btn small", href: "#/", text: "Go home" }));
  }
  clearTimeout(slow);
  if (!alive()) return;

  view.replaceChildren(node);
  reveal(view);
  if (isNavigation) {
    scrollTo({ top: 0, behavior: "instant" });
    view.focus({ preventScroll: true });
  }
}

menu.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
});
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    links.classList.remove("open");
    menu.setAttribute("aria-expanded", "false");
    menu.focus();
  }
});
// The skip link must not be read as a page address.
document.querySelector("[data-skip]").addEventListener("click", (event) => {
  event.preventDefault();
  view.focus();
});

addEventListener("hashchange", () => route(true));
route(false);
