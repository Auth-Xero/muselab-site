import React from "react";
import Link from "next/link";
import Spinner from "./spinner";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-black whitespace-nowrap duration-300 ease-in-out focus:outline-hidden focus-visible:ring-4 focus-visible:ring-teal-300/60 disabled:opacity-40 disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:pointer-events-none";

const VARIANTS = {
  primary: "bg-teal-500 ring-2 ring-teal-500/90 text-white hover:bg-teal-700/90 hover:ring-teal-700/90",
  secondary:
    "bg-transparent ring-2 ring-teal-500/90 text-teal-300 hover:bg-teal-500/90 hover:text-white",
  danger: "bg-rose-600/90 ring-2 ring-rose-600/90 text-white hover:bg-rose-700 hover:ring-rose-700",
  "danger-outline":
    "bg-transparent ring-2 ring-rose-500/80 text-rose-300 hover:bg-rose-600/90 hover:text-white",
  ghost: "bg-slate-700/40 ring-1 ring-slate-600 text-white hover:bg-slate-600/60",
};

const SIZES = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-base lg:px-6 lg:text-lg",
};

/**
 * Button or link in the site's style. `href` makes it a link (internal paths use next/link;
 * `external` opens a new tab). `type` is the HTML button type; `variant` the look.
 *
 * `disabled` disables the button natively. `softDisabled` and `loading` only make it inert
 * (aria-disabled, clicks and form submission are ignored) but keep it focusable, for buttons
 * that become unavailable while they have the keyboard focus (a natively disabled button
 * drops the focus to <body>).
 */
export default function Button({
  children,
  text,
  href,
  external = false,
  onClick,
  type = "button",
  variant = "primary",
  size = "md",
  disabled = false,
  softDisabled = false,
  loading = false,
  className = "",
  ...rest
}) {
  const classes = `${BASE} ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`;
  const content = (
    <>
      {loading && <Spinner size="sm" label="Working…" />}
      {children ?? text}
    </>
  );

  if (href) {
    if (external || /^https?:/.test(href)) {
      return (
        <a
          href={href}
          className={classes}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          {...rest}
        >
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  const inert = !disabled && (loading || softDisabled);
  return (
    <button
      type={type}
      // preventDefault also stops a submit button from submitting its form (Enter in a field).
      onClick={inert ? (e) => e.preventDefault() : onClick}
      disabled={disabled}
      aria-disabled={inert || undefined}
      aria-busy={loading || undefined}
      className={classes}
      {...rest}
    >
      {content}
    </button>
  );
}
