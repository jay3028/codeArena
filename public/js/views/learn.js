// The Learning Lab's front page: where you are on your plan, then every module.
import { h } from "../dom.js";
import * as data from "../data.js";
import * as store from "../store.js";
import { LESSONS, MODULES, lessonById, moduleById } from "../lab/curriculum.js";
import { goalRoadmap, recommendations, syncJudged } from "../study/progress.js";

const lessonLink = (lesson) =>
  h("li", null,
    h("a", { href: `#/learn/${lesson.id}`, text: lesson.title }),
    " ",
    store.isLessonDone(lesson.id)
      ? h("span", { class: "tag on", text: "Done" })
      : store.lesson(lesson.id).opened ? h("span", { class: "tag", text: "Started" }) : null);

const moduleCard = (module) =>
  h("div", { class: "frame pad module" },
    h("h3", null, h("b", { text: String(module.number).padStart(2, "0") }), module.title),
    h("ul", null,
      module.lessons.map(lessonLink),
      module.planned.length ? h("li", { class: "planned", text: `Planned: ${module.planned.join(", ")}` }) : null));

const card = (href, title, text) =>
  h("a", { class: "frame glow pad", href }, h("h3", { text: title }), h("p", { class: "muted", text }));

export async function learn(_params, ctx) {
  // The plan needs the question data; the lessons do not.
  const catalog = await data.catalog().catch(() => null);
  await syncJudged();
  const holder = h("div", null);

  function render() {
    const last = lessonById(store.lastLesson());
    const position = last && store.lesson(last.id).position;
    const next = catalog ? recommendations(catalog.bySlug, 3).map(moduleById) : [];
    holder.replaceChildren(
      last
        ? h("div", { class: "frame pad" },
            h("h4", { text: "Continue where you left off" }),
            h("h3", { text: last.title }),
            position ? h("p", { class: "muted", text: `You were at visualization step ${position.step + 1}.` }) : null,
            h("a", { class: "btn small", href: `#/learn/${last.id}`, text: "Resume" }))
        : h("a", { class: "btn", href: `#/learn/${LESSONS[0].id}`, text: `Start with ${LESSONS[0].title}` }),
      h("div", { class: "roadmaps learn-tools" },
        card("#/study/plan", "Your plan",
          next.length ? `${goalRoadmap().title}. Next: ${next.map((m) => m.title).join(", ")}.` : `Goal: ${goalRoadmap().title}. What to study, in order.`),
        card("#/patterns", "Pattern guides", "Sixteen shapes that problems come in."),
        card("#/study/flashcards", "Flashcards", "Complexity, concepts and interview habits.")),
      h("div", { class: "section-head" },
        h("div", null,
          h("h2", { text: "Curriculum" }),
          h("p", { text: `${LESSONS.length} lessons are ready across ${MODULES.filter((m) => m.lessons.length).length} of ${MODULES.length} modules. Topics marked "Planned" are not written yet.` }))),
      h("div", { class: "modules" }, MODULES.map(moduleCard)));
  }
  render();
  ctx.onCleanup(store.onChange(render));
  return h("div", { class: "section page" },
    h("div", { class: "section-head" },
      h("div", null,
        h("h1", { class: "page-title", text: "DSA learning lab" }),
        h("p", { text: "Read the idea, watch it run on your own input, follow the code line by line, then test yourself." }))),
    holder);
}
