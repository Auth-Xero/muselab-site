import React from "react";
import { FiDownload, FiGitBranch, FiRefreshCw, FiServer } from "react-icons/fi";
import AdminLayout from "../../components/adminlayout";
import Button from "../../components/button";
import { Badge, ErrorState, Notice, Panel, PanelHeader } from "../../components/ui";
import { PageSpinner } from "../../components/spinner";
import { TABLE_CLASS, TD_CLASS, TH_CLASS } from "../../components/admin-ui";
import useApi from "../../hooks/useApi";
import useNow from "../../hooks/useNow";
import { formatDateTime, formatDuration } from "../../utils/format";

function ReleaseContent() {
  const { data, error, loading, reload } = useApi("/admin/release");
  const now = useNow();

  if (!data) {
    return error ? (
      <ErrorState error={error} onRetry={reload} title="Could not load the release status." />
    ) : (
      <PageSpinner label="Loading release status…" />
    );
  }

  const server = data.server || {};
  const plugins = (Array.isArray(data.plugins) ? data.plugins : [])
    .slice()
    .sort((a, b) => (b.musescore ?? 0) - (a.musescore ?? 0));
  const started = server.startedAt ? Date.parse(server.startedAt) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {/* The data above stays on screen when a refresh fails, so say that it did. */}
        {error && (
          <p className="text-sm text-rose-300" role="alert">
            Refresh failed: {error.message}
          </p>
        )}
        <Button size="sm" variant="ghost" onClick={reload} softDisabled={loading} aria-busy={loading || undefined}>
          <FiRefreshCw aria-hidden="true" className={loading ? "animate-spin" : ""} /> Refresh
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel aria-labelledby="server-heading">
          <PanelHeader id="server-heading" title="API server" />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50 flex items-center gap-1">
                <FiGitBranch aria-hidden="true" /> Revision
              </dt>
              <dd className="font-mono text-white text-lg break-all">{server.revision || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50 flex items-center gap-1">
                <FiServer aria-hidden="true" /> Running since
              </dt>
              <dd className="text-white font-black">{formatDateTime(server.startedAt)}</dd>
              <dd className="text-sm text-white/60">
                {started && now ? `Up ${formatDuration(now - started)}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50">Java</dt>
              <dd className="text-white font-black">{server.java || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50">Spring Boot</dt>
              <dd className="text-white font-black">{server.springBoot || "—"}</dd>
            </div>
          </dl>
        </Panel>

        <Panel aria-labelledby="plugins-heading">
          <PanelHeader id="plugins-heading" title="Plugins being served" />
          {plugins.length === 0 ? (
            <p className="text-sm text-white/60">The server reports no plugin releases.</p>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className={TABLE_CLASS}>
                <thead>
                  <tr>
                    <th scope="col" className={TH_CLASS}>MuseScore</th>
                    <th scope="col" className={TH_CLASS}>Version</th>
                    <th scope="col" className={TH_CLASS}>
                      <span className="sr-only">Download</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plugins.map((plugin) => (
                    <tr key={plugin.musescore}>
                      <td className={`${TD_CLASS} font-black text-white`}>MuseScore {plugin.musescore}</td>
                      <td className={TD_CLASS}>
                        <Badge tone={/alpha|beta|rc/i.test(plugin.version || "") ? "amber" : "teal"}>
                          {plugin.version || "unknown"}
                        </Badge>
                      </td>
                      <td className={`${TD_CLASS} text-right`}>
                        {plugin.download && (
                          <a
                            href={plugin.download}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-300 hover:text-teal-200 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
                          >
                            <FiDownload aria-hidden="true" /> Download
                            <span className="sr-only"> the MuseScore {plugin.musescore} plugin</span>
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <Notice tone="info" title="How to release">
        <p>
          {data.howToRelease ||
            "Merge main into prod on GitHub; Jenkins tests and deploys server and plugins together."}
        </p>
        <p className="text-white/70">
          Plugins can no longer be uploaded here: server and plugins are always released together
          from git, so the versions above are exactly what is deployed.
        </p>
      </Notice>
    </div>
  );
}

export default function Release() {
  return (
    <AdminLayout title="Release status" description="What is deployed right now (read only).">
      <ReleaseContent />
    </AdminLayout>
  );
}
