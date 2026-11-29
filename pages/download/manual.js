import React, { useState } from "react";
import Image from "next/image";
import Layout from "../../components/layout";
import { SELECT_CLASS } from "../../components/forms";
import { apiUrl } from "../../utils/api";

export default function ManualInstall() {
  const [version, setVersion] = useState(3);
  // A plain link: the API answers with Content-Disposition: attachment (no login needed).
  const zipUrl = apiUrl("/plugin/download", { v: version });

  return (
    <Layout title="Manual installation" width="max-w-5xl">
      <h1 className="text-center text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-black text-white mb-10">
        Manual Installation
      </h1>
      <ol className="flex flex-col gap-12 text-base md:text-lg xl:text-2xl text-white">
        <li className="text-center flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-2">
          <span>
            <b className="font-black">1.</b> Choose your MuseScore version
          </span>
          <label htmlFor="ms-version" className="sr-only">
            MuseScore version
          </label>
          <select
            id="ms-version"
            value={version}
            onChange={(e) => setVersion(Number(e.target.value))}
            className={`${SELECT_CLASS} w-auto h-10`}
          >
            <option value={3}>MuseScore 3 (stable)</option>
            <option value={4}>MuseScore 4 (alpha)</option>
          </select>
          <span>
            and download the{" "}
            <a
              href={zipUrl}
              className="text-teal-400 underline hover:text-teal-200 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              ZIP file
            </a>
            {version >= 4 ? " (alpha build)" : ""}.
          </span>
        </li>
        <li className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
          <p className="md:w-1/2 text-center md:text-right">
            <b className="font-black">2.</b> Open <b className="text-blue-400">MuseScore</b> and go
            to <b className="text-purple-300">Edit{" > "}Preferences.</b> Locate the path to the{" "}
            <b className="text-red-300">Plugins</b> folder.
          </p>
          <div className="md:w-1/2 flex justify-center md:justify-start">
            <Image
              src="/assets/plugin-path.png"
              width={512}
              height={488}
              alt="The Plugins folder path in the MuseScore preferences"
              className="ring-8 ring-teal-400 w-full max-w-[300px] h-auto"
            />
          </div>
        </li>
        <li className="text-center">
          <b className="font-black">3.</b> Extract the contents of the downloaded zip file and move
          them to the path you found in step 2.
        </li>
        <li className="flex flex-col-reverse md:flex-row items-center gap-6 md:gap-10">
          <div className="md:w-1/2 flex justify-center md:justify-end">
            <Image
              src="/assets/reload-plugin.png"
              width={540}
              height={276}
              alt="The Reload Plugins button in the MuseScore Plugin Manager"
              className="ring-8 ring-teal-400 w-full max-w-[400px] h-auto"
            />
          </div>
          <p className="md:w-1/2 text-center md:text-left">
            <b className="font-black">4.</b> In <b className="text-blue-400">MuseScore</b>, go to{" "}
            <b className="text-emerald-400">Plugins{" > "}Plugin Manager</b> and click{" "}
            <b className="text-lime-400">Reload Plugins</b>.
          </p>
        </li>
        <li className="text-center">
          <b className="font-black">5.</b> On the left, make sure{" "}
          <b className="text-teal-300">MuseLab</b> is checked, then press &quot;
          <b className="text-green-300">OK</b>.&quot;
        </li>
        <li className="text-center">
          <b className="font-black">6.</b> You&apos;re all set! To use{" "}
          <b className="text-teal-300">MuseLab</b>, click on{" "}
          <b className="text-fuchsia-300">Plugins {">"} MuseLab</b>.
        </li>
      </ol>
    </Layout>
  );
}
