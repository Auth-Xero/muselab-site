import React from "react";
import { FiAlertTriangle, FiCheckCircle, FiInfo, FiXCircle } from "react-icons/fi";
import Button from "./button";

/** The site's card: translucent navy with a slate ring. */
export function Panel({ as: Tag = "section", className = "", children, ...props }) {
  return (
    <Tag
      className={`rounded-xl ring-1 ring-slate-600 bg-blue-950/30 backdrop-blur-xs p-5 sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** Heading row of a panel, with optional actions on the right. */
export function PanelHeader({ title, id, description, actions, level = 2 }) {
  const Heading = `h${level}`;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-4">
      <div className="min-w-0">
        <Heading id={id} className="text-lg sm:text-xl font-black text-white">
          {title}
        </Heading>
        {description && <p className="text-sm text-white/60 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

const BADGE_TONES = {
  teal: "text-teal-200 ring-teal-500/60 bg-teal-500/10",
  slate: "text-slate-200 ring-slate-500/60 bg-slate-500/10",
  amber: "text-amber-200 ring-amber-400/60 bg-amber-400/10",
  rose: "text-rose-200 ring-rose-400/60 bg-rose-400/10",
  sky: "text-sky-200 ring-sky-400/60 bg-sky-400/10",
  violet: "text-violet-200 ring-violet-400/60 bg-violet-400/10",
  lime: "text-lime-200 ring-lime-400/60 bg-lime-400/10",
};

export function Badge({ tone = "slate", className = "", children, ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black ring-1 whitespace-nowrap ${
        BADGE_TONES[tone] || BADGE_TONES.slate
      } ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

const NOTICE_TONES = {
  info: { icon: FiInfo, classes: "ring-sky-400/40 bg-sky-400/10 text-sky-100" },
  success: { icon: FiCheckCircle, classes: "ring-teal-400/40 bg-teal-400/10 text-teal-50" },
  warning: { icon: FiAlertTriangle, classes: "ring-amber-400/50 bg-amber-400/10 text-amber-50" },
  error: { icon: FiXCircle, classes: "ring-rose-400/50 bg-rose-500/10 text-rose-50" },
};

/** An inline message box. */
export function Notice({ tone = "info", title, children, className = "", role }) {
  const { icon: Icon, classes } = NOTICE_TONES[tone] || NOTICE_TONES.info;
  return (
    <div
      className={`flex gap-3 rounded-lg ring-1 px-4 py-3 text-sm ${classes} ${className}`}
      role={role}
    >
      <Icon className="mt-0.5 shrink-0 text-base" aria-hidden="true" />
      <div className="min-w-0 flex flex-col gap-1">
        {title && <p className="font-black">{title}</p>}
        {children}
      </div>
    </div>
  );
}

/** A failed load with a retry button. */
export function ErrorState({ error, onRetry, title = "Could not load this." }) {
  return (
    <Notice tone="error" title={title} role="alert">
      <p>{error?.message || String(error || "Something went wrong.")}</p>
      {onRetry && (
        <div>
          <Button size="sm" variant="ghost" onClick={onRetry} className="mt-1">
            Try again
          </Button>
        </div>
      )}
    </Notice>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-10 px-4 text-white/60">
      {Icon && <Icon className="text-4xl text-slate-500" aria-hidden="true" />}
      <p className="font-black text-white/80">{title}</p>
      {children && <div className="text-sm max-w-md">{children}</div>}
    </div>
  );
}

/** Page heading in the site's style. */
export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-8">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs uppercase tracking-widest font-black text-teal-400/80 mb-1">
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-white break-words">
          {title}
        </h1>
        {description && <div className="text-white/60 mt-2 max-w-2xl">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}
