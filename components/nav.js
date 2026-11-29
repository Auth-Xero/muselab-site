import React, { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { HiMenu, HiX } from "react-icons/hi";
import { FiChevronDown } from "react-icons/fi";
import Button from "./button";
import { apiRequest } from "../utils/api";
import { clearSession, updateSession, useSession } from "../utils/session";
import { showSuccess } from "../utils/verify";

const DISCORD = "https://discord.gg/SKkwy6uDHP";

export const ADMIN_LINKS = [
  { href: "/admin/stats", label: "Stats" },
  { href: "/admin/logs", label: "Logs" },
  { href: "/admin/release", label: "Release" },
];

// Pages that need a login: logging out there goes home.
const PROTECTED = /^\/(projects|account|admin)(\/|$)/;

// The roles are refreshed once per token and page load, not on every navigation.
let rolesCheckedFor = null;

function isActive(pathname, href) {
  return pathname === href || pathname.startsWith(href + "/");
}

const LINK_CLASS =
  "rounded-md px-1 hover:text-teal-400 duration-300 ease-in-out focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 aria-[current=page]:text-teal-300";

function NavLink({ href, children, pathname, className = "" }) {
  return (
    <Link
      href={href}
      className={`${LINK_CLASS} ${className}`}
      aria-current={isActive(pathname, href) ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

function AdminMenu({ pathname }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const active = pathname.startsWith("/admin");
  return (
    <li
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        className={`${LINK_CLASS} inline-flex items-center gap-1 ${active ? "text-teal-300" : ""}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        Admin <FiChevronDown aria-hidden="true" className={open ? "rotate-180" : ""} />
      </button>
      <div id={menuId} hidden={!open} className="absolute left-1/2 -translate-x-1/2 pt-3 z-40">
        <ul className="flex flex-col min-w-[170px] rounded-lg ring-1 ring-slate-600 bg-blue-950/90 backdrop-blur-md overflow-hidden">
          {ADMIN_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className="block px-5 py-3 text-sm hover:bg-teal-500/20 hover:text-teal-300 focus:outline-hidden focus-visible:bg-teal-500/20 aria-[current=page]:text-teal-300 duration-200 ease-in-out"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export default function Nav() {
  const session = useSession();
  const router = useRouter();
  const pathname = router.pathname;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const token = session ? session.token : null;

  // Close the phone menu when a link was followed.
  useEffect(() => {
    const close = () => setMenuOpen(false);
    router.events.on("routeChangeStart", close);
    return () => router.events.off("routeChangeStart", close);
  }, [router.events]);

  // The stored roles may be outdated (e.g. someone became admin): ask the API once.
  useEffect(() => {
    if (!token || rolesCheckedFor === token) return;
    rolesCheckedFor = token;
    apiRequest("/auth/roles", { redirectOn401: false })
      .then((roles) => {
        if (Array.isArray(roles)) updateSession({ roles });
      })
      .catch(() => {
        rolesCheckedFor = null;
      });
  }, [token]);

  const logout = async () => {
    try {
      await apiRequest("/auth/logout", { redirectOn401: false });
    } catch {
      // the token is forgotten locally either way
    }
    // On pages that need a login, go home first; otherwise their login guard would send
    // the visitor to the login page.
    if (PROTECTED.test(pathname)) await router.push("/");
    clearSession();
    rolesCheckedFor = null;
    showSuccess("Logged out.");
  };

  const known = session !== undefined;
  const loggedIn = Boolean(session);
  const isAdmin = Boolean(session && session.isAdmin);

  const mainLinks = (
    <>
      {loggedIn && (
        <li>
          <NavLink href="/projects" pathname={pathname}>
            Projects
          </NavLink>
        </li>
      )}
      {loggedIn && (
        <li>
          <NavLink href="/account" pathname={pathname}>
            Account
          </NavLink>
        </li>
      )}
      <li>
        <NavLink href="/download" pathname={pathname}>
          Download
        </NavLink>
      </li>
      <li>
        <a href={DISCORD} className={LINK_CLASS} target="_blank" rel="noopener noreferrer">
          Discord
        </a>
      </li>
      <li>
        <NavLink href="/contact" pathname={pathname}>
          Contact
        </NavLink>
      </li>
    </>
  );

  const authButtons = !known ? null : loggedIn ? (
    <Button onClick={logout} size="sm">
      Log out
    </Button>
  ) : (
    <>
      <Button href="/login" variant="secondary" size="sm">
        Log in
      </Button>
      <Button href="/signup" size="sm">
        Sign up
      </Button>
    </>
  );

  return (
    <header className="relative z-30 w-full">
      <nav
        aria-label="Main"
        className="w-full max-w-7xl mx-auto h-20 flex items-center justify-between gap-6 px-4 sm:px-6 lg:px-8"
      >
        <Link
          href="/"
          className="shrink-0 rounded-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
        >
          <Image
            src="/assets/logo.png"
            alt="MuseLab home"
            width={2474}
            height={409}
            priority
            className="h-7 xl:h-8 w-auto"
          />
        </Link>

        <ul className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-5 xl:gap-8 text-base xl:text-lg font-black text-white">
          {mainLinks}
          {isAdmin && <AdminMenu pathname={pathname} />}
        </ul>
        <div className="hidden lg:flex shrink-0 items-center gap-3 justify-end">{authButtons}</div>

        <button
          type="button"
          className="lg:hidden p-2 -mr-2 rounded-md text-white text-3xl focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <HiX aria-hidden="true" /> : <HiMenu aria-hidden="true" />}
        </button>
      </nav>

      <div
        id={menuId}
        hidden={!menuOpen}
        className="lg:hidden absolute top-20 inset-x-0 z-30 border-t border-slate-700/60 bg-blue-950/90 backdrop-blur-lg"
      >
        <ul className="flex flex-col gap-5 px-6 py-6 text-base font-black text-white">
          {mainLinks}
          {isAdmin && (
            <li>
              <p className="text-xs uppercase tracking-widest text-teal-400/80 mb-3">Admin</p>
              <ul className="flex flex-col gap-4 pl-3">
                {ADMIN_LINKS.map((link) => (
                  <li key={link.href}>
                    <NavLink href={link.href} pathname={pathname}>
                      {link.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
          )}
          <li className="flex flex-wrap gap-3 pt-2">{authButtons}</li>
        </ul>
      </div>
    </header>
  );
}
