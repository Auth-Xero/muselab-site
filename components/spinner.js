import React from "react";

/** The site's bar loader (was react-spinners' ScaleLoader). */
export default function Spinner({ label = "Loading…", size = "md", showLabel = false }) {
  const bar = size === "sm" ? "h-3 w-0.5" : "h-8 w-1";
  return (
    <span role="status" className="inline-flex items-center gap-3">
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`${bar} rounded-full bg-teal-300 animate-bar`}
            style={{ animationDelay: `${i * 0.1}s` }}
          />
        ))}
      </span>
      <span className={showLabel ? "text-white/70 font-bold" : "sr-only"}>{label}</span>
    </span>
  );
}

/** A centered loader for a page or a panel that is still loading. */
export function PageSpinner({ label = "Loading…" }) {
  return (
    <div className="w-full min-h-[40vh] flex flex-col items-center justify-center">
      <Spinner label={label} showLabel />
    </div>
  );
}
