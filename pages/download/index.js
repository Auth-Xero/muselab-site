import React from "react";
import Link from "next/link";
import { FaWindows, FaApple, FaLinux } from "react-icons/fa";
import { MdFolderZip } from "react-icons/md";
import Layout from "../../components/layout";
import Downloader from "../../components/downloader";

const downloads = [
  { title: "Windows", filename: "muselab-win.exe", icon: <FaWindows /> },
  { title: "MacOS", filename: "muselab-mac.zip", icon: <FaApple /> },
  { title: "Linux", filename: "muselab-linux", icon: <FaLinux /> },
];

export default function Download() {
  return (
    <Layout title="Download" center className="text-center">
      <h1 className="text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-black text-white mb-6">
        Download MuseLab
      </h1>
      <p className="w-full text-base md:text-lg xl:text-2xl text-white max-w-5xl">
        Select the right <b className="text-rose-400">installer</b> for your{" "}
        <b className="text-indigo-300">machine</b>.
      </p>
      <p className="w-full text-base md:text-lg xl:text-2xl text-white max-w-5xl">
        <b className="text-purple-300">Double-click</b> to run the{" "}
        <b className="text-pink-300">executable</b> to automatically install MuseLab.
      </p>
      <ul className="grid w-full max-w-4xl grid-cols-1 sm:grid-cols-3 gap-5 mt-8">
        {downloads.map((download) => (
          <li key={download.title}>
            <Downloader {...download} />
          </li>
        ))}
      </ul>
      <p className="w-full text-base md:text-lg xl:text-2xl text-white max-w-5xl my-6">
        Or, if you prefer to install MuseLab <b className="text-orange-300">manually:</b>
      </p>
      <Link
        className="relative flex flex-col items-center justify-center rounded-lg backdrop-blur-xs py-8 ring-1 ring-slate-600 bg-blue-950/30 hover:scale-105 hover:shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-300 ease-in-out w-full max-w-xs overflow-hidden"
        href="/download/manual"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center text-7xl lg:text-8xl text-slate-700/50"
        >
          <MdFolderZip />
        </span>
        <span className="relative z-10 text-xl xl:text-3xl font-black text-white">Zip file</span>
        <span className="relative z-10 text-white/60 text-sm xl:text-lg">Instructions</span>
      </Link>
    </Layout>
  );
}
