// Per-member project permissions (see the API's docs/project-permissions.md).

export const PERMISSIONS = [
  {
    key: "view",
    label: "View",
    description:
      "Open the project, join the live session, see members, files and chat, download versions.",
  },
  { key: "chat", label: "Chat", description: "Send chat messages in the live session." },
  {
    key: "edit",
    label: "Edit the score",
    description: "Live edits, structure changes, Resync and restoring older versions.",
  },
  {
    key: "save",
    label: "Save versions",
    description: "Save or upload new versions, and delete versions they uploaded themselves.",
  },
  {
    key: "rename",
    label: "Change title and details",
    description: "Change the project title, genre and ensemble.",
  },
  {
    key: "invite",
    label: "Invite members",
    description: "Add members by username or invite code, with permissions they have themselves.",
  },
  {
    key: "manage",
    label: "Manage members",
    description: "Remove members, change other members' permissions and delete any version.",
  },
];

export const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.key);

export const PRESETS = [
  {
    key: "viewer",
    label: "Viewer",
    summary: "Read only: open the project, follow along and chat.",
    permissions: ["view", "chat"],
  },
  {
    key: "editor",
    label: "Editor",
    summary: "Read and edit the score, save versions.",
    permissions: ["view", "chat", "edit", "save"],
  },
  {
    key: "collaborator",
    label: "Collaborator",
    summary: "An editor who can also invite people.",
    permissions: ["view", "chat", "edit", "save", "invite"],
  },
  {
    key: "manager",
    label: "Manager",
    summary: "Everything but ownership: details, members and their permissions.",
    permissions: ["view", "chat", "edit", "save", "rename", "invite", "manage"],
  },
];

export const DEFAULT_PRESET = "editor";

const LABELS = {
  owner: "Owner",
  manager: "Manager",
  collaborator: "Collaborator",
  editor: "Editor",
  viewer: "Viewer",
  custom: "Custom",
};

/** Known permission keys in display order, always including "view". */
export function normalizePermissions(list) {
  const set = new Set(Array.isArray(list) ? list : []);
  set.add("view");
  return ALL_PERMISSIONS.filter((key) => set.has(key));
}

export function presetPermissions(key) {
  const preset = PRESETS.find((p) => p.key === key);
  return preset ? preset.permissions : null;
}

/** The preset that has exactly these permissions, or "custom". */
export function presetFor(list) {
  const perms = normalizePermissions(list).join(",");
  const match = PRESETS.find((p) => p.permissions.join(",") === perms);
  return match ? match.key : "custom";
}

export function presetLabel(key) {
  return LABELS[key] || LABELS.custom;
}

export function permissionLabel(key) {
  const p = PERMISSIONS.find((perm) => perm.key === key);
  return p ? p.label : key;
}

/** Whether someone with `mine` may grant all of `wanted`. */
export function canGrantAll(mine, wanted) {
  const have = new Set(mine);
  return wanted.every((key) => have.has(key));
}

/** "a", "a and b", "a, b and c" ("a, b and c, and d" when an item contains "and" itself). */
function joinList(items) {
  if (items.length <= 1) return items.join("");
  const last = items[items.length - 1];
  const rest = items.slice(0, -1).join(", ");
  const glue = items.length > 2 && items.some((item) => item.includes(" and ")) ? ", and " : " and ";
  return rest + glue + last;
}

/**
 * A short text for everything a member may do, e.g. "View and chat only", "Can edit, save
 * and invite members" or "View and chat; can change the title and details".
 *
 * Saving needs `edit` as well (a new version replaces everyone's score), so `save` without
 * `edit` is never shown as saving: it only lets the member delete versions they uploaded.
 */
export function accessSummary(list) {
  const perms = new Set(normalizePermissions(list));
  const canEdit = perms.has("edit");
  const can = [];
  if (canEdit) can.push("edit");
  if (canEdit && perms.has("save")) can.push("save");
  if (!canEdit && perms.has("save") && !perms.has("manage")) can.push("delete versions they uploaded");
  if (perms.has("rename")) can.push("change the title and details");
  if (perms.has("invite") && perms.has("manage")) can.push("invite and manage members");
  else if (perms.has("invite")) can.push("invite members");
  else if (perms.has("manage")) can.push("manage members");
  const base = perms.has("chat") ? "View and chat" : "View";
  if (can.length === 0) return `${base} only`;
  if (!canEdit) {
    // No score changes, but other rights (e.g. a member who may only change the title).
    return `${perms.has("chat") ? base : "View only"}; can ${joinList(can)}`;
  }
  return `Can ${joinList(can)}`;
}

const LEGACY_MEMBER = ["view", "chat", "edit", "save", "invite"];

/**
 * Members with their permissions. Also works with servers that predate per-member
 * permissions: then the owner has everything and the other members what an EDITOR could do
 * before (Collaborator).
 */
export function membersOf(project) {
  const ownerId = project?.createdBy?.id;
  return (Array.isArray(project?.users) ? project.users : []).map((user) => {
    const isOwner =
      user.role === "OWNER" || user.preset === "owner" || (ownerId != null && user.id === ownerId);
    const permissions = isOwner
      ? ALL_PERMISSIONS
      : normalizePermissions(Array.isArray(user.permissions) ? user.permissions : LEGACY_MEMBER);
    const preset = isOwner ? "owner" : user.preset || presetFor(permissions);
    return { ...user, isOwner, permissions, preset };
  });
}

/** The current user's permissions on a project (admins and moderators may do everything). */
export function myPermissionsOf(project, session) {
  if (session && (session.isAdmin || session.isModerator)) return ALL_PERMISSIONS;
  if (Array.isArray(project?.myPermissions)) return normalizePermissions(project.myPermissions);
  const me = membersOf(project).find((m) => session && m.id === session.userId);
  return me ? me.permissions : ["view"];
}

/** Whether the server sends per-member permissions (and accepts changes to them). */
export function supportsPermissions(project) {
  return Array.isArray(project?.myPermissions);
}
