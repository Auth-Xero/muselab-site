import React from "react";
import Head from "next/head";
import Nav from "./nav";

export const SITE_DESCRIPTION =
  "A free plugin for MuseScore 3 (and MuseScore 4, alpha) enabling real-time collaboration with other users.";

/**
 * Page frame: head, navigation, background, footer. `width` limits the content width,
 * `center` centers short pages (home, login) vertically.
 */
export default function Layout({
  title,
  description = SITE_DESCRIPTION,
  width = "max-w-6xl",
  center = false,
  className = "",
  children,
}) {
  const fullTitle = title ? `${title} · MuseLab` : "MuseLab";
  return (
    <div className="min-h-dvh flex flex-col bg-[#090e20] bg-[url('/assets/background.png')] bg-cover bg-top bg-no-repeat text-white">
      <Head>
        <title>{fullTitle}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-teal-500 focus:text-white focus:font-black"
      >
        Skip to content
      </a>
      <Nav />
      <main
        id="main"
        tabIndex={-1}
        className={`flex-1 w-full ${width} mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 focus:outline-hidden ${
          center ? "flex flex-col items-center justify-center" : ""
        } ${className}`}
      >
        {children}
      </main>
      <footer className="w-full py-6 flex flex-row justify-center items-center">
        <p className="text-white/40 font-medium text-sm">Not affiliated with MuseScore.</p>
      </footer>
    </div>
  );
}
