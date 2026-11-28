import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FiActivity, FiFileText, FiFolder, FiRefreshCw, FiUsers } from "react-icons/fi";
import AdminLayout from "../../components/adminlayout";
import Button from "../../components/button";
import { Checkbox } from "../../components/forms";
import { EmptyState, ErrorState, Notice, Panel, PanelHeader } from "../../components/ui";
import { PageSpinner } from "../../components/spinner";
import { Meter, MeterList, StatTile, TABLE_CLASS, TD_CLASS, TH_CLASS } from "../../components/admin-ui";
import useApi from "../../hooks/useApi";
import useNow from "../../hooks/useNow";
import {
  formatBytes,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatRelative,
  plural,
} from "../../utils/format";

const AUTO_REFRESH_MS = 30000;

function entries(map) {
  return Object.entries(map && typeof map === "object" ? map : {}).map(([label, value]) => ({
    label,
    value: Number(value) || 0,
  }));
}

function LiveRooms({ live, now }) {
  const rooms = Array.isArray(live?.rooms) ? live.rooms : [];
  return (
    <Panel aria-labelledby="rooms-heading">
      <PanelHeader
        id="rooms-heading"
        title="Live rooms"
        description={`${plural(live?.onlineSessions ?? 0, "live session")} in ${plural(
          live?.activeRooms ?? rooms.length,
          "active room"
        )}.`}
      />
      {rooms.length === 0 ? (
        <EmptyState icon={FiActivity} title="Nobody is in a live session right now." />
      ) : (
        <div className="overflow-x-auto -mx-2">
          <table className={TABLE_CLASS}>
            <caption className="sr-only">Projects with a live session and who is in them</caption>
            <thead>
              <tr>
                <th scope="col" className={TH_CLASS}>Project</th>
                <th scope="col" className={TH_CLASS}>Users</th>
                <th scope="col" className={TH_CLASS}>Live since</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => {
                const users = Array.isArray(room.users) ? room.users : [];
                return (
                  <tr key={room.projectId}>
                    <td className={TD_CLASS}>
                      <Link
                        href={`/projects/${room.projectId}`}
                        className="font-black text-teal-300 hover:text-teal-200 underline-offset-2 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
                      >
                        {room.name || `Project ${room.projectId}`}
                      </Link>
                      <div className="text-xs text-white/50">#{room.projectId}</div>
                    </td>
                    <td className={TD_CLASS}>
                      <span className="sr-only">{plural(users.length, "user")}: </span>
                      <ul className="flex flex-wrap gap-1.5">
                        {users.map((name) => (
                          <li key={name} className="px-2 py-0.5 rounded-md bg-slate-700/60 text-white/90 text-xs font-bold">
                            {name}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      <time dateTime={room.since} title={formatDateTime(room.since)} className="text-white/80">
                        {formatRelative(room.since, now)}
                      </time>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function StatsContent() {
  const { data: stats, error, loading, reload } = useApi("/admin/stats");
  const [auto, setAuto] = useState(false);
  // Whether the latest load was asked for with the Refresh button (announced when it is done).
  const [manual, setManual] = useState(false);
  const now = useNow();

  useEffect(() => {
    if (!auto) return undefined;
    const timer = setInterval(() => {
      setManual(false);
      reload();
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [auto, reload]);

  const refresh = () => {
    setManual(true);
    reload();
  };

  if (!stats) {
    return error ? (
      <ErrorState error={error} onRetry={reload} title="Could not load the statistics." />
    ) : (
      <PageSpinner label="Loading statistics…" />
    );
  }

  const { users = {}, projects = {}, files = {}, live = {}, clients = {}, logs = {}, disk = {} } = stats;
  const diskUsed =
    disk.dataTotalBytes != null && disk.dataFreeBytes != null ? disk.dataTotalBytes - disk.dataFreeBytes : null;
  const pluginVersions = entries(clients.plugin);
  const musescoreVersions = entries(clients.musescore);

  return (
    <div className={`flex flex-col gap-6 ${loading ? "opacity-70" : ""} duration-300`} aria-busy={loading || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Not a live region: the relative time changes every minute. */}
        <p className="text-sm text-white/60">
          Generated{" "}
          <time dateTime={stats.generatedAt} title={formatDateTime(stats.generatedAt)}>
            {formatRelative(stats.generatedAt, now)}
          </time>
          {error && <span className="text-rose-300"> · refresh failed: {error.message}</span>}
        </p>
        {/* Announces the end of a refresh asked for with the button (automatic ones are silent). */}
        <p className="sr-only" role="status">
          {manual && !loading
            ? error
              ? `Refresh failed: ${error.message}`
              : "Statistics refreshed."
            : ""}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Checkbox
            label="Refresh every 30 s"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          <Button size="sm" variant="ghost" onClick={refresh} softDisabled={loading} aria-busy={loading || undefined}>
            <FiRefreshCw aria-hidden="true" className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        </div>
      </div>

      <section aria-label="Totals" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile
          icon={<FiUsers />}
          label="Users"
          value={formatNumber(users.total)}
          detail={`+${formatNumber(users.newLast7d)} in 7 days · +${formatNumber(users.newLast30d)} in 30 days`}
        />
        <StatTile
          icon={<FiFolder />}
          label="Projects"
          value={formatNumber(projects.total)}
          detail={`+${formatNumber(projects.createdLast7d)} in 7 days · +${formatNumber(projects.createdLast30d)} in 30 days`}
        />
        <StatTile
          icon={<FiFileText />}
          label="Saved versions"
          value={formatNumber(files.total)}
          detail={`+${formatNumber(files.createdLast7d)} in 7 days · ${formatBytes(files.storageBytes)} stored`}
        />
        <StatTile
          icon={<FiActivity />}
          label="Online now"
          value={formatNumber(live.onlineSessions)}
          detail={`${plural(live.activeRooms ?? 0, "active room")}`}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel aria-labelledby="users-heading">
          <PanelHeader
            id="users-heading"
            title="Users"
            description={`${plural(users.admins ?? 0, "administrator")}.`}
          />
          <MeterList
            label="Users by verification"
            keepOrder
            total={users.total}
            rows={[
              { label: "Verified", value: users.verified ?? 0 },
              { label: "Not verified", value: users.unverified ?? 0 },
            ]}
          />
        </Panel>
        <Panel aria-labelledby="projects-heading">
          <PanelHeader id="projects-heading" title="Projects by MuseScore version" />
          <MeterList
            label="Projects by MuseScore version"
            keepOrder
            total={projects.total}
            rows={[
              { label: "MuseScore 4", value: projects.musescore4 ?? 0 },
              { label: "MuseScore 3", value: projects.musescore3 ?? 0 },
            ]}
          />
        </Panel>
      </div>

      <LiveRooms live={live} now={now} />

      <Panel aria-labelledby="clients-heading">
        <PanelHeader
          id="clients-heading"
          title="Clients in live sessions"
          description={`What the plugins reported when joining (${plural(live.onlineSessions ?? 0, "live session")}).`}
        />
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="font-black text-white mb-3">Plugin version</h3>
            <MeterList label="Plugin versions" rows={pluginVersions} emptyText="No live sessions." />
          </div>
          <div>
            <h3 className="font-black text-white mb-3">MuseScore version</h3>
            <MeterList label="MuseScore versions" rows={musescoreVersions} emptyText="No live sessions." />
          </div>
        </div>
      </Panel>

      <Panel aria-labelledby="storage-heading">
        <PanelHeader id="storage-heading" title="Storage" />
        <div className="grid gap-8 lg:grid-cols-2">
          {diskUsed !== null ? (
            <Meter
              label="Data volume"
              value={diskUsed}
              max={disk.dataTotalBytes}
              valueText={`${formatBytes(diskUsed)} used of ${formatBytes(disk.dataTotalBytes)} (${formatPercent(
                diskUsed,
                disk.dataTotalBytes
              )}) · ${formatBytes(disk.dataFreeBytes)} free`}
            />
          ) : (
            <p className="text-sm text-white/60">Disk usage is not available.</p>
          )}
          <dl className="grid grid-cols-2 gap-4 content-start">
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50">Score files</dt>
              <dd className="font-black text-white text-xl">{formatBytes(files.storageBytes)}</dd>
              <dd className="text-sm text-white/60">{plural(files.total ?? 0, "version")}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50">Logs</dt>
              <dd className="font-black text-white text-xl">{formatBytes(logs.sizeBytes)}</dd>
              <dd className="text-sm text-white/60">
                <Link href="/admin/logs" className="underline hover:text-white rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400">
                  {plural(logs.count ?? 0, "log")}
                </Link>
              </dd>
            </div>
          </dl>
        </div>
        {logs.retentionDays != null && (
          <Notice tone="info" className="mt-6">
            <p>
              Plugin feedback logs and server error reports are deleted automatically after{" "}
              <b>{plural(logs.retentionDays, "day")}</b>.
            </p>
          </Notice>
        )}
      </Panel>
    </div>
  );
}

export default function Stats() {
  return (
    <AdminLayout title="Statistics" description="Users, projects, live sessions and storage at a glance.">
      <StatsContent />
    </AdminLayout>
  );
}
