// The one place that talks to the MuseLab API.
//
// The base URL comes from NEXT_PUBLIC_API_BASE (inlined at build time). Without it,
// production builds (`next build`, so every Vercel deployment) use the production API and
// `next dev` uses the local mock API on http://localhost:4010/api (`npm run mock-api`, or
// `npm run dev:mock` for both), so a plain `npm run dev` never touches real accounts.
import Router from "next/router";
import { clearSession, getToken } from "./session";
import { setFlash } from "./flash";

const PRODUCTION_API_BASE = "https://api.muselab.app/api";
const DEVELOPMENT_API_BASE = "http://localhost:4010/api";
const DEFAULT_API_BASE =
  process.env.NODE_ENV === "production" ? PRODUCTION_API_BASE : DEVELOPMENT_API_BASE;

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, "");

if (
  process.env.NODE_ENV !== "production" &&
  typeof window !== "undefined" &&
  API_BASE.startsWith(PRODUCTION_API_BASE.replace(/\/api$/, ""))
) {
  console.warn(
    `[muselab] This development build talks to the PRODUCTION API (${API_BASE}). ` +
      "Account and log deletions here change real data; use `npm run dev:mock` instead."
  );
}

/** An error answered by the API (or a network failure, status 0). */
export class ApiError extends Error {
  constructor(message, { status = 0, code = null, data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

/** Absolute URL of an API path; `query` values that are empty are left out. */
export function apiUrl(path, query) {
  const url = API_BASE + (path.startsWith("/") ? path : "/" + path);
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    params.set(key, String(value));
  });
  const qs = params.toString();
  if (!qs) return url;
  return url + (url.includes("?") ? "&" : "?") + qs;
}

/** `{Authorization: "Bearer <token>"}`, or `{}` when there is no token (never "Bearer null"). */
export function authHeaders(token = getToken()) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Texts for error codes the API sends without a message.
const CODE_MESSAGES = {
  wrong_password: "That password is not correct.",
  owns_shared_projects:
    "You still own projects that have other members. Transfer or delete them first.",
  last_admin: "You are the only administrator, so this account cannot be deleted.",
  forbidden: "You do not have permission to do that.",
  gone: "This feature is no longer available.",
  not_found: "Not found.",
};

// HTTP reason phrases the API puts into `error`; they are not worth showing on their own.
const REASON_PHRASES = new Set([
  "bad request",
  "unauthorized",
  "forbidden",
  "not found",
  "method not allowed",
  "conflict",
  "gone",
  "payload too large",
  "content too large",
  "unprocessable entity",
  "too many requests",
  "internal server error",
  "bad gateway",
  "service unavailable",
  "gateway timeout",
  "insufficient storage",
]);

function statusMessage(status) {
  switch (status) {
    case 400:
      return "The request was not valid.";
    case 401:
      return "Please log in again.";
    case 403:
      return "You do not have permission to do that.";
    case 404:
      return "Not found.";
    case 409:
      return "That is not possible right now.";
    case 410:
      return "This feature is no longer available.";
    case 413:
      return "That is too large.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    case 507:
      return "The server is out of storage space. Please try again later.";
    default:
      return status >= 500
        ? "The server had a problem. Please try again later."
        : `Request failed (${status}).`;
  }
}

function humanize(code) {
  const text = code.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

/**
 * The text to show for an error body. Handles `{message}` (most controllers),
 * `{error, message}` (newer ones and Spring's), `{error: "<code>"}` and plain text bodies.
 */
export function errorMessage(data, status) {
  if (data && typeof data === "object") {
    if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
    if (typeof data.error === "string" && data.error.trim()) {
      const error = data.error.trim();
      if (/^[a-z0-9_]+$/.test(error)) return CODE_MESSAGES[error] || humanize(error);
      if (!REASON_PHRASES.has(error.toLowerCase())) return error;
    }
  }
  if (typeof data === "string") {
    const text = data.trim();
    if (text && text.length <= 300 && !text.startsWith("<")) return text;
  }
  return statusMessage(status);
}

async function readBody(res) {
  const text = await res.text();
  if (!text) return null;
  const type = res.headers.get("content-type") || "";
  if (type.includes("json") || /^[[{]/.test(text.trim())) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

let redirectingToLogin = false;

/** The token was refused: forget the session, and (unless told not to) go to the login page. */
function handleUnauthorized(redirect) {
  clearSession();
  if (!redirect || typeof window === "undefined" || redirectingToLogin) return;
  const path = window.location.pathname;
  if (path === "/login") return;
  redirectingToLogin = true;
  setFlash("error", "Your session has expired. Please log in again.");
  const next = path + window.location.search;
  Router.replace({ pathname: "/login", query: { next } }).finally(() => {
    redirectingToLogin = false;
  });
}

/**
 * Calls the API and returns the parsed body (JSON, text, or null when empty).
 *
 * Options: `method`, `body` (object → JSON; FormData/Blob/string as is), `query`,
 * `auth` (send the stored token; default true), `token` (another token),
 * `redirectOn401` (default true: a refused token logs out and opens the login page;
 * false: logs out without redirecting), `keepSessionOn401` (default false; true: a 401 only
 * throws, for probing endpoints that older API servers answer with 401 because they do not
 * have them), `responseType` ("json" | "text" | "blob"), `signal`.
 * Throws an {@link ApiError} with the server's message.
 */
export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    query,
    auth = true,
    token,
    redirectOn401 = true,
    keepSessionOn401 = false,
    responseType = "json",
    signal,
  } = {}
) {
  const sentToken = auth ? token || getToken() : null;
  const headers = {
    Accept: "application/json, text/plain;q=0.9, */*;q=0.8",
    ...authHeaders(sentToken),
  };
  let payload;
  if (body !== undefined && body !== null) {
    const raw =
      typeof body === "string" ||
      (typeof FormData !== "undefined" && body instanceof FormData) ||
      (typeof Blob !== "undefined" && body instanceof Blob);
    if (raw) {
      payload = body;
    } else {
      payload = JSON.stringify(body);
      headers["Content-Type"] = "application/json";
    }
  }

  let res;
  try {
    res = await fetch(apiUrl(path, query), { method, headers, body: payload, signal });
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    throw new ApiError("Could not reach the MuseLab server. Check your connection and try again.");
  }

  if (res.status === 401 && sentToken && !keepSessionOn401) handleUnauthorized(redirectOn401);

  if (!res.ok) {
    const data = await readBody(res).catch(() => null);
    const code =
      data && typeof data === "object" && typeof data.error === "string" ? data.error : null;
    throw new ApiError(errorMessage(data, res.status), { status: res.status, code, data });
  }
  if (responseType === "blob") return res.blob();
  if (responseType === "text") return res.text();
  return readBody(res);
}

/** Saves a Blob as a file. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads an authenticated API resource as a file. */
export async function apiDownload(path, filename, options) {
  const blob = await apiRequest(path, { ...options, responseType: "blob" });
  saveBlob(blob, filename);
}
