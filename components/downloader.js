import React from "react";

/** A download tile for a file in public/downloads. */
export default function Downloader({ title, filename, icon }) {
  return (
    <a
      href={`/downloads/${filename}`}
      download={filename}
      className="relative flex flex-col items-center justify-center rounded-lg backdrop-blur-xs py-8 ring-1 ring-slate-600 bg-blue-950/30 hover:scale-105 hover:shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-300 ease-in-out w-full overflow-hidden"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center text-7xl lg:text-8xl text-slate-700/50"
      >
        {icon}
      </span>
      <span className="relative z-10 text-xl xl:text-3xl font-black text-white">{title}</span>
      <span className="relative z-10 text-white/60 text-sm xl:text-lg">{filename}</span>
    </a>
  );
}
