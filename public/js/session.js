// Requests to the server, and who is signed in. The token itself is in a cookie
// that scripts cannot read.

export async function api(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Cannot reach the server. Is `npm run dev` running?");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    // The session ran out, or was ended in another tab.
    if (response.status === 401 && user) setUser(null);
    throw Object.assign(new Error(body.error || `The server answered ${response.status}`), { status: response.status });
  }
  return body;
}

export const send = (path, body) =>
  api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

let user = null;
let asked = null;
const listeners = new Set();

function setUser(next) {
  user = next;
  asked = Promise.resolve(next);
  for (const listener of listeners) listener(next);
}

/** The signed-in user, or null. The server is asked only once. */
export function currentUser() {
  asked ??= api("/auth/me").then(
    (body) => {
      setUser(body.user);
      return body.user;
    },
    () => {
      asked = null; // try again next time
      return null;
    },
  );
  return asked;
}

/** Calls `listener` whenever the user changes. Returns how to stop. */
export function onUser(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `action` is "login" or "register". */
export async function signIn(action, username, password) {
  setUser(await send(`/auth/${action}`, { username, password }));
}

export async function signOut() {
  await fetch("/auth/logout", { method: "POST" });
  setUser(null);
}
