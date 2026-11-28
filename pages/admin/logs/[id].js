import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiArrowLeft } from "react-icons/fi";
import AdminLayout from "../../../components/adminlayout";
import Button from "../../../components/button";
import { ConfirmDialog } from "../../../components/modal";
import { Badge, ErrorState, Panel } from "../../../components/ui";
import { PageSpinner } from "../../../components/spinner";
import LogViewer from "../../../components/log-viewer";
import useApi from "../../../hooks/useApi";
import useNow from "../../../hooks/useNow";
import { apiDownload, apiRequest } from "../../../utils/api";
import { setFlash } from "../../../utils/flash";
import { formatBytes, formatDateTime, formatRelative, plural } from "../../../utils/format";
import { LOG_KINDS, expiresAt, formatExpiry, knownRetentionDays, logListUrl } from "../../../utils/logs";
import { showError } from "../../../utils/verify";

function Meta({ meta, retentionDays, now }) {
  const expires = expiresAt(meta.createdAt, retentionDays);
  const filterLink = (query, text) => (
    <Link
      href={{ pathname: "/admin/logs", query }}
      className="text-teal-300 hover:text-teal-200 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
    >
      {text}
    </Link>
  );
  const item = "min-w-0";
  const dt = "text-xs uppercase tracking-wider text-white/50";
  const dd = "text-white font-bold break-words";
  return (
    <dl className="grid gap-4 grid-cols-2 md:grid-cols-4">
      <div className={item}>
        <dt className={dt}>Kind</dt>
        <dd className={dd}>{LOG_KINDS[meta.kind] || meta.kind}</dd>
      </div>
      <div className={item}>
        <dt className={dt}>Created</dt>
        <dd className={dd}>{formatDateTime(meta.createdAt)}</dd>
        <dd className="text-xs text-white/50">{now ? formatRelative(meta.createdAt, now) : ""}</dd>
      </div>
      <div className={item}>
        <dt className={dt}>Deleted automatically</dt>
        <dd className={dd}>{expires ? formatDateTime(expires) : "—"}</dd>
        <dd className={`text-xs ${expires && now && expires <= now ? "text-amber-200/80" : "text-white/50"}`}>
          {formatExpiry(expires, now, { prefix: false })}
        </dd>
      </div>
      <div className={item}>
        <dt className={dt}>User</dt>
        <dd className={dd}>
          {meta.username ? filterLink({ user: meta.username }, meta.username) : "—"}
          {meta.userId != null && <span className="text-white/50 font-normal"> #{meta.userId}</span>}
        </dd>
      </div>
      <div className={item}>
        <dt className={dt}>Project</dt>
        <dd className={dd}>
          {meta.projectId != null ? (
            <>
              <Link
                href={`/projects/${meta.projectId}`}
                className="text-teal-300 hover:text-teal-200 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                {meta.projectName || `Project ${meta.projectId}`}
              </Link>{" "}
              <span className="text-white/50 font-normal">#{meta.projectId}</span>
            </>
          ) : (
            "—"
          )}
        </dd>
        {meta.projectId != null && (
          <dd className="text-xs">{filterLink({ projectId: String(meta.projectId) }, "Logs of this project")}</dd>
        )}
      </div>
      <div className={item}>
        <dt className={dt}>Plugin / MuseScore</dt>
        <dd className={dd}>
          {meta.pluginVersion || meta.musescoreVersion ? (
            `${meta.pluginVersion || "unknown"} / ${meta.musescoreVersion || "unknown"}`
          ) : (
            <span className="text-white/60 font-normal">Not recorded (older log)</span>
          )}
        </dd>
      </div>
      <div className={item}>
        <dt className={dt}>Size</dt>
        <dd className={dd}>
          {formatBytes(meta.sizeBytes)} · {meta.lineCount != null ? plural(meta.lineCount, "line") : "— lines"}
        </dd>
      </div>
      <div className={item}>
        <dt className={dt}>Issues</dt>
        <dd className="flex flex-wrap gap-1.5 mt-0.5">
          <Badge tone={meta.errorCount ? "rose" : "slate"}>{plural(meta.errorCount ?? 0, "error")}</Badge>
          <Badge tone={meta.warningCount ? "amber" : "slate"}>{plural(meta.warningCount ?? 0, "warning")}</Badge>
        </dd>
      </div>
    </dl>
  );
}

function LogContent() {
  const router = useRouter();
  const now = useNow();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const path = id ? `/admin/logs/${encodeURIComponent(id)}` : null;
  const { data, error, reload } = useApi(path);
  const [downloading, setDownloading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const back = (
    <Button href={logListUrl()} variant="ghost" size="sm">
      <FiArrowLeft aria-hidden="true" /> All logs
    </Button>
  );

  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        <div>{back}</div>
        {error ? (
          <ErrorState
            error={error}
            onRetry={error.status === 404 ? undefined : reload}
            title={error.status === 404 ? "This log does not exist (any more)." : "Could not load the log."}
          />
        ) : (
          <PageSpinner label="Loading the log…" />
        )}
      </div>
    );
  }

  const meta = data.meta || {};
  const lines = Array.isArray(data.lines) ? data.lines : [];

  const download = async () => {
    setDownloading(true);
    try {
      await apiDownload(`${path}/raw`, `${meta.id || id}.log`);
    } catch (err) {
      showError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await apiRequest(path, { method: "DELETE" });
      setFlash("success", "Log deleted.");
      // Replace: Back must not return to the deleted log's "does not exist" page.
      router.replace(logListUrl());
    } catch (err) {
      showError(err.message);
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {back}
        <code className="text-xs text-white/50 break-all">{meta.id}</code>
      </div>
      <Panel aria-label="About this log">
        {meta.summary && (
          <p className="text-white font-black mb-5 break-words">
            <span className="sr-only">Summary: </span>
            {meta.summary}
          </p>
        )}
        <Meta meta={meta} retentionDays={data.retentionDays || knownRetentionDays()} now={now} />
      </Panel>
      <LogViewer
        lines={lines}
        truncated={Boolean(data.truncated)}
        onDownload={download}
        downloading={downloading}
        onDelete={() => setConfirmDelete(true)}
      />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        busy={deleting}
        title="Delete this log?"
        confirmLabel="Delete log"
      >
        <p>
          The {LOG_KINDS[meta.kind]?.toLowerCase() || "log"} from {formatDateTime(meta.createdAt)}
          {meta.username ? ` by ${meta.username}` : ""} is deleted for good. Download it first if
          you may need it again.
        </p>
      </ConfirmDialog>
    </div>
  );
}

export default function LogPage() {
  return (
    <AdminLayout title="Log viewer">
      <LogContent />
    </AdminLayout>
  );
}
