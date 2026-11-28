import React, { useEffect } from "react";
import { Badge, Panel, PanelHeader } from "./ui";
import Spinner from "./spinner";
import useApi from "../hooks/useApi";
import { formatDateTime, formatRelative } from "../utils/format";

// How often the list is fetched again while the page is visible.
const REFRESH_MS = 10000;

const ACTIVITIES = {
  editing: { label: "Editing", tone: "teal" },
  selecting: { label: "Selecting", tone: "sky" },
  typing: { label: "Typing", tone: "violet" },
  idle: { label: "Idle", tone: "slate" },
};

// API servers without the presence endpoint answer like this; then there is no panel.
const NOT_AVAILABLE = new Set([404, 405, 501]);

/** "Measure 17 · Trumpet in B♭ 1" (the plugins send 0-based measure and staff indexes). */
function position(entry) {
  const parts = [];
  if (Number.isInteger(entry.measure)) parts.push(`Measure ${entry.measure + 1}`);
  if (entry.staffName) parts.push(entry.staffName);
  else if (Number.isInteger(entry.staff)) parts.push(`Staff ${entry.staff + 1}`);
  return parts.join(" · ");
}

/**
 * "In the session now": who has the project open in the MuseLab plugin and where they are in
 * the score (GET /projects/{id}/presence), refreshed about every 10 seconds.
 */
export default function ProjectPresence({ projectId, session }) {
  const { data, error, loading, reload } = useApi(`/projects/${projectId}/presence`);

  useEffect(() => {
    let timer = null;
    const start = () => {
      if (!timer) timer = setInterval(reload, REFRESH_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        reload();
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload]);

  if (!data && error && NOT_AVAILABLE.has(error.status)) return null;

  const users = Array.isArray(data?.users) ? data.users : [];
  // Relative times against the server's clock, so a wrong clock here does not matter.
  const serverNow = data?.generatedAt ? Date.parse(data.generatedAt) : null;

  return (
    <Panel aria-labelledby="presence-heading" aria-busy={(loading && !data) || undefined}>
      <PanelHeader
        id="presence-heading"
        title={data ? `In the session now (${users.length})` : "In the session now"}
        description="Who has this project open in the MuseLab plugin, and where they are in the score."
      />
      {!data ? (
        error ? (
          <p className="text-sm text-rose-200">Could not load who is in the session: {error.message}</p>
        ) : (
          <Spinner label="Loading who is in the session…" showLabel />
        )
      ) : users.length === 0 ? (
        <p className="text-sm text-white/60">Nobody has this project open in the plugin right now.</p>
      ) : (
        <ul className="divide-y divide-slate-700/70">
          {users.map((entry) => {
            const user = entry.user || {};
            const activity = ACTIVITIES[entry.activity];
            const where = position(entry);
            const isMe = Boolean(session && user.id === session.userId);
            return (
              <li
                key={user.id ?? user.username}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-x-3 gap-y-1"
              >
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-white break-all">{user.username || "Someone"}</span>
                    {isMe && <span className="text-xs text-white/50">(you)</span>}
                    {activity && <Badge tone={activity.tone}>{activity.label}</Badge>}
                  </div>
                  <p className="text-sm text-white/70 break-words">
                    {where || <span className="text-white/50">In the session, no position yet</span>}
                  </p>
                </div>
                {entry.since && (
                  <p className="text-xs text-white/50 pt-0.5">
                    Joined{" "}
                    <time dateTime={entry.since} title={formatDateTime(entry.since)}>
                      {formatRelative(entry.since, serverNow)}
                    </time>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {data && error && (
        <p className="text-xs text-amber-200/90 mt-3">
          Could not refresh ({error.message}); this list may be out of date.
        </p>
      )}
    </Panel>
  );
}
