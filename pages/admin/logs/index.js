import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiChevronDown, FiChevronLeft, FiChevronRight, FiFileText, FiFilter, FiX } from "react-icons/fi";
import AdminLayout from "../../../components/adminlayout";
import Button from "../../../components/button";
import { INPUT_CLASS, SELECT_CLASS } from "../../../components/forms";
import { Badge, EmptyState, ErrorState, Notice, Panel } from "../../../components/ui";
import { PageSpinner } from "../../../components/spinner";
import { TABLE_CLASS, TD_CLASS, TH_CLASS } from "../../../components/admin-ui";
import useApi from "../../../hooks/useApi";
import useNow from "../../../hooks/useNow";
import { formatBytes, formatDateTime, formatNumber, plural } from "../../../utils/format";
import { expiresAt, formatExpiry, rememberLogList, rememberRetentionDays } from "../../../utils/logs";

const FILTER_KEYS = ["q", "kind", "user", "projectId", "from", "to", "sort", "size"];
const DEFAULT_SIZE = 50;
const DEFAULT_RETENTION = 30;

function one(value) {
  return Array.isArray(value) ? value[0] : value;
}

/** The filters in the URL, cleaned up. */
function filtersFrom(query) {
  const f = {};
  FILTER_KEYS.forEach((key) => {
    const value = one(query[key]);
    if (typeof value === "string" && value.trim() !== "") f[key] = value.trim();
  });
  if (f.kind && f.kind !== "plugin" && f.kind !== "server") delete f.kind;
  if (f.sort && f.sort !== "oldest") delete f.sort;
  if (f.projectId && !/^\d+$/.test(f.projectId)) delete f.projectId;
  if (f.size && !["25", "50", "100"].includes(f.size)) delete f.size;
  if (f.q) f.q = f.q.slice(0, 200);
  const page = Number.parseInt(one(query.page) || "0", 10);
  return { filters: f, page: Number.isFinite(page) && page > 0 ? page : 0 };
}

/**
 * The UTC date (YYYY-MM-DD) `offsetDays` days ago. `from` and `to` are sent as ISO dates,
 * read as whole UTC days with `to` included (the contract's times are all UTC).
 */
