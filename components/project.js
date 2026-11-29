import React from "react";
import Link from "next/link";
import { Badge } from "./ui";
import { PresetBadge } from "./permissions";
import { membersOf } from "../utils/permissions";
import { formatDate } from "../utils/format";

/** A project tile on the projects page. */
export default function ProjectCard({ project, session }) {
  const members = membersOf(project);
  const me = members.find((m) => session && m.id === session.userId);
  const files = Array.isArray(project.files) ? project.files : [];
  const latest = files.reduce((max, f) => (f.date && (!max || f.date > max) ? f.date : max), null);
  const details = [project.genre, project.ensemble].filter((v) => v && v !== "Any").join(" · ");

  return (
    <Link
      href={`/projects/${project.projectId}`}
      className="group flex flex-col h-full rounded-xl ring-1 ring-slate-600 bg-blue-950/30 backdrop-blur-xs p-5 hover:scale-[1.02] hover:shadow-sm hover:bg-blue-950/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-300 ease-in-out"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg sm:text-xl font-black text-white break-words group-hover:text-teal-200 duration-300">
          {project.name || "Untitled project"}
        </h2>
        {project.version && <Badge tone="teal">MuseScore {project.version}</Badge>}
      </div>
      <p className="text-white/60 text-sm mt-1 min-h-5">{details}</p>
      <dl className="grid grid-cols-3 gap-2 mt-4 text-sm">
        <div>
          <dt className="text-white/50 text-xs uppercase tracking-wider">Members</dt>
          <dd className="font-black text-white">{members.length}</dd>
        </div>
        <div>
          <dt className="text-white/50 text-xs uppercase tracking-wider">Versions</dt>
          <dd className="font-black text-white">{files.length}</dd>
        </div>
        <div>
          <dt className="text-white/50 text-xs uppercase tracking-wider">Updated</dt>
          <dd className="font-black text-white">{formatDate(latest || project.date)}</dd>
        </div>
      </dl>
      {me && (
        <p className="mt-auto pt-4 flex items-center gap-2 text-xs text-white/60">
          Your access: <PresetBadge preset={me.preset} />
        </p>
      )}
    </Link>
  );
}
