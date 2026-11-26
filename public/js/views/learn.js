// The Learning Lab's front page and the roadmaps.
import { h, number } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { LESSONS, MODULES, ROADMAPS, lessonById, moduleById } from "../lab/curriculum.js";

const lessonLink = (lesson) =>
  h("li", null,
    h("a", { href: `#/learn/${lesson.id}`, text: lesson.title }),
    " ",
    store.isLessonDone(lesson.id)
      ? h("span", { class: "tag on", text: "Done" })
      : store.lesson(lesson.id).opened ? h("span", { class: "tag", text: "Started" }) : null);

const doneIn = (module) => module.lessons.filter((l) => store.isLessonDone(l.id)).length;

function moduleCard(module, extra) {
  return h("div", { class: "frame pad module" },
    h("h3", null, h("b", { text: String(module.number).padStart(2, "0") }), module.title),
    extra,
    h("ul", null,
      module.lessons.map(lessonLink),
      module.planned.length ? h("li", { class: "planned", text: `Planned: ${module.planned.join(", ")}` }) : null));
}

function page(title, text, ...children) {
  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null, h("h1", { class: "page-title", text: title }), h("p", { text }))),
    ...children);
}

const roadmapCards = () =>
  h("div", { class: "roadmaps" },
    ROADMAPS.map((roadmap) =>
      h("a", { class: "frame glow pad", href: `#/roadmaps/${roadmap.id}` },
        h("h3", { text: roadmap.title }), h("p", { class: "muted", text: roadmap.text }))),
    h("a", { class: "frame glow pad", href: "#/roadmaps/company" },
      h("h3", { text: "Company specific" }), h("p", { class: "muted", text: "Topics ranked by what a company's question list contains." })));

export async function learn(_params, ctx) {
  const holder = h("div", null);
  function render() {
    const last = lessonById(store.lastLesson());
    const position = last && store.lesson(last.id).position;
    holder.replaceChildren(
      last
        ? h("div", { class: "frame pad" },
            h("h4", { text: "Continue where you left off" }),
            h("h3", { text: last.title }),
            position ? h("p", { class: "muted", text: `You were at visualization step ${position.step + 1}.` }) : null,
            h("a", { class: "btn small", href: `#/learn/${last.id}`, text: "Resume" }))
        : h("a", { class: "btn", href: `#/learn/${LESSONS[0].id}`, text: `Start with ${LESSONS[0].title}` }),
      h("section", null,
        h("div", { class: "section-head" }, h("div", null, h("h2", { text: "Roadmaps" }))),
        roadmapCards()),
      h("div", { class: "section-head" },
        h("div", null,
          h("h2", { text: "Curriculum" }),
          h("p", { text: `${LESSONS.length} lessons are ready across ${MODULES.filter((m) => m.lessons.length).length} of ${MODULES.length} modules. Topics marked "Planned" are not written yet.` }))),
      h("div", { class: "modules" }, MODULES.map((m) => moduleCard(m))));
  }
  render();
  ctx.onCleanup(store.onChange(render));
  return page("DSA learning lab", "Read the idea, watch it run on your own input, follow the code line by line, then test yourself.", holder);
}

export async function roadmaps(params, ctx) {
  const roadmap = ROADMAPS.find((r) => r.id === (params.id ?? "beginner"));
  if (!roadmap) throw new Error("There is no such roadmap.");
  const holder = h("div", null);

  function render() {
    const modules = roadmap.modules.map(moduleById);
    const current = modules.find((m) => m.lessons.length && doneIn(m) < m.lessons.length);
    holder.replaceChildren(h("ol", { class: "steps-list" },
      modules.map((module, i) => {
        const [label, tone] =
          !module.lessons.length ? ["No lessons yet", ""]
          : doneIn(module) === module.lessons.length ? [module.planned.length ? "✓ Done so far" : "✓ Completed", "done"]
          : module === current ? ["▶ Current", "current"]
          : ["Upcoming", ""];
        return h("li", null,
          h("span", { class: `status ${tone}`, text: label }),
          moduleCard(module, [
            h("p", { class: "muted", text: i ? `Builds on: ${modules[i - 1].title}` : "No prerequisite in this roadmap." }),
            module.topics.length
              ? h("a", { class: "tag", href: `#/problems?topic=${encodeURIComponent(module.topics[0])}`, text: `Practice ${module.topics[0]} problems` })
              : null,
          ]));
      })));
  }
  render();
  ctx.onCleanup(store.onChange(render));

  return page(`${roadmap.title} roadmap`, `${roadmap.text} A module counts as done when every lesson that exists for it is done: quiz at 80% or more and the visualization watched to the end.`,
    h("a", { class: "back", href: "#/learn", text: "← Learning lab" }),
    h("div", { class: "filters" },
      ROADMAPS.map((r) => h("a", { class: r === roadmap ? "btn small" : "btn ghost small", href: `#/roadmaps/${r.id}`, text: r.title })),
      h("a", { class: "btn ghost small", href: "#/roadmaps/company", text: "Company" })),
    holder);
}

export async function companyRoadmap(params) {
  const list = await data.companies();
  const chosen = list.find((c) => c.id === (params.company ?? "google"));
  if (!chosen) throw new Error("There is no such company.");

  const select = h("select", { "aria-label": "Company" },
    [...list].sort((a, b) => a.name.localeCompare(b.name)).map((c) => h("option", { value: c.id, text: c.name })));
  select.value = chosen.id;
  select.addEventListener("change", () => (location.hash = `#/roadmaps/company/${select.value}`));

  // How many of the company's questions touch each module's topics.
  const ranked = MODULES
    .map((module) => ({ module, count: chosen.problems.filter((p) => p.topics.some((t) => module.topics.includes(t))).length }))
    .filter((entry) => entry.count)
    .sort((a, b) => b.count - a.count);

  return page(`${chosen.name} roadmap`,
    `Modules ordered by how many of the ${number(chosen.problems.length)} listed ${chosen.name} questions use their topics. This comes from a public list, not from the company.`,
    h("a", { class: "back", href: "#/learn", text: "← Learning lab" }),
    h("div", { class: "filters" }, select, h("a", { class: "btn ghost small", href: `#/company/${chosen.id}`, text: "See the questions" })),
    h("ol", { class: "steps-list" },
      ranked.map(({ module, count }, i) =>
        h("li", null,
          h("span", { class: "status", text: `Priority ${i + 1}` }),
          moduleCard(module, h("p", { class: "muted", text: `${number(count)} of ${number(chosen.problems.length)} questions` }))))));
}
