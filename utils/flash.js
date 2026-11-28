// A message that survives one navigation (e.g. "Your account has been deleted." after the
// redirect home). Shown as a toast by pages/_app.js.
const KEY = "muselab:flash";

export function setFlash(type, message) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ type, message }));
  } catch {
    // storage blocked: the message is lost, nothing else breaks
  }
}

export function takeFlash() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.message === "string" ? parsed : null;
  } catch {
    return null;
  }
}
