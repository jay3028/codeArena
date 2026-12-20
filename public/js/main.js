// Routing, navigation and scroll effects. Pages are chosen by the part of the
// address after "#".
import { h } from "./dom.js";
import { home } from "./views/home.js";
import * as library from "./views/library.js";
import { dashboardPage } from "./views/dashboard.js";
import { arena } from "./views/arena.js";
import { learn } from "./views/learn.js";
import { practice } from "./views/practice.js";
import { lessonPage } from "./views/lesson.js";
import * as study from "./views/study.js";
import { accountPage } from "./views/account.js";
import { analyticsPage } from "./views/analytics.js";
import { currentUser, onUser } from "./session.js";
import { setGoal } from "./store.js";
import "./sync.js";
import { ROADMAPS } from "./lab/curriculum.js";

const ROUTES = [
  [/^\/$/, home, "home", "The ultimate DSA arena"],
  [/^\/learn$/, learn, "learn", "Learning lab"],
  [/^\/learn\/(?<id>[a-z-]+)$/, lessonPage, "learn", "Lesson"],
  [/^\/study$/, study.studyHub, "today", "Today"],
  [/^\/study\/revise$/, study.revise, "today", "Revision"],
  [/^\/study\/flashcards$/, study.flashcards, "learn", "Flashcards"],
  [/^\/study\/plan$/, study.plan, "learn", "Your plan"],
  [/^\/study\/map$/, study.knowledgeMap, "learn", "Knowledge map"],
  [/^\/patterns(?:\/(?<id>\d+))?$/, library.patterns, "learn", "Patterns"],
  [/^\/practice$/, practice, "practice", "Practice"],
  [/^\/study\/patterns$/, study.patternPractice, "practice", "Pattern recognition"],
  [/^\/problems$/, library.problems, "practice", "Problems"],
  [/^\/category\/(?<id>[a-z-]+)$/, library.category, "practice", "Category"],
  [/^\/companies$/, library.companies, "practice", "Companies"],
  [/^\/company\/(?<id>[a-z0-9-]+)$/, library.company, "practice", "Company"],
  [/^\/arena(?:\/(?<id>\d+))?$/, arena, "practice", "Code arena"],
  [/^\/dashboard$/, dashboardPage, "progress", "Progress"],
  [/^\/analytics$/, analyticsPage, "progress", "Analytics"],
  [/^\/account$/, accountPage, "account", "Account"],
];

/** Where an address of the removed roadmap pages leads now, or null. */
function movedTo(path) {
  const company = /^\/roadmaps\/company(?:\/([a-z0-9-]+))?$/.exec(path);
  if (company) return company[1] ? `#/company/${company[1]}` : "#/companies";
  const roadmap = /^\/roadmaps(?:\/([a-z]+))?$/.exec(path);
  if (!roadmap) return null;
  if (ROADMAPS.some((r) => r.id === roadmap[1])) setGoal(roadmap[1]);
  return "#/study/plan";
}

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
  const moved = movedTo(path);
  if (moved) return location.replace(moved);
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

const accountLink = links.querySelector('[data-nav="account"]');
onUser((user) => (accountLink.textContent = user ? user.username : "Sign in"));
currentUser();

addEventListener("hashchange", () => route(true));
route(false);
