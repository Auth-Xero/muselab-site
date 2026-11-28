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

/** A short text for what a member may do, e.g. "View only" or "Can edit and save". */
export function accessSummary(list) {
  const perms = new Set(normalizePermissions(list));
  if (!perms.has("edit") && !perms.has("save")) {
    return perms.has("chat") ? "View and chat only" : "View only";
  }
  const parts = [];
  if (perms.has("edit")) parts.push("edit");
  if (perms.has("save")) parts.push("save");
  if (perms.has("rename")) parts.push("rename");
  if (perms.has("invite")) parts.push("invite");
  if (perms.has("manage")) parts.push("manage members");
  return "Can " + parts.join(", ").replace(/, ([^,]*)$/, " and $1");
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
