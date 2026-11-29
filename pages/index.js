import React from "react";
import { IoLogoDiscord } from "react-icons/io5";
import Layout from "../components/layout";
import Button from "../components/button";

export default function Home() {
  return (
    <Layout center className="text-center">
      <h1 className="text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-black text-white mb-5 max-w-6xl">
        Music collaboration made easy.
      </h1>
      <p className="w-full text-lg md:text-2xl xl:text-3xl font-normal text-white max-w-5xl">
        Create <b className="text-fuchsia-400">incredible music</b> together in{" "}
        <b className="text-lime-300">real-time</b> with MuseLab, a{" "}
        <b className="text-teal-400">free plugin</b> for <b className="text-blue-300">MuseScore 3</b> — now
        with <b className="text-blue-300">MuseScore 4</b> <b className="text-amber-300">(alpha)</b> support.
      </p>
      <div className="flex flex-col sm:flex-row gap-4 mt-10">
        <Button href="/download">Download</Button>
        <Button href="https://discord.gg/SKkwy6uDHP" external variant="secondary">
          Join our Discord
          <IoLogoDiscord className="text-2xl" aria-hidden="true" />
        </Button>
      </div>
    </Layout>
  );
}
