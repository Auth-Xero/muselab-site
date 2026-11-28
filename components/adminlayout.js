import React from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "./layout";
import { PageSpinner } from "./spinner";
import { ErrorState } from "./ui";
import { ADMIN_LINKS } from "./nav";
import useAdminAuth from "../hooks/useAdminAuth";

/**
 * Frame of every admin page: the admin check (spinner until the API confirmed the role),
 * the heading and the admin section tabs. Children only mount for admins, so they can load
 * their data on mount.
 */
export default function AdminLayout({ title, description, actions, children }) {
  const { authenticated, error, retry } = useAdminAuth();
  const { pathname } = useRouter();

  return (
    <Layout title={`Admin · ${title}`} width="max-w-7xl">
      {!authenticated ? (
        error ? (
          <div className="max-w-xl mx-auto mt-10">
            <ErrorState error={error} onRetry={retry} title="Could not check admin access." />
          </div>
        ) : (
          <PageSpinner label="Checking admin access…" />
        )
      ) : (
        <>
          <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest font-black text-teal-400/80 mb-1">
                Admin
              </p>
              <h1 className="text-3xl md:text-4xl font-black text-white">{title}</h1>
              {description && <div className="text-white/60 mt-2 max-w-3xl">{description}</div>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
          </header>
          <nav aria-label="Admin sections" className="mb-8 border-b border-slate-700/80">
            <ul className="flex gap-1 overflow-x-auto -mb-px">
              {ADMIN_LINKS.map((link) => {
                const active = pathname === link.href || pathname.startsWith(link.href + "/");
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={`block px-4 py-2.5 text-sm sm:text-base font-black border-b-2 duration-200 ease-in-out focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 rounded-t-md ${
                        active
                          ? "border-teal-400 text-teal-300"
                          : "border-transparent text-white/60 hover:text-white hover:border-slate-500"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {children}
        </>
      )}
    </Layout>
  );
}
