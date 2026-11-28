import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiArrowLeft, FiEdit2, FiLogOut, FiTrash2, FiUserCheck } from "react-icons/fi";
import Layout from "../../components/layout";
import Button from "../../components/button";
import Modal, { ConfirmDialog } from "../../components/modal";
import { SelectField, TextField } from "../../components/forms";
import { Badge, ErrorState, Notice, Panel, PanelHeader } from "../../components/ui";
import { PageSpinner } from "../../components/spinner";
import { PresetBadge } from "../../components/permissions";
import ProjectMembers from "../../components/project-members";
import ProjectFiles from "../../components/project-files";
import ProjectPresence from "../../components/project-presence";
import useRequireLogin from "../../hooks/useRequireLogin";
import useApi from "../../hooks/useApi";
import { apiRequest } from "../../utils/api";
import { setFlash } from "../../utils/flash";
import { formatDate, plural } from "../../utils/format";
import {
  accessSummary,
  membersOf,
  myPermissionsOf,
  supportsPermissions,
} from "../../utils/permissions";
import { PROJECT_NAME_MAX, showError, showSuccess, validateProjectName } from "../../utils/verify";

function EditDetailsDialog({ open, onClose, project, onSaved }) {
  const [name, setName] = useState(project.name || "");
  const [genre, setGenre] = useState(project.genre || "");
  const [ensemble, setEnsemble] = useState(project.ensemble || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    const changes = {};
    if (name.trim() !== project.name) {
      const invalid = validateProjectName(name);
      if (invalid) {
        setError(invalid);
        return;
      }
      changes.name = name.trim();
    }
    if (genre.trim() !== (project.genre || "")) changes.genre = genre.trim() || "Any";
    if (ensemble.trim() !== (project.ensemble || "")) changes.ensemble = ensemble.trim() || "Any";
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/projects/update/${project.projectId}`, { method: "POST", body: changes });
      showSuccess("Updated the project details.");
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title="Edit project details">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Title"
          data-autofocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={PROJECT_NAME_MAX}
          hint={`Up to ${PROJECT_NAME_MAX} characters.`}
          required
        />
        <TextField label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)} maxLength={64} />
        <TextField
          label="Ensemble"
          value={ensemble}
          onChange={(e) => setEnsemble(e.target.value)}
          maxLength={64}
        />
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
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Owner-only actions (transfer, delete), or leaving the project for everyone else. */
function OwnershipPanel({ project, members, session, isOwner, staff, onReload }) {
  const router = useRouter();
  const candidates = members.filter((m) => !m.isOwner);
  const [newOwner, setNewOwner] = useState("");
  const [dialog, setDialog] = useState(null); // "transfer" | "delete" | "leave"
  const [busy, setBusy] = useState(false);
  const owner = members.find((m) => m.isOwner);
  const selected = candidates.find((m) => String(m.id) === newOwner) || null;
  const isMember = members.some((m) => session && m.id === session.userId);

  const run = async (action) => {
    setBusy(true);
    try {
      if (action === "transfer") {
        const data = await apiRequest(`/projects/${project.projectId}/transfer-ownership`, {
          method: "POST",
          body: { username: selected.username },
        });
        showSuccess(data?.message || `Ownership transferred to ${selected.username}.`);
        setDialog(null);
        setNewOwner("");
        onReload();
      } else if (action === "delete") {
        const data = await apiRequest(`/projects/delete/${project.projectId}`, { method: "DELETE" });
        setFlash("success", data?.message || "Project deleted.");
        // Replace: Back must not return to a project that is gone (or no longer ours).
        router.replace("/projects");
      } else if (action === "leave") {
        const data = await apiRequest(`/projects/${project.projectId}/leave`, { method: "POST" });
        setFlash("success", data?.message || "You have left the project.");
        router.replace("/projects");
      }
    } catch (err) {
      showError(err.message);
      setBusy(false);
    }
  };

  return (
    <Panel
      id="ownership"
      aria-labelledby="ownership-heading"
      tabIndex={-1}
      className="scroll-mt-6 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
    >
      <PanelHeader
        id="ownership-heading"
        title={isOwner || staff ? "Ownership" : "Leave project"}
        description={
          isOwner || staff
            ? "Only the owner can transfer the project or delete it."
            : `${owner ? owner.username : "The owner"} owns this project.`
        }
      />
      {isOwner || staff ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h3 className="font-black text-white">Transfer ownership</h3>
            {candidates.length === 0 ? (
              <p className="text-sm text-white/60">
                Add another member first; ownership can only go to a member.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <SelectField
                  label="New owner"
                  className="sm:w-64"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  options={[
                    { value: "", label: "Choose a member…" },
                    ...candidates.map((m) => ({ value: String(m.id), label: m.username })),
                  ]}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-11"
                  disabled={!selected}
                  onClick={() => setDialog("transfer")}
                >
                  <FiUserCheck aria-hidden="true" /> Transfer
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3 pt-5 border-t border-slate-700/70">
            <h3 className="font-black text-white">Delete project</h3>
            <p className="text-sm text-white/60">
              Deletes the project and all {plural((project.files || []).length, "version")} for every
              member. This cannot be undone.
            </p>
            <Button variant="danger-outline" size="sm" className="self-start" onClick={() => setDialog("delete")}>
              <FiTrash2 aria-hidden="true" /> Delete project
            </Button>
          </div>
          {staff && !isOwner && (
            <p className="text-xs text-amber-200/80">
              You see these actions because you are {session && session.isAdmin ? "an administrator" : "a moderator"}.
            </p>
          )}
          {staff && !isOwner && isMember && (
            <div className="flex flex-col gap-3 pt-5 border-t border-slate-700/70">
              <h3 className="font-black text-white">Leave project</h3>
              <p className="text-sm text-white/60">
                You lose access to the project. The versions you saved stay in it.
              </p>
              <Button variant="danger-outline" size="sm" className="self-start" onClick={() => setDialog("leave")}>
                <FiLogOut aria-hidden="true" /> Leave project
              </Button>
            </div>
          )}
        </div>
      ) : (
        isMember && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-white/60">
              You lose access to the project. The versions you saved stay in it.
            </p>
            <Button variant="danger-outline" size="sm" className="self-start" onClick={() => setDialog("leave")}>
              <FiLogOut aria-hidden="true" /> Leave project
            </Button>
          </div>
        )
      )}

      <ConfirmDialog
        open={dialog === "transfer"}
        onClose={() => setDialog(null)}
        onConfirm={() => run("transfer")}
        busy={busy}
        danger={false}
        title="Transfer ownership?"
        confirmLabel={`Make ${selected ? selected.username : "them"} the owner`}
      >
        <p>
          <b className="text-teal-300">{selected?.username}</b> becomes the owner of{" "}
          <b>{project.name}</b> and gets every permission, including transferring and deleting the
          project.{" "}
          {isOwner ? (
            "You stay a member as Manager; the new owner decides your permissions from then on."
          ) : (
            <>
              <b>{owner ? owner.username : "The current owner"}</b> stays a member as Manager; the new
              owner decides their permissions from then on.
              {selected && session && selected.id === session.userId ? "" : " Your own access does not change."}
            </>
          )}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        onConfirm={() => run("delete")}
        busy={busy}
        title="Delete this project?"
        confirmLabel="Delete project"
      >
        <p>
          <b>{project.name}</b> and all of its versions will be deleted for all{" "}
          {plural(members.length, "member")}. This cannot be undone.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "leave"}
        onClose={() => setDialog(null)}
        onConfirm={() => run("leave")}
        busy={busy}
        title="Leave this project?"
        confirmLabel="Leave project"
      >
        <p>
          You will no longer see <b>{project.name}</b>. Someone with the invite permission can add
          you again.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}

export default function ProjectPage() {
  const router = useRouter();
  const session = useRequireLogin();
  const id = typeof router.query.id === "string" && /^\d+$/.test(router.query.id) ? router.query.id : null;
  const { data: project, error, loading, reload, setData } = useApi(
    session && id ? `/projects/get/${id}` : null
  );
  const [editing, setEditing] = useState(false);
  const loaded = Boolean(project && project.projectId);

  // Links like /projects/12#ownership (from the account deletion page) scroll there once
  // the project has loaded, and move the keyboard focus there too, so keyboard and screen
  // reader users do not start again from the top of the page.
  useEffect(() => {
    if (!loaded || typeof window === "undefined") return;
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const target = document.getElementById(hash);
    if (!target) return;
    if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.scrollIntoView({ block: "start" });
    target.focus({ preventScroll: true });
  }, [loaded]);

  if (router.isReady && !id) {
    return (
      <Layout title="Project not found">
        <ErrorState error={new Error("This is not a valid project link.")} title="Project not found" />
      </Layout>
    );
  }

  if (error && !loaded) {
    const forbidden = error.status === 403 || error.status === 404;
    return (
      <Layout title="Project">
        <div className="max-w-xl mx-auto mt-10 flex flex-col gap-4">
          <ErrorState
            title={forbidden ? "You don't have access to this project." : "Could not load the project."}
            error={
              forbidden
                ? new Error("It does not exist, or you are not a member. Ask its owner to add you.")
                : error
            }
            onRetry={forbidden ? undefined : reload}
          />
          <Button href="/projects" variant="ghost" className="self-start">
            <FiArrowLeft aria-hidden="true" /> Back to projects
          </Button>
        </div>
      </Layout>
    );
  }

  if (!loaded) {
    return (
      <Layout title="Project">
        <PageSpinner label={loading ? "Loading project…" : "Loading…"} />
      </Layout>
    );
  }

  const members = membersOf(project);
  const myPermissions = myPermissionsOf(project, session);
  const permissionsSupported = supportsPermissions(project);
  const me = members.find((m) => session && m.id === session.userId);
  const isOwner = Boolean(me && me.isOwner);
  const staff = Boolean(session && (session.isAdmin || session.isModerator));
  const owner = members.find((m) => m.isOwner);

  const onMemberChanged = (userId, changes) => {
    setData((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              permissions: changes.permissions,
              preset: changes.preset,
              role: changes.role || (changes.permissions.includes("edit") ? "EDITOR" : "VIEWER"),
            }
          : u
      ),
    }));
  };

  return (
    <Layout title={project.name || "Project"} width="max-w-7xl">
      <Link
        href="/projects"
        className="inline-flex items-center gap-2 text-sm font-bold text-white/60 hover:text-teal-300 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 mb-4"
      >
        <FiArrowLeft aria-hidden="true" /> All projects
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between mb-6">
        <div className="min-w-0">
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-white break-words">
            {project.name || "Untitled project"}
          </h1>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div className="flex gap-1.5">
              <dt className="text-white/50">MuseScore</dt>
              <dd className="font-bold text-teal-200">{project.version || "?"}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-white/50">Genre</dt>
              <dd className="font-bold text-white/90">{project.genre || "Any"}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-white/50">Ensemble</dt>
              <dd className="font-bold text-white/90">{project.ensemble || "Any"}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-white/50">Created</dt>
              <dd className="font-bold text-white/90">{formatDate(project.date)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-white/50">Owner</dt>
              <dd className="font-bold text-white/90">{owner ? owner.username : "—"}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {myPermissions.includes("rename") && (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <FiEdit2 aria-hidden="true" /> Edit details
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 mb-6 text-sm text-white/70">
        <span>Your access:</span>
        {me ? (
          <PresetBadge preset={me.preset} />
        ) : (
          <Badge tone="amber">{session && !session.isAdmin && session.isModerator ? "Moderator" : "Administrator"}</Badge>
        )}
        <span className="text-white/50">{me && !me.isOwner ? accessSummary(me.permissions) : ""}</span>
      </div>

      {me && !myPermissions.includes("edit") && (
        <Notice tone="info" className="mb-6">
          <p>
            You can view this project but not edit it: in the plugin your changes are not shared
            with the others. Ask someone who manages the members for more access.
          </p>
        </Notice>
      )}
      {loading && <p className="sr-only" role="status">Refreshing…</p>}

      <div className="grid gap-6 lg:grid-cols-5 items-start">
        <div className="lg:col-span-3 flex flex-col gap-6">
          <ProjectFiles project={project} session={session} myPermissions={myPermissions} onReload={reload} />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-6">
          <ProjectPresence key={project.projectId} projectId={project.projectId} session={session} />
          <ProjectMembers
            project={project}
            members={members}
            session={session}
            myPermissions={myPermissions}
            permissionsSupported={permissionsSupported}
            onReload={reload}
            onMemberChanged={onMemberChanged}
          />
          <OwnershipPanel
            project={project}
            members={members}
            session={session}
            isOwner={isOwner}
            staff={staff}
            onReload={reload}
          />
        </div>
      </div>

      {editing && (
        <EditDetailsDialog
          open={editing}
          onClose={() => setEditing(false)}
          project={project}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      )}
    </Layout>
  );
}
