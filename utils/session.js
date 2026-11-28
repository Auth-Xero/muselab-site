// The logged-in user, kept in localStorage (the keys are the ones the site has always used,
// so people who are logged in stay logged in after an update).
import { useSyncExternalStore } from "react";

const KEYS = ["accessToken", "userId", "username", "email", "isLoggedIn", "roles"];
const CHANGE_EVENT = "muselab:session";

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === undefined || value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(value));
  } catch {
    // storage blocked (private mode): the session just does not persist
  }
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The payload of a JWT, or null when it cannot be decoded. */
export function decodeJwt(token) {
  if (!token || typeof token !== "string") return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** The stored access token; never the strings "null" / "undefined" older versions could store. */
export function getToken() {
  if (typeof window === "undefined") return null;
  const token = read("accessToken");
  if (!token || token === "null" || token === "undefined") return null;
  return token;
}

/** Milliseconds since the epoch when the token expires, or null if unknown. */
export function tokenExpiry(token) {
  const payload = decodeJwt(token);
  return payload && typeof payload.exp === "number" ? payload.exp * 1000 : null;
}

let cache = { raw: undefined, value: null };

/** The current session ({token, userId, username, email, roles, isAdmin, isModerator}) or null. */
export function getSession() {
  const token = getToken();
  const raw = [token, read("userId"), read("username"), read("email"), read("roles")].join("\u0000");
  if (raw === cache.raw) return cache.value;
  let value = null;
  if (token) {
    let roles = [];
    try {
      const parsed = JSON.parse(read("roles") || "[]");
      if (Array.isArray(parsed)) roles = parsed;
    } catch {
      roles = [];
    }
    const userId = Number(read("userId"));
    value = {
      token,
      userId: Number.isFinite(userId) && userId > 0 ? userId : null,
      username: read("username") || "",
      email: read("email") || "",
      roles,
      isAdmin: roles.includes("ROLE_ADMIN"),
      isModerator: roles.includes("ROLE_MODERATOR"),
    };
  }
  cache = { raw, value };
  return value;
}

/** Stores the response of POST /auth/login. */
export function saveSession({ accessToken, id, username, email, roles }) {
  write("accessToken", accessToken);
  write("userId", id);
  write("username", username);
  write("email", email);
  write("roles", JSON.stringify(Array.isArray(roles) ? roles : []));
  write("isLoggedIn", "true");
  notify();
}

/** Updates parts of the session (e.g. a new token after a password change). */
export function updateSession({ accessToken, username, email, roles }) {
  if (!getToken()) return;
  if (accessToken) write("accessToken", accessToken);
  if (username !== undefined) write("username", username);
  if (email !== undefined) write("email", email);
  if (roles !== undefined) write("roles", JSON.stringify(Array.isArray(roles) ? roles : []));
  notify();
}

export function clearSession() {
  KEYS.forEach((key) => write(key, null));
  notify();
}

function subscribe(callback) {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/**
 * The session as React state: `undefined` while it is not known yet (server render and
 * hydration), `null` when logged out, otherwise the session object.
 */
export function useSession() {
  return useSyncExternalStore(subscribe, getSession, () => undefined);
}
