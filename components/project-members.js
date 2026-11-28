import React, { useState } from "react";
import { FiChevronDown, FiUserMinus, FiUserPlus } from "react-icons/fi";
import Button from "./button";
import { ConfirmDialog } from "./modal";
import { TextField } from "./forms";
import { Notice, Panel, PanelHeader } from "./ui";
import { PermissionEditor, PermissionList, PresetBadge, PresetSelect } from "./permissions";
import Spinner from "./spinner";
import { apiRequest } from "../utils/api";
import {
  DEFAULT_PRESET,
  PRESETS,
  accessSummary,
  canGrantAll,
  normalizePermissions,
  presetFor,
  presetLabel,
  presetPermissions,
} from "../utils/permissions";
import { showError, showInfo, showSuccess } from "../utils/verify";

/** The preset a new member gets by default: Editor, or the largest preset one may grant. */
function defaultPermissions(grantable) {
  const editor = presetPermissions(DEFAULT_PRESET);
  if (canGrantAll(grantable, editor)) return editor;
  const allowed = PRESETS.filter((p) => canGrantAll(grantable, p.permissions));
  return allowed.length ? allowed[allowed.length - 1].permissions : ["view"];
}

function AddMemberForm({ projectId, grantable, permissionsSupported, onAdded }) {
  const [username, setUsername] = useState("");
  const [permissions, setPermissions] = useState(() => defaultPermissions(grantable));
  const [customize, setCustomize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const preset = presetFor(permissions);

  const onSubmit = async (e) => {
    e.preventDefault();
    const name = username.trim();
    if (!name) {
      setError("Enter the username of the person you want to add.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = permissionsSupported ? { username: name, permissions } : { username: name };
      const added = await apiRequest(`/projects/${projectId}/add/user`, { method: "POST", body });
      if (added && added.username) {
        showSuccess(
          permissionsSupported
            ? `Added ${added.username} as ${presetLabel(preset)}.`
            : `Added ${added.username}.`
        );
      } else {
        showInfo(`${name} is already a member of this project.`);
      }
      setUsername("");
      onAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4 rounded-lg ring-1 ring-slate-600 bg-slate-900/40 p-4 mb-5"
      noValidate
    >
      <TextField
        label="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
      />
      {permissionsSupported && (
        <>
          <PresetSelect
            label="Access"
            value={preset}
            grantable={grantable}
            onChange={(key) => setPermissions(presetPermissions(key))}
          />
          <p className="text-xs text-white/60 -mt-2">
            {preset === "custom"
              ? accessSummary(permissions)
              : PRESETS.find((p) => p.key === preset)?.summary}
          </p>
          <button
            type="button"
            className="self-start inline-flex items-center gap-1 text-sm font-bold text-teal-300 hover:text-teal-200 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
            aria-expanded={customize}
            onClick={() => setCustomize((v) => !v)}
          >
            <FiChevronDown aria-hidden="true" className={customize ? "rotate-180" : ""} />
            Choose individual permissions
          </button>
          {customize && (
            <PermissionEditor
              legend="Permissions for the new member"
              value={permissions}
              grantable={grantable}
              onChange={setPermissions}
            />
          )}
        </>
      )}
      {error && (
        <Notice tone="error" role="alert">
          <p>{error}</p>
        </Notice>
      )}
      <Button type="submit" loading={busy} size="sm" className="self-start">
        <FiUserPlus aria-hidden="true" /> Add member
      </Button>
    </form>
  );
}

function MemberRow({ member, isMe, editable, canRemove, grantable, projectId, onChanged, onRemove }) {
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(null);
  const [saved, setSaved] = useState(false);
  const shown = pending || member.permissions;
  const preset = member.isOwner ? "owner" : presetFor(shown);

  const save = async (permissions) => {
    const next = normalizePermissions(permissions);
    setPending(next);
    setSaved(false);
    try {
      const updated = await apiRequest(`/projects/${projectId}/members/${member.id}/permissions`, {
        method: "PUT",
        body: { permissions: next },
      });
      const result = updated && Array.isArray(updated.permissions) ? updated.permissions : next;
      onChanged(member.id, {
        permissions: normalizePermissions(result),
        preset: (updated && updated.preset) || presetFor(result),
        role: updated && updated.role,
      });
      setSaved(true);
      showSuccess(`Saved: ${member.username} is now ${presetLabel(presetFor(result))}.`);
    } catch (err) {
      showError(`Could not change ${member.username}'s permissions: ${err.message}`);
    } finally {
      setPending(null);
    }
  };

  const busy = pending !== null;

  return (
    <li className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <span className="font-black text-white break-all">{member.username}</span>
          {isMe && <span className="text-xs text-white/50">(you)</span>}
          <PresetBadge preset={preset} />
        </div>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-xs text-white/60 min-w-12 text-right">
            {busy ? <Spinner size="sm" label="Saving…" showLabel /> : saved ? "Saved" : ""}
          </span>
          {canRemove && (
            <button
              type="button"
              onClick={() => onRemove(member)}
              className="p-2 rounded-md text-white/60 hover:text-rose-300 hover:bg-rose-500/10 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-400 duration-200"
              aria-label={`Remove ${member.username} from the project`}
              title="Remove from project"
            >
              <FiUserMinus aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <p className="text-xs text-white/60 -mt-2">
        {member.isOwner ? "Owner: every permission, plus transfer and delete." : accessSummary(shown)}
      </p>
      {editable ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <PresetSelect
                label={`Access for ${member.username}`}
                hideLabel
                value={preset}
                grantable={grantable}
                disabled={busy}
                onChange={(key) => save(presetPermissions(key))}
              />
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1 h-10 text-sm font-bold text-teal-300 hover:text-teal-200 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              <FiChevronDown aria-hidden="true" className={expanded ? "rotate-180" : ""} />
              Individual permissions
            </button>
          </div>
          {expanded && (
            <div className="rounded-lg ring-1 ring-slate-600 bg-slate-900/40 p-4">
              <PermissionEditor
                legend={`Permissions of ${member.username} (saved immediately)`}
                value={shown}
                grantable={grantable}
                disabled={busy}
                onChange={save}
              />
            </div>
          )}
        </div>
      ) : (
        !member.isOwner && preset === "custom" && <PermissionList permissions={shown} />
      )}
    </li>
  );
}

/**
 * The member list: each member's preset and permissions; adding members (needs `invite`);
 * changing permissions and removing members (needs `manage`; never the owner or oneself).
 */
export default function ProjectMembers({ project, members, session, myPermissions, permissionsSupported, onReload, onMemberChanged }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const canInvite = myPermissions.includes("invite");
  const canManage = myPermissions.includes("manage");
  const sorted = members
    .slice()
    .sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.username.localeCompare(b.username));

  const remove = async () => {
    setRemoveBusy(true);
    try {
      await apiRequest(`/projects/${project.projectId}/remove/user`, {
        method: "POST",
        body: { username: removing.username },
      });
      showSuccess(`Removed ${removing.username} from the project.`);
      setRemoving(null);
      onReload();
    } catch (err) {
      showError(err.message);
    } finally {
      setRemoveBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="members-heading">
      <PanelHeader
        id="members-heading"
        title={`Members (${members.length})`}
        description={
          canManage && permissionsSupported
            ? "Change what each member may do. Changes are saved right away."
            : undefined
        }
        actions={
          canInvite && (
            <Button
              size="sm"
              variant={adding ? "ghost" : "secondary"}
              onClick={() => setAdding((v) => !v)}
              aria-expanded={adding}
            >
              <FiUserPlus aria-hidden="true" /> {adding ? "Close" : "Add member"}
            </Button>
          )
        }
      />
      {adding && (
        <AddMemberForm
          projectId={project.projectId}
          grantable={myPermissions}
          permissionsSupported={permissionsSupported}
          onAdded={onReload}
        />
      )}
      <ul className="divide-y divide-slate-700/70">
        {sorted.map((member) => {
          const isMe = Boolean(session && member.id === session.userId);
          return (
            <MemberRow
              key={member.id}
              member={member}
              isMe={isMe}
              editable={canManage && permissionsSupported && !member.isOwner && !isMe}
              canRemove={canManage && !member.isOwner && !isMe}
              grantable={myPermissions}
              projectId={project.projectId}
              onChanged={onMemberChanged}
              onRemove={setRemoving}
            />
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        busy={removeBusy}
        title="Remove member?"
        confirmLabel="Remove"
      >
        <p>
          Remove <b className="text-teal-300">{removing?.username}</b> from{" "}
          <b>{project.name}</b>? They lose access right away, also in an open live session. The
          versions they saved stay in the project.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}