function isoDay(offsetDays) {
  return new Date(Date.now() - offsetDays * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

function FilterForm({ initial, onApply, retentionDays }) {
  const initialKey = JSON.stringify(initial);
  const [draft, setDraft] = useState(initial);
  const [draftOf, setDraftOf] = useState(initialKey);
  if (draftOf !== initialKey) {
    // The filters in the URL changed (applied, cleared, Back): start again from them. Done
    // here instead of remounting the form with a key, which would drop the keyboard focus
    // from the button that was just pressed.
    setDraftOf(initialKey);
    setDraft(initial);
  }
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const field = "flex flex-col gap-1.5 min-w-0";
  const label = "text-xs font-bold text-white/60";

  const preset = (days) => {
    const next = { ...draft, from: days === null ? "" : isoDay(days), to: "" };
    setDraft(next);
    onApply(next);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      className="flex flex-col gap-4"
      role="search"
      aria-label="Filter logs"
    >
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <div className={`${field} col-span-2`}>
          <label htmlFor="log-q" className={label}>
            Text in the log
          </label>
          <input
            id="log-q"
            type="search"
            className={`${INPUT_CLASS} h-10 text-sm`}
            value={draft.q || ""}
            onChange={set("q")}
            maxLength={200}
            placeholder="e.g. Error joining Project"
          />
        </div>
        <div className={field}>
          <label htmlFor="log-kind" className={label}>
            Kind
          </label>
          <select id="log-kind" className={`${SELECT_CLASS} h-10 text-sm`} value={draft.kind || ""} onChange={set("kind")}>
            <option value="">All logs</option>
            <option value="plugin">Plugin feedback</option>
            <option value="server">Server error reports</option>
          </select>
        </div>
        <div className={field}>
          <label htmlFor="log-sort" className={label}>
            Order
          </label>
          <select id="log-sort" className={`${SELECT_CLASS} h-10 text-sm`} value={draft.sort || ""} onChange={set("sort")}>
            <option value="">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        <div className={field}>
          <label htmlFor="log-user" className={label}>
            Username (exact)
          </label>
          <input
            id="log-user"
            className={`${INPUT_CLASS} h-10 text-sm`}
            value={draft.user || ""}
            onChange={set("user")}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className={field}>
          <label htmlFor="log-project" className={label}>
            Project ID
          </label>
          <input
            id="log-project"
            inputMode="numeric"
            pattern="[0-9]*"
            className={`${INPUT_CLASS} h-10 text-sm`}
            value={draft.projectId || ""}
            onChange={(e) => setDraft((d) => ({ ...d, projectId: e.target.value.replace(/\D/g, "") }))}
          />
        </div>
        <div className={field}>
          <label htmlFor="log-from" className={label}>
            From (UTC day)
          </label>
          <input
            id="log-from"
            type="date"
            className={`${INPUT_CLASS} h-10 text-sm`}
            value={draft.from || ""}
            max={draft.to || undefined}
            onChange={set("from")}
            aria-describedby="log-dates-hint"
          />
        </div>
        <div className={field}>
          <label htmlFor="log-to" className={label}>
            To (UTC day, included)
          </label>
          <input
            id="log-to"
            type="date"
            className={`${INPUT_CLASS} h-10 text-sm`}
            value={draft.to || ""}
            min={draft.from || undefined}
            onChange={set("to")}
            aria-describedby="log-dates-hint"
          />
        </div>
      </div>
      <p id="log-dates-hint" className="text-xs text-white/50 -mt-2">
        Dates are whole days in UTC, so they can differ by a few hours from the local times in the
        list. Both the From and the To day are included.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date presets">
          <span className="text-xs font-bold text-white/60">Quick range (UTC days):</span>
          {[
            ["Today", 0],
            ["Last 7 days", 6],
            [`All (${plural(retentionDays, "day")})`, null],
          ].map(([text, days]) => (
            <button
              key={text}
              type="button"
              onClick={() => preset(days)}
              className="px-2.5 py-1 rounded-md text-xs font-bold ring-1 ring-slate-600 text-white/80 hover:bg-slate-600/50 hover:text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              {text}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDraft({});
              onApply({});
            }}
          >
            <FiX aria-hidden="true" /> Clear
          </Button>
          <Button size="sm" type="submit">
            <FiFilter aria-hidden="true" /> Apply filters
          </Button>
        </div>
      </div>
    </form>
  );
}

function Issues({ item }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {item.errorCount > 0 && (
        <Badge tone="rose" title={plural(item.errorCount, "error line")}>
          {formatNumber(item.errorCount)} <span className="sr-only">{item.errorCount === 1 ? "error" : "errors"}</span>
          <span aria-hidden="true">err</span>
        </Badge>
      )}
      {item.warningCount > 0 && (
        <Badge tone="amber" title={plural(item.warningCount, "warning line")}>
          {formatNumber(item.warningCount)} <span className="sr-only">{item.warningCount === 1 ? "warning" : "warnings"}</span>
          <span aria-hidden="true">warn</span>
        </Badge>
      )}
      {!item.errorCount && !item.warningCount && <span className="text-white/40 text-xs">none</span>}
    </span>
  );
}

function KindBadge({ kind }) {
  return <Badge tone={kind === "server" ? "violet" : "sky"}>{kind === "server" ? "Server" : "Plugin"}</Badge>;
}

function Client({ item }) {
  if (!item.pluginVersion && !item.musescoreVersion) return <span className="text-white/40">—</span>;
  return (
    <span className="text-white/80 whitespace-nowrap">
      {item.pluginVersion ? `v${item.pluginVersion}` : "?"}
      <span className="text-white/50"> · MS {item.musescoreVersion || "?"}</span>
    </span>
  );
}

/** "deleted in 12 days" under a log, with the exact date as a tooltip. */
function ExpiryNote({ expires, now, className = "" }) {
  if (!expires || !now) return null;
  const due = expires <= now;
  return (
    <div
      className={`text-xs ${due ? "text-amber-200/80" : "text-white/50"} ${className}`}
      title={`Deleted automatically on ${formatDateTime(expires)}`}
    >
      {formatExpiry(expires, now)}
    </div>
  );
}

function LogsContent() {
  const router = useRouter();
  const now = useNow();
  const { filters, page } = filtersFrom(router.query);
  const size = Number(filters.size || DEFAULT_SIZE);
  const params = new URLSearchParams({ ...filters, page: String(page), size: String(size) });
  const { data, error, loading, reload } = useApi(router.isReady ? `/admin/logs?${params}` : null);

  useEffect(() => {
    if (router.isReady) rememberLogList(router.asPath);
  }, [router.isReady, router.asPath]);

  const reportedRetention = data ? data.retentionDays : undefined;
  useEffect(() => {
    rememberRetentionDays(reportedRetention);
  }, [reportedRetention]);

  const go = (nextFilters, nextPage = 0, { replace = false } = {}) => {
    const query = {};
    Object.entries(nextFilters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") query[key] = String(value).trim();
    });
    if (nextPage > 0) query.page = String(nextPage);
    router[replace ? "replace" : "push"]({ pathname: "/admin/logs", query }, undefined, { shallow: true, scroll: false });
  };

  const items = Array.isArray(data?.items) ? data.items : [];
  const total = data?.total ?? 0;
  const retentionDays = data?.retentionDays ?? DEFAULT_RETENTION;
  const pages = Math.max(1, Math.ceil(total / size));
  // E.g. after deleting the only log of the last page, or an old link after the cleanup ran.
  const pastEnd = Boolean(data) && !loading && total > 0 && page >= pages;
  const first = total === 0 ? 0 : page * size + 1;
  const last = Math.min(total, (page + 1) * size);
  const filtersKey = JSON.stringify(filters);

  // Move a page number past the end to the last page (replace, so Back skips the empty page).
  useEffect(() => {
    if (!pastEnd) return;
    const query = JSON.parse(filtersKey);
    if (pages > 1) query.page = String(pages - 1);
    router.replace({ pathname: "/admin/logs", query }, undefined, { shallow: true, scroll: false });
  }, [pastEnd, pages, filtersKey, router]);
  const active = Object.keys(filters).filter((k) => k !== "size" && k !== "sort").length;
  const openLog = (item) => router.push(`/admin/logs/${encodeURIComponent(item.id)}`);

  // On phones the filter form starts folded unless filters are set; null = not toggled yet.
  const [filtersToggled, setFiltersToggled] = useState(null);
  const filtersOpen = filtersToggled ?? active > 0;
  const filtersToggle = useRef(null);

  const applyFilters = (next) => {
    go({ ...next, size: filters.size });
    // Phones: fold the form again so the results are in view, and keep the focus on its toggle.
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 48rem)").matches) {
      setFiltersToggled(false);
      filtersToggle.current?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Notice tone="info">
        <p>
          Plugin feedback logs and server error reports are <b>deleted automatically after{" "}
          {plural(retentionDays, "day")}</b>. Download a log if you need to keep it longer.
        </p>
      </Notice>

      <Panel>
        {/* Phones: the filters fold away behind this button so the results start on the first screen. */}
        <button
          ref={filtersToggle}
          type="button"
          className="md:hidden w-full flex items-center justify-between gap-3 rounded-md text-left font-black text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
          aria-expanded={filtersOpen}
          aria-controls="log-filters"
          onClick={() => setFiltersToggled(!filtersOpen)}
        >
          <span className="inline-flex items-center gap-2">
            <FiFilter aria-hidden="true" />
            <span>
              Filters
              {active > 0 && <span className="text-sm font-bold text-teal-200"> ({active} active)</span>}
            </span>
          </span>
          <FiChevronDown aria-hidden="true" className={`duration-200 ${filtersOpen ? "rotate-180" : ""}`} />
        </button>
        <div id="log-filters" className={filtersOpen ? "mt-4 md:mt-0" : "hidden md:block"}>
          {router.isReady && (
            <FilterForm initial={filters} retentionDays={retentionDays} onApply={applyFilters} />
          )}
        </div>
      </Panel>

      <Panel className="p-0 sm:p-0 overflow-hidden" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 pt-5">
          <h2 id="results-heading" className="text-lg font-black text-white" aria-live="polite">
            {data
              ? total === 0
                ? "No logs"
                : pastEnd || first > last
                  ? plural(total, "log")
                  : `${formatNumber(first)}–${formatNumber(last)} of ${plural(total, "log")}`
              : "Logs"}
            {active > 0 && <span className="text-white/50 font-bold text-sm"> · {plural(active, "filter")}</span>}
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="log-size" className="text-sm text-white/60">
              Per page
            </label>
            <select
              id="log-size"
              className="h-9 pl-2 pr-7 rounded-md text-sm bg-slate-800/70 ring-1 ring-slate-600 text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              value={String(size)}
              onChange={(e) => go({ ...filters, size: e.target.value === String(DEFAULT_SIZE) ? "" : e.target.value })}
            >
              {["25", "50", "100"].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`mt-4 ${loading && data ? "opacity-60" : ""} duration-200`} aria-busy={loading || undefined}>
          {error ? (
            <div className="p-5">
              <ErrorState error={error} onRetry={reload} title="Could not load the logs." />
            </div>
          ) : !data ? (
            <PageSpinner label="Loading logs…" />
          ) : items.length === 0 && total > 0 ? (
            <EmptyState icon={FiFileText} title="This page is past the end of the list.">
              <Button size="sm" variant="ghost" onClick={() => go(filters, pages - 1, { replace: true })}>
                Go to the last page
              </Button>
            </EmptyState>
          ) : items.length === 0 ? (
            <EmptyState icon={FiFileText} title={active > 0 ? "No logs match these filters." : "No logs yet."}>
              {active > 0 && (
                <Button size="sm" variant="ghost" onClick={() => go({})}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              {/* Phones: one card per log. */}
              <ul className="md:hidden divide-y divide-slate-700/70 border-t border-slate-700/70">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/admin/logs/${encodeURIComponent(item.id)}`}
                      className="block px-5 py-4 hover:bg-slate-700/30 focus:outline-hidden focus-visible:bg-slate-700/40"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <KindBadge kind={item.kind} />
                        <span className="text-sm font-black text-white">{formatDateTime(item.createdAt)}</span>
                      </div>
                      <p className="text-sm text-white/80 break-words line-clamp-2">{item.summary || "—"}</p>
                      <p className="text-xs text-white/60 mt-1">
                        {item.username || "no user"}
                        {item.projectName ? ` · ${item.projectName}` : ""} · {formatBytes(item.sizeBytes)}
                      </p>
                      <ExpiryNote expires={expiresAt(item.createdAt, retentionDays)} now={now} className="mt-1" />
                      <div className="mt-2">
                        <Issues item={item} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              {/* Wider screens: a table. */}
              <div className="hidden md:block overflow-x-auto">
                <table className={TABLE_CLASS}>
                  <caption className="sr-only">Logs, {plural(total, "result")}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH_CLASS} pl-6`}>Created</th>
                      <th scope="col" className={TH_CLASS}>Kind</th>
                      <th scope="col" className={TH_CLASS}>User</th>
                      <th scope="col" className={TH_CLASS}>Project</th>
                      <th scope="col" className={`${TH_CLASS} hidden xl:table-cell`}>Client</th>
                      <th scope="col" className={TH_CLASS}>Size</th>
                      <th scope="col" className={TH_CLASS}>Issues</th>
                      <th scope="col" className={`${TH_CLASS} pr-6`}>Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const expires = expiresAt(item.createdAt, retentionDays);
                      return (
                        <tr
                          key={item.id}
                          onClick={(e) => {
                            if (e.target.closest("a, button")) return;
                            openLog(item);
                          }}
                          className="cursor-pointer hover:bg-slate-700/30 duration-150"
                        >
                          <td className={`${TD_CLASS} pl-6 whitespace-nowrap`}>
                            <Link
                              href={`/admin/logs/${encodeURIComponent(item.id)}`}
                              className="font-black text-teal-300 hover:text-teal-200 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
                            >
                              {formatDateTime(item.createdAt)}
                            </Link>
                            <ExpiryNote expires={expires} now={now} />
                          </td>
                          <td className={TD_CLASS}>
                            <KindBadge kind={item.kind} />
                          </td>
                          <td className={`${TD_CLASS} whitespace-nowrap`}>
                            {item.username ? (
                              <button
                                type="button"
                                onClick={() => go({ ...filters, user: item.username })}
                                className="text-white/90 hover:text-teal-200 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
                                title={`Show only logs of ${item.username}`}
                              >
                                {item.username}
                              </button>
                            ) : (
                              <span className="text-white/40">—</span>
                            )}
                          </td>
                          <td className={TD_CLASS}>
                            {item.projectId != null ? (
                              <button
                                type="button"
                                onClick={() => go({ ...filters, projectId: String(item.projectId) })}
                                className="text-left text-white/90 hover:text-teal-200 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
                                title={`Show only logs of project ${item.projectId}`}
                              >
                                {item.projectName || "Project"} <span className="text-white/50">#{item.projectId}</span>
                              </button>
                            ) : (
                              <span className="text-white/40">—</span>
                            )}
                          </td>
                          <td className={`${TD_CLASS} hidden xl:table-cell`}>
                            <Client item={item} />
                          </td>
                          <td className={`${TD_CLASS} whitespace-nowrap tabular-nums`}>
                            {formatBytes(item.sizeBytes)}
                            <div className="text-xs text-white/50">{plural(item.lineCount ?? 0, "line")}</div>
                          </td>
                          <td className={TD_CLASS}>
                            <Issues item={item} />
                          </td>
                          <td className={`${TD_CLASS} pr-6 max-w-md`}>
                            <span className="block truncate text-white/80" title={item.summary || undefined}>
                              {item.summary || "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {data && total > 0 && (
          <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-t border-slate-700/70">
            {/* softDisabled: pressing Next onto the last page must not drop the focus. */}
            <Button size="sm" variant="ghost" softDisabled={page <= 0} onClick={() => go(filters, page - 1)}>
              <FiChevronLeft aria-hidden="true" /> Previous
            </Button>
            <span className="text-sm text-white/70">
              Page {formatNumber(page + 1)} of {formatNumber(pages)}
            </span>
            <Button size="sm" variant="ghost" softDisabled={page + 1 >= pages} onClick={() => go(filters, page + 1)}>
              Next <FiChevronRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </Panel>
    </div>
  );
}

export default function Logs() {
  return (
    <AdminLayout
      title="Logs"
      description="Feedback logs sent from the plugins and error reports written by the API server."
    >
      <LogsContent />
    </AdminLayout>
  );
}
