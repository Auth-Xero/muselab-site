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

/** A relative path from ?next= that is safe to redirect to after logging in. */
export function safeNext(value) {
  const next = Array.isArray(value) ? value[0] : value;
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.startsWith("/login") || next.startsWith("/signup")) return null;
  return next;
}
