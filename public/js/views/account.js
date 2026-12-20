// Sign in or create an account; once signed in, the history of submissions.
// Everything from the server is shown as text.
import { h } from "../dom.js";
import { api, currentUser, signIn, signOut } from "../session.js";
import { flush } from "../sync.js";
import { LANGUAGE_NAMES, VERDICTS } from "../verdicts.js";

function signInForm(ctx, redraw) {
  const name = h("input", { type: "text", name: "username", autocomplete: "username", required: true, minlength: 3, maxlength: 30, pattern: "[A-Za-z0-9_]+" });
  const password = h("input", { type: "password", name: "password", autocomplete: "current-password", required: true, minlength: 8, maxlength: 128 });
  const problem = h("p", { class: "bad", role: "alert" });
  const enter = h("button", { type: "submit", class: "btn small", value: "login", text: "Sign in" });
  const create = h("button", { type: "submit", class: "btn ghost small", value: "register", text: "Create account" });

  const form = h("form", { class: "frame pad account-form" },
    h("label", null, "Username", name),
    h("label", null, "Password", password),
    h("p", { class: "muted", text: "Username: 3 to 30 letters, digits or underscores. Password: at least 8 characters." }),
    h("div", { class: "account-actions" }, enter, create),
    problem);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const action = event.submitter?.value ?? "login";
    enter.disabled = create.disabled = true;
    problem.textContent = "";
    try {
      await signIn(action, name.value, password.value);
      if (ctx.alive()) await redraw();
    } catch (error) {
      problem.textContent = error.message;
      enter.disabled = create.disabled = false;
    }
  });
  return form;
}

function historyRow(entry) {
  const [label, tone] = entry.status === "DONE" ? VERDICTS[entry.verdict] ?? [entry.verdict, "busy"]
    : entry.status === "FAILED" ? ["Judge failed", "warn"]
    : ["Waiting", "busy"];
  const code = h("pre", { class: "compiler", hidden: true });
  const show = h("button", { type: "button", class: "btn ghost small", text: "Show code", "aria-expanded": "false" });
  show.addEventListener("click", async () => {
    if (!code.textContent) {
      try {
        code.textContent = (await api(`/submissions/${entry.id}`)).source_code;
      } catch (error) {
        code.textContent = error.message;
      }
      code.hidden = false;
    } else code.hidden = !code.hidden;
    show.textContent = code.hidden ? "Show code" : "Hide code";
    show.setAttribute("aria-expanded", String(!code.hidden));
  });
  return h("li", null,
    h("div", { class: "history-row" },
      h("a", { href: `#/arena/${entry.problem_id}`, text: `#${entry.id} ${entry.title}` }),
      h("span", { class: "muted", text: `${LANGUAGE_NAMES[entry.language]} · ${new Date(entry.created_at).toLocaleString()}` }),
      h("b", { class: tone, text: label }),
      show),
    code);
}

export async function accountPage(_params, ctx) {
  const node = h("div", { class: "section page" });

  async function draw() {
    const user = await currentUser();
    if (!user) {
      node.replaceChildren(
        h("div", { class: "section-head" },
          h("div", null,
            h("h1", { class: "page-title", text: "Sign in" }),
            h("p", { text: "An account is needed to submit solutions and keep their history." }))),
        signInForm(ctx, draw));
      return;
    }
    const submissions = await api("/submissions");
    const leave = h("button", { type: "button", class: "btn ghost small", text: "Sign out" });
    leave.addEventListener("click", async () => {
      await flush(); // the last changes, while the cookie still works
      await signOut();
      if (ctx.alive()) await draw();
    });
    node.replaceChildren(
      h("div", { class: "section-head" },
        h("div", null,
          h("h1", { class: "page-title", text: user.username }),
          h("p", { text: "Your latest 50 submissions. Solved problems, bookmarks and lessons are saved to this account." })),
        leave),
      h("div", { class: "frame pad" },
        submissions.length
          ? h("ul", { class: "history" }, submissions.map(historyRow))
          : h("p", { class: "muted", text: "No submissions yet." })));
  }

  await draw();
  return node;
}
