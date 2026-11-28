import React, { useState } from "react";
import { FiDownload, FiFileText, FiTrash2, FiUploadCloud } from "react-icons/fi";
import Button from "./button";
import Modal, { ConfirmDialog } from "./modal";
import { INPUT_CLASS, TextField } from "./forms";
import { Badge, EmptyState, Notice, Panel, PanelHeader } from "./ui";
import { apiDownload, apiRequest } from "../utils/api";
import { formatDateTime } from "../utils/format";
import { showError, showSuccess } from "../utils/verify";

const SORTS = {
  newest: { label: "Newest", compare: (a, b) => String(b.date).localeCompare(String(a.date)) },
  oldest: { label: "Oldest", compare: (a, b) => String(a.date).localeCompare(String(b.date)) },
  version: { label: "Version", compare: (a, b) => (b.version ?? 0) - (a.version ?? 0) },
  title: {
    label: "Title",
    compare: (a, b) => (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }),
  },
  user: {
    label: "Uploaded by",
    compare: (a, b) =>
      uploader(a).localeCompare(uploader(b), "en", { sensitivity: "base" }),
  },
};

function uploader(file) {
  return (file.user && file.user.username) || "deleted user";
}

function UploadDialog({ open, onClose, project, onUploaded }) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Choose a MuseScore file (.mscz or .mscx).");
      return;
    }
    if (!/\.(mscz|mscx)$/i.test(file.name)) {
      setError("Only MuseScore files (.mscz or .mscx) can be uploaded.");
      return;
    }
    if (!title.trim()) {
      setError("Give the version a title, e.g. what changed.");
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    form.append("name", file.name);
    form.append("title", title.trim());
    form.append("project_id", String(project.projectId));
    try {
      await apiRequest("/files/upload", { method: "POST", body: form });
      showSuccess(`Uploaded ${file.name}.`);
      onUploaded();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="Upload a version"
      description={`Adds a new version to ${project.name}. Members in the live session get it on their next resync.`}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Version title"
          data-autofocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={128}
          placeholder="e.g. Fixed dynamics in the bridge"
          required
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="upload-file" className="text-sm font-bold text-white/70">
            Score file
          </label>
          <input
            id="upload-file"
            type="file"
            accept=".mscz,.mscx"
            onChange={(e) => setFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
            className={`${INPUT_CLASS} h-auto py-2 file:mr-4 file:rounded-md file:border-0 file:bg-teal-500 file:px-3 file:py-1.5 file:font-black file:text-white hover:file:bg-teal-700`}
            aria-describedby="upload-file-hint"
          />
          <p id="upload-file-hint" className="text-xs text-white/50">
            {project.version >= 4
              ? "MuseScore 4 score (.mscz). Scores from MuseScore 3 must be opened and saved in MuseScore 4 first."
              : "MuseScore 3 score (.mscx or .mscz)."}
          </p>
        </div>
        {error && (
          <Notice tone="error" role="alert">
            <p>{error}</p>
          </Notice>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            <FiUploadCloud aria-hidden="true" /> Upload
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Versions of the project: sort, download, upload (`save` and `edit`), delete (own with `save`, or `manage`). */
export default function ProjectFiles({ project, session, myPermissions, onReload }) {
  const [sort, setSort] = useState("newest");
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const files = Array.isArray(project.files) ? project.files : [];
  const latestId = files.reduce(
    (best, f) => (!best || String(f.date) > String(best.date) ? f : best),
    null
  )?.id;
  const sorted = files.slice().sort(SORTS[sort].compare);
  const canSave = myPermissions.includes("save");
  // A new version becomes everyone's live score: the server wants edit as well as save.
  const canUpload = canSave && myPermissions.includes("edit");
  const canManage = myPermissions.includes("manage");

  const mayDelete = (file) =>
    files.length > 1 &&
    (canManage || (canSave && session && file.user && file.user.id === session.userId));

  const download = async (file) => {
    try {
      await apiDownload(`/files/get/${encodeURIComponent(file.id)}`, file.fileName || `${file.id}.mscz`);
    } catch (err) {
      showError(err.message);
    }
  };

  const remove = async () => {
    setDeleteBusy(true);
    try {
      await apiRequest(
        `/projects/get/${project.projectId}/files/delete/${encodeURIComponent(deleting.id)}`,
        { method: "DELETE" }
      );
      showSuccess(`Deleted "${deleting.title}".`);
      setDeleting(null);
      onReload();
    } catch (err) {
      showError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="files-heading">
      <PanelHeader
        id="files-heading"
        title={`Versions (${files.length})`}
        actions={
          <>
            <label htmlFor="file-sort" className="text-sm text-white/60">
              Sort by
            </label>
            <select
              id="file-sort"
              className="h-9 pl-2 pr-7 rounded-md text-sm bg-slate-800/70 ring-1 ring-slate-600 text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              {Object.entries(SORTS).map(([key, s]) => (
                <option key={key} value={key}>
                  {s.label}
                </option>
              ))}
            </select>
            {canUpload && (
              <Button size="sm" onClick={() => setUploading(true)}>
                <FiUploadCloud aria-hidden="true" /> Upload
              </Button>
            )}
          </>
        }
      />
      {sorted.length === 0 ? (
        <EmptyState icon={FiFileText} title="No versions yet.">
          <p>Save the score from the MuseLab plugin{canUpload ? " or upload a file here" : ""}.</p>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-slate-700/70">
          {sorted.map((file) => (
            <li key={file.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-black text-white break-words">{file.title || "Untitled version"}</h3>
                  {file.version != null && <Badge tone="slate">v{file.version}</Badge>}
                  {file.id === latestId && <Badge tone="teal">Latest</Badge>}
                </div>
                <p className="text-sm text-white/60 mt-1 break-all">{file.fileName || "Unknown file name"}</p>
                <p className="text-sm text-white/60">
                  {formatDateTime(file.date)} · by{" "}
                  <span className={file.user && file.user.id != null ? "text-white/80" : "italic"}>
                    {uploader(file)}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => download(file)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-bold text-white/80 hover:text-white hover:bg-slate-600/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-200"
                  aria-label={`Download ${file.title || file.fileName}`}
                >
                  <FiDownload aria-hidden="true" /> <span className="sm:sr-only lg:not-sr-only">Download</span>
                </button>
                {mayDelete(file) && (
                  <button
                    type="button"
                    onClick={() => setDeleting(file)}
                    className="p-2 rounded-md text-white/60 hover:text-rose-300 hover:bg-rose-500/10 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-400 duration-200"
                    aria-label={`Delete ${file.title || file.fileName}`}
                    title="Delete version"
                  >
                    <FiTrash2 aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {uploading && (
        <UploadDialog
          open={uploading}
          onClose={() => setUploading(false)}
          project={project}
          onUploaded={() => {
            setUploading(false);
            onReload();
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        busy={deleteBusy}
        title="Delete this version?"
        confirmLabel="Delete version"
      >
        <p>
          <b className="text-white">{deleting?.title}</b> ({deleting?.fileName}) will be deleted for
          every member. This cannot be undone.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}
