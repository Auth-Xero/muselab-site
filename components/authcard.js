import React from "react";
import { Panel } from "./ui";

/** The narrow card used by the login, sign-up and password pages. */
export default function AuthCard({ title, description, children }) {
  return (
    <Panel className="w-full max-w-md p-6 sm:p-8 lg:p-10">
      <h1 className="text-3xl lg:text-4xl font-black text-white text-center mb-2">{title}</h1>
      {description && <p className="text-white/60 text-center mb-6">{description}</p>}
      {!description && <div className="mb-6" />}
      {children}
    </Panel>
  );
}

// Control characters, whitespace and backslashes never appear in our own paths, and
// browsers strip or rewrite them in ways that can turn "/\t/evil.com" into "//evil.com".
const UNSAFE_CHARS = /[\u0000-\u001F\u007F\s\\]/;

/**
 * A same-site path from ?next= that is safe to redirect to after logging in, or null.
 * The value is resolved against this site's origin and only accepted if it stays on it.
 */
export function safeNext(value) {
  const next = Array.isArray(value) ? value[0] : value;
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) return null;
  if (UNSAFE_CHARS.test(next)) return null;
  if (typeof window === "undefined") return null;
  let url;
  try {
    url = new URL(next, window.location.origin);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  const path = url.pathname;
  // "/..//evil.com" normalises to the path "//evil.com", which would be protocol-relative again.
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (/^\/(login|signup)(\/|$)/.test(path)) return null;
  return path + url.search + url.hash;
}
