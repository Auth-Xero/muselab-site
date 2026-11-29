import React, { useEffect, useId, useRef, useState } from "react";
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
  const summaryId = useId();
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
            describedBy={summaryId}
            onChange={(key) => setPermissions(presetPermissions(key))}
          />
          <p id={summaryId} className="text-xs text-white/60 -mt-2">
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

const same = (a, b) => a.join(",") === b.join(",");

/**
 * One member. Choosing a preset or ticking permissions only changes a draft; "Save changes"
 * sends it. Nothing is disabled while saving, so keyboard focus stays where it is, and edits
 * made while a save runs stay in the draft for the next save.
 */
function MemberRow({ member, isMe, editable, canRemove, outranks, grantable, projectId, onChanged, onRemove }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const selectRef = useRef(null);
  const actionsRef = useRef(null);
  const refocus = useRef(false);
  const statusId = useId();

  const current = normalizePermissions(member.permissions);
  const shown = draft || current;
  const dirty = draft !== null && !same(draft, current);
  const savedPreset = member.isOwner ? "owner" : presetFor(current);
  const draftPreset = presetFor(shown);

  // When the Save/Cancel buttons disappear while focused, put focus back on the select.
  useEffect(() => {
    if (refocus.current && !dirty && !saving) {
      refocus.current = false;
      selectRef.current?.focus();
    }
  });

  const choose = (permissions) => {
    const next = normalizePermissions(permissions);
    setDraft(same(next, current) ? null : next);
    setSaved(false);
  };

  const focusInActions = () =>
    typeof document !== "undefined" && Boolean(actionsRef.current?.contains(document.activeElement));

  const cancel = () => {
    if (saving) return;
    refocus.current = focusInActions();
    setDraft(null);
  };

  const save = async () => {
    if (!dirty || saving) return;
    const sent = draft;
    setSaving(true);
    setSaved(false);
    try {
      const updated = await apiRequest(`/projects/${projectId}/members/${member.id}/permissions`, {
        method: "PUT",
        body: { permissions: sent },
      });
      const result = normalizePermissions(
        updated && Array.isArray(updated.permissions) ? updated.permissions : sent
      );
      onChanged(member.id, {
        permissions: result,
        preset: (updated && updated.preset) || presetFor(result),
        role: updated && updated.role,
      });
      refocus.current = focusInActions();
      // Keep whatever was changed while the request ran; drop the draft if it is now saved.
      setDraft((d) => (d && !same(d, sent) && !same(d, result) ? d : null));
      setSaved(true);
      showSuccess(`Saved: ${member.username} is now ${presetLabel(presetFor(result))}.`);
    } catch (err) {
      showError(`Could not change ${member.username}'s permissions: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3" aria-busy={saving || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <span className="font-black text-white break-all">{member.username}</span>
          {isMe && <span className="text-xs text-white/50">(you)</span>}
          <PresetBadge preset={savedPreset} />
        </div>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-xs text-white/60 min-w-12 text-right">
            {saving ? <Spinner size="sm" label="Saving…" showLabel /> : saved ? "Saved" : ""}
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
      <p id={statusId} className="text-xs text-white/60 -mt-2">
        {member.isOwner
          ? "Owner: every permission, plus transfer and delete."
          : dirty
            ? `Not saved yet: ${presetLabel(draftPreset)}, ${accessSummary(shown).toLowerCase()}.`
            : accessSummary(current)}
      </p>
      {outranks && (
        <p className="text-xs text-amber-200/90 -mt-2">
          Has permissions you don&apos;t have, so you can&apos;t change or remove them.
        </p>
      )}
      {editable ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-48">
              <PresetSelect
                label={`Access for ${member.username}`}
                hideLabel
                value={draftPreset}
                grantable={grantable}
                selectRef={selectRef}
                describedBy={statusId}
                onChange={(key) => choose(presetPermissions(key))}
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
                legend={`Permissions of ${member.username}`}
                value={shown}
                grantable={grantable}
                onChange={choose}
              />
            </div>
          )}
          {(dirty || saving) && (
            <div ref={actionsRef} className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                size="sm"
                aria-disabled={saving || !dirty || undefined}
                aria-describedby={statusId}
              >
                {saving && <Spinner size="sm" label="Saving…" />}
                Save changes
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={cancel} aria-disabled={saving || undefined}>
                Cancel
              </Button>
            </div>
          )}
        </form>
      ) : (
        !member.isOwner && savedPreset === "custom" && <PermissionList permissions={current} />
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
            ? "Pick a preset or individual permissions for a member, then save the change."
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
          // The server refuses to change or remove a member who has permissions the caller lacks.
          const outranks =
            canManage && !member.isOwner && !isMe && !canGrantAll(myPermissions, member.permissions || []);
          const manageable = canManage && !member.isOwner && !isMe && !outranks;
          return (
            <MemberRow
              key={member.id}
              member={member}
              isMe={isMe}
              editable={manageable && permissionsSupported}
              canRemove={manageable}
              outranks={outranks}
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
