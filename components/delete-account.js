import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiAlertTriangle, FiArrowRight, FiRefreshCw, FiTrash2 } from "react-icons/fi";
import Button from "./button";
import Modal from "./modal";
import { TextField } from "./forms";
import { Notice, Panel, PanelHeader } from "./ui";
import Spinner from "./spinner";
import useApi from "../hooks/useApi";
import { apiRequest } from "../utils/api";
import { clearSession } from "../utils/session";
import { setFlash } from "../utils/flash";
import { plural } from "../utils/format";

const LINK = "text-teal-300 hover:text-teal-200 underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400";

/**
 * Projects with a link to each one's ownership panel. Blockers (`showMembers`) get a single
 * "Transfer or delete <name>" link per row, so link lists do not name each project twice.
 */
function ProjectLinks({ projects, showMembers }) {
  return (
    <ul className="flex flex-col gap-2">
      {projects.map((p) => {
        const name = p.name || `Project ${p.projectId}`;
        const href = `/projects/${p.projectId}#ownership`;
        return (
          <li
            key={p.projectId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg ring-1 ring-slate-600 bg-slate-900/40 px-4 py-3"
          >
            <span className="min-w-0">
              {showMembers ? (
                <span className="font-black text-white break-words">{name}</span>
              ) : (
                <Link href={href} className={`${LINK} font-black`}>
                  {name}
                </Link>
              )}
              {showMembers && p.memberCount != null && (
                <span className="text-white/60 text-sm"> · {plural(p.memberCount, "member")}</span>
              )}
            </span>
            {showMembers && (
              <Link
                href={href}
                className="inline-flex items-center gap-1 text-sm font-bold text-teal-300 hover:text-teal-200 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                Transfer or delete<span className="sr-only"> {name}</span>
                <FiArrowRight aria-hidden="true" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ConfirmDeleteDialog({ open, onClose, willDelete, onBlocked }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError("Enter your current password to confirm.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest("/account/delete", { method: "POST", body: { password } });
      setFlash("success", data?.message || "Your account has been deleted.");
      // Leave the page first: clearing the session here would make the login guard of the
      // account page redirect to /login instead.
      await router.replace("/");
      clearSession();
    } catch (err) {
      setBusy(false);
      if (err.code === "owns_shared_projects" || err.code === "last_admin") {
        onBlocked(err);
        return;
      }
      setError(err.code === "wrong_password" ? "That password is not correct." : err.message);
    }
  };

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title="Delete your account?">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Notice tone="warning">
          <p>This permanently deletes your MuseLab account. It cannot be undone.</p>
        </Notice>
        {willDelete.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-white/80">
              {willDelete.length === 1 ? "This project is" : `These ${willDelete.length} projects are`}{" "}
              only yours and will be deleted with all {willDelete.length === 1 ? "its" : "their"} versions:
            </p>
            <ul className="list-disc pl-6 text-sm text-white/90">
              {willDelete.map((p) => (
                <li key={p.projectId}>{p.name || `Project ${p.projectId}`}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-white/80">You don&apos;t own any projects that would be deleted.</p>
        )}
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          data-autofocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
          required
        />
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={busy}>
            <FiTrash2 aria-hidden="true" /> Delete my account
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * "Delete account" (GET /account/deletion, POST /account/delete). Blocked while the user owns
 * projects that have other members (listed, with links to transfer or delete them) or is the
 * only admin; projects the user owns alone are deleted with the account.
 */
// How API servers without the deletion endpoint answer: 404/405/501, or 401 from the older
// production server, which refuses every unknown path as unauthenticated.
const NOT_AVAILABLE = new Set([401, 404, 405, 501]);

export default function DeleteAccountSection() {
  // This section is only shown once /account/me has loaded, so the session is known to be
  // valid: a 401 here means "no such endpoint", not "logged out" (keepSessionOn401).
  const { data, error, loading, reload, setData } = useApi("/account/deletion", { keepSessionOn401: true });
  const [confirming, setConfirming] = useState(false);
  const unavailable = Boolean(error && !data && NOT_AVAILABLE.has(error.status));

  const onBlocked = (err) => {
    setConfirming(false);
    setData((prev) => ({
      ...(prev || {}),
      canDelete: false,
      reason: err.code,
      reasons: Array.isArray(err.data?.reasons) ? err.data.reasons : [err.code],
      blockers: Array.isArray(err.data?.blockers) ? err.data.blockers : prev?.blockers || [],
      blockedMessage: err.message,
    }));
  };

  const blockers = Array.isArray(data?.blockers) ? data.blockers : [];
  const willDelete = Array.isArray(data?.willDelete) ? data.willDelete : [];
  // Every reason the server gives (reasons); older servers sent only the first one (reason).
  const reasons = Array.isArray(data?.reasons) ? data.reasons : data?.reason ? [data.reason] : [];
  const lastAdmin = reasons.includes("last_admin");
  const ownsShared = blockers.length > 0 || reasons.includes("owns_shared_projects");

  return (
    <Panel aria-labelledby="delete-account-heading" className="ring-rose-500/40">
      <PanelHeader
        id="delete-account-heading"
        title="Delete account"
        description="Permanently delete your account and the projects only you are a member of."
        actions={
          data && (
            <Button size="sm" variant="ghost" onClick={reload} loading={loading} aria-label="Check again">
              <FiRefreshCw aria-hidden="true" /> Check again
            </Button>
          )
        }
      />
      {unavailable ? (
        // Not an error the user can do anything about (the API does not offer it yet).
        <Notice tone="info" title="Deleting your account here is not available yet.">
          <p>
            To delete your account now, email{" "}
            <a href="mailto:admin@muselab.app" className={LINK}>
              admin@muselab.app
            </a>{" "}
            from the address of your account.
          </p>
        </Notice>
      ) : error && !data ? (
        <Notice tone="error" role="alert" title="Could not check whether your account can be deleted.">
          <p>{error.message}</p>
          <div>
            <Button size="sm" variant="ghost" onClick={reload} className="mt-1">
              Try again
            </Button>
          </div>
        </Notice>
      ) : !data ? (
        <Spinner label="Checking your projects…" showLabel />
      ) : (
        <div className="flex flex-col gap-5">
          {/* "Check again" failed: the list below is from the previous check. */}
          {error && (
            <Notice tone="error" role="alert" title="Could not check again.">
              <p>{error.message} What is shown below is from the previous check.</p>
            </Notice>
          )}
          {data.blockedMessage && (
            <Notice tone="error" role="alert">
              <p>{data.blockedMessage}</p>
            </Notice>
          )}
          {/* Each reason on its own, so an admin who also owns shared projects learns both. */}
          {lastAdmin && !data.blockedMessage && (
            <Notice tone="warning" title="Your account cannot be deleted.">
              <p>
                You are the only administrator. Make another account an administrator before
                deleting this one.
              </p>
            </Notice>
          )}
          {ownsShared && (
            <div className="flex flex-col gap-3">
              <Notice
                tone="warning"
                title={lastAdmin ? "You also own shared projects." : "Your account cannot be deleted yet."}
              >
                <p>
                  {blockers.length === 0
                    ? "You own projects that other people are members of."
                    : `You own ${blockers.length === 1 ? "a project" : `${blockers.length} projects`} that other people are members of.`}{" "}
                  Transfer ownership to another member or delete{" "}
                  {blockers.length === 1 ? "it" : "them"} first, then check again.
                </p>
              </Notice>
              <ProjectLinks projects={blockers} showMembers />
            </div>
          )}
          {!data.canDelete && !lastAdmin && !ownsShared && !data.blockedMessage && (
            <Notice tone="warning" title="Your account cannot be deleted right now.">
              <p>Please contact us at admin@muselab.app.</p>
            </Notice>
          )}

          <div className="flex flex-col gap-2 text-sm text-white/70">
            <p className="font-bold text-white/90">Deleting your account:</p>
            <ul className="list-disc pl-6 flex flex-col gap-1">
              <li>
                {willDelete.length > 0
                  ? `deletes ${plural(willDelete.length, "project")} only you are a member of, with all versions (listed below);`
                  : "deletes the projects only you are a member of (you have none);"}
              </li>
              <li>
                removes you from every other project; versions you saved there stay and show
                &quot;deleted user&quot;;
              </li>
              <li>ends your live sessions, logs you out everywhere and deletes your feedback logs;</li>
              <li>frees your username and email, and sends a confirmation to your email.</li>
            </ul>
          </div>

          {willDelete.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold text-white/90">Deleted with your account:</p>
              <ProjectLinks projects={willDelete} />
            </div>
          )}

          <Button
            variant="danger-outline"
            className="self-start"
            disabled={!data.canDelete}
            onClick={() => setConfirming(true)}
          >
            <FiAlertTriangle aria-hidden="true" /> Delete account…
          </Button>
        </div>
      )}
      {confirming && (
        <ConfirmDeleteDialog
          open={confirming}
          onClose={() => setConfirming(false)}
          willDelete={willDelete}
          onBlocked={onBlocked}
        />
      )}
    </Panel>
  );
}
