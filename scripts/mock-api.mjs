#!/usr/bin/env node
// Mock of the MuseLab API for local development of the website. Plain Node, no dependencies.
//
//   node scripts/mock-api.mjs            (or: npm run mock-api)
//   npm run dev:mock                     (mock + next dev pointed at it)
//
// Everything lives in memory and is reset on restart. All data is made up. Every mock
// account uses the password below; see README.md for the accounts and what they show.
//
// Environment: MOCK_API_PORT (default 4010), MOCK_LATENCY_MS (default 120),
// MOCK_TOKEN_TTL_SECONDS (default 86400), MOCK_SITE_URL (for links printed to the console,
// default http://localhost:3000), MOCK_ACCOUNT_DELETION ("404" or "401": act like an API
// server without the account deletion endpoints; 401 is what the older production server
// answers for unknown paths), MOCK_PRESENCE ("404" or "401": the same for the project page's
// "In the session now" list).
import http from "node:http";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

export const MOCK_PASSWORD = "muselab-demo1";

const LATENCY = Number(process.env.MOCK_LATENCY_MS ?? 120);
const TOKEN_TTL = Number(process.env.MOCK_TOKEN_TTL_SECONDS ?? 86400);
const SITE_URL = process.env.MOCK_SITE_URL || "http://localhost:3000";
const RETENTION_DAYS = 30;
const ACCOUNT_DELETION = process.env.MOCK_ACCOUNT_DELETION || "on";
const PRESENCE_ENDPOINT = process.env.MOCK_PRESENCE || "on";
const MAX_LOG_LINES = 20000;

const PERMISSIONS = ["view", "chat", "edit", "save", "rename", "invite", "manage"];
const PRESETS = {
  viewer: ["view", "chat"],
  editor: ["view", "chat", "edit", "save"],
  collaborator: ["view", "chat", "edit", "save", "invite"],
  manager: ["view", "chat", "edit", "save", "rename", "invite", "manage"],
};

// ─── helpers ────────────────────────────────────────────────────────────────

/** Deterministic pseudo random numbers, so the fake data is the same on every start. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = prng(20261128);
const pick = (list, r = rand) => list[Math.floor(r() * list.length)];
const int = (min, max, r = rand) => min + Math.floor(r() * (max - min + 1));
const hex = (length) => randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
const alnum = (length, r = rand) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < length; i += 1) out += chars[Math.floor(r() * chars.length)];
  return out;
};
const iso = (ms) => new Date(ms).toISOString();
const DAY = 24 * 3600 * 1000;
const START = Date.now();

function normalizePermissions(list) {
  const set = new Set(list);
  set.add("view");
  return PERMISSIONS.filter((p) => set.has(p));
}

function presetOf(list) {
  const key = normalizePermissions(list).join(",");
  return Object.keys(PRESETS).find((name) => PRESETS[name].join(",") === key) || "custom";
}

// ─── data ───────────────────────────────────────────────────────────────────

const users = [
  { id: 1, username: "demo_admin", email: "admin@example.test", roles: ["ROLE_USER", "ROLE_ADMIN"] },
  { id: 2, username: "alice", email: "alice@example.test", roles: ["ROLE_USER"] },
  { id: 3, username: "bob", email: "bob@example.test", roles: ["ROLE_USER"] },
  { id: 4, username: "carol", email: "carol@example.test", roles: ["ROLE_USER"] },
  { id: 5, username: "dave", email: "dave@example.test", roles: ["ROLE_USER"] },
  { id: 6, username: "erin", email: "erin@example.test", roles: ["ROLE_USER"] },
  { id: 7, username: "frank", email: "frank@example.test", roles: ["ROLE_USER"], unverified: true },
  { id: 8, username: "grace", email: "grace@example.test", roles: ["ROLE_USER"] },
].map((u) => ({ password: MOCK_PASSWORD, verified: !u.unverified, ...u }));

let nextUserId = 100;
let nextProjectId = 100;

function userById(id) {
  return users.find((u) => u.id === id) || null;
}

function userByName(name) {
  const lower = String(name || "").trim().toLowerCase();
  return users.find((u) => u.username.toLowerCase() === lower) || null;
}

const projects = [];

/** The first version of every new project: the default score, uploaded by the owner. */
function defaultVersion(project, owner, date) {
  return {
    id: hex(32),
    fileName: project.version >= 4 ? "muselab_project.mscz" : "muselab_project.mscx",
    version: 1,
    date,
    title: "Default MuseLab Project",
    user: { id: owner.id, username: owner.username },
  };
}

function addProject({ id, name, owner, members = [], genre, ensemble, version, daysAgo, files }) {
  const ownerUser = userByName(owner);
  const project = {
    projectId: id,
    name,
    genre,
    ensemble,
    version,
    date: iso(START - daysAgo * DAY),
    ownerId: ownerUser.id,
    members: new Map([[ownerUser.id, PERMISSIONS.slice()]]),
    files: [],
  };
  members.forEach(([username, permissions]) => {
    project.members.set(userByName(username).id, normalizePermissions(permissions));
  });
  const uploaders = [...project.members.keys()];
  project.files.push(defaultVersion(project, ownerUser, project.date));
  for (let i = 1; i < files; i += 1) {
    const uploader = userById(pick(uploaders));
    project.files.push({
      id: hex(32),
      fileName: `${name.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}.${version >= 4 ? "mscz" : "mscx"}`,
      version: i + 1,
      date: iso(START - daysAgo * DAY + (i + 1) * (daysAgo * DAY) / (files + 1)),
      title: i === 0 ? "First draft" : pick(["Rehearsal mix", "Fixed dynamics", "Added percussion", "Bar 32 rewrite", "Final check", "MuseLab Project File"]),
      user: { id: uploader.id, username: uploader.username },
    });
  }
  projects.push(project);
  return project;
}

addProject({
  id: 12, name: "Band Show", owner: "alice", genre: "Marching band", ensemble: "Concert band", version: 4,
  daysAgo: 40, files: 5,
  members: [["bob", PRESETS.editor], ["carol", PRESETS.viewer], ["dave", PRESETS.manager]],
});
addProject({ id: 15, name: "Sketches", owner: "alice", genre: "Any", ensemble: "Piano", version: 4, daysAgo: 12, files: 2 });
addProject({
  id: 21, name: "String Quartet No. 1", owner: "bob", genre: "Classical", ensemble: "String quartet", version: 3,
  daysAgo: 90, files: 4,
  members: [["alice", PRESETS.collaborator], ["erin", PRESETS.viewer]],
});
addProject({ id: 30, name: "Admin Test Score", owner: "demo_admin", genre: "Any", ensemble: "Any", version: 4, daysAgo: 3, files: 1 });
addProject({
  id: 31, name: "Jazz Combo", owner: "carol", genre: "Jazz", ensemble: "Combo", version: 4, daysAgo: 25, files: 3,
  members: [["demo_admin", PRESETS.editor], ["erin", ["view", "chat", "rename"]], ["grace", PRESETS.collaborator]],
});
addProject({ id: 40, name: "Dave's Etudes", owner: "dave", genre: "Etude", ensemble: "Guitar", version: 3, daysAgo: 60, files: 2 });

function projectById(id) {
  return projects.find((p) => p.projectId === Number(id)) || null;
}

function roleOf(project, userId) {
  if (project.ownerId === userId) return "OWNER";
  return (project.members.get(userId) || []).includes("edit") ? "EDITOR" : "VIEWER";
}

function memberJson(project, userId) {
  const user = userById(userId);
  const permissions = project.members.get(userId) || ["view"];
  return {
    id: userId,
    username: user ? user.username : "deleted user",
    role: roleOf(project, userId),
    permissions,
    preset: project.ownerId === userId ? "owner" : presetOf(permissions),
  };
}

function isStaff(user) {
  return user.roles.includes("ROLE_ADMIN") || user.roles.includes("ROLE_MODERATOR");
}

function permissionsOf(project, user) {
  if (project.ownerId === user.id || isStaff(user)) return PERMISSIONS.slice();
  return project.members.get(user.id) || [];
}

function projectJson(project, viewer) {
  const owner = userById(project.ownerId);
  return {
    projectId: project.projectId,
    name: project.name,
    files: project.files,
    users: [...project.members.keys()].map((id) => memberJson(project, id)),
    ensemble: project.ensemble,
    genre: project.genre,
    date: project.date,
    createdBy: owner ? { id: owner.id, username: owner.username } : null,
    version: project.version,
    myPermissions: permissionsOf(project, viewer),
  };
}

// ─── logs ───────────────────────────────────────────────────────────────────

const PLUGIN_INFO = [
  "MuseLab plugin started",
  "Checking for updates…",
  "versions match!",
  "Connecting to room…",
  "Joined project",
  "Received snapshot (48 measures, 6 staves)",
  "Sending 3 ops",
  "Sending 1 op",
  "Received 2 ops from bob",
  "Applied remote change to measure 17",
  "Chat message sent",
  "Checkpoint saved",
  "Polling…",
  "Score is up to date",
];
const PLUGIN_DEBUG = ["poll took 212 ms", "op queue length 0", "selection changed", "cursor at measure 9"];
const PLUGIN_WARN = [
  "WARN: slow response from server (2300 ms)",
  "WARN: retrying request (attempt 2)",
  "WARN: score changed while syncing, resyncing",
];
const PLUGIN_ERROR = [
  "Error joining Project",
  "ERROR: 403 forbidden (missing permission edit)",
  "ERROR: could not parse snapshot: unexpected end of input",
  "Error: request timed out after 30000 ms",
];
const SERVER_LINES = [
  ["error", "Unhandled exception in POST /api/polling/v2/ops"],
  ["error", "java.lang.IllegalStateException: Room 12 has no checkpoint"],
  ["error", "\tat com.authxero.muselab.sync.SyncService.applyOps(SyncService.java:412)"],
  ["error", "\tat com.authxero.muselab.sync.SyncController.ops(SyncController.java:98)"],
  ["warn", "Slow request: GET /api/projects/list took 1840 ms"],
  ["info", "Request context: user=bob (3), project=12"],
  ["warn", "Storage free space below 15%"],
  ["error", "Unhandled exception in POST /api/files/upload"],
  ["error", "org.springframework.dao.DataIntegrityViolationException: could not execute statement"],
  ["info", "Retrying once"],
];

/** Raw text of a plugin log: old lines are "<epoch ms>--<message>", newer "[<iso>] [LEVEL] message". */
function pluginLogText(r, createdAt, lineCount, newFormat) {
  const lines = [];
  let t = createdAt - lineCount * 700;
  for (let i = 0; i < lineCount; i += 1) {
    t += int(20, 1400, r);
    const roll = r();
    let level = "info";
    let text = pick(PLUGIN_INFO, r);
    if (roll < 0.15) {
      level = "debug";
      text = pick(PLUGIN_DEBUG, r);
    } else if (roll > 0.985) {
      level = "error";
      text = pick(PLUGIN_ERROR, r);
    } else if (roll > 0.955) {
      level = "warn";
      text = pick(PLUGIN_WARN, r);
    }
    if (newFormat) lines.push(`[${iso(t)}] [${level.toUpperCase()}] ${text.replace(/^(WARN|ERROR|Error):\s*/, "")}`);
    else lines.push(`${t}--${text}`);
  }
  return lines.join("\n");
}

function serverLogText(r, createdAt) {
  const lines = [];
  let t = createdAt - 4000;
  const count = int(4, 14, r);
  for (let i = 0; i < count; i += 1) {
    const [level, text] = SERVER_LINES[i % SERVER_LINES.length];
    t += int(1, 300, r);
    if (text.startsWith("\tat")) lines.push(text);
    else lines.push(`${iso(t)} ${level.toUpperCase().padEnd(5)} ${text}`);
  }
  return lines.join("\n");
}

/** Parses log text into {ts, level, text} like the API does (heuristics for old logs). */
function parseLog(raw) {
  return raw.split(/\r?\n/).map((line) => {
    let m = /^(\d{12,14})--(.*)$/.exec(line);
    if (m) {
      const text = m[2];
      return { ts: iso(Number(m[1])), level: guessLevel(text), text };
    }
    m = /^\[(\S+)\] \[(DEBUG|INFO|WARN|ERROR)\] (.*)$/.exec(line);
    if (m) return { ts: m[1], level: m[2].toLowerCase(), text: m[3] };
    m = /^(\d{4}-\d\d-\d\dT\S+) (DEBUG|INFO|WARN|ERROR)\s+(.*)$/.exec(line);
    if (m) return { ts: m[1], level: m[2].toLowerCase(), text: m[3] };
    return { ts: null, level: guessLevel(line), text: line };
  });
}

function guessLevel(text) {
  if (/^\s*at\s|^\tat\s|error|exception|failed/i.test(text)) return "error";
  if (/warn|retry|slow/i.test(text)) return "warn";
  if (/poll took|queue length|selection changed|cursor at/i.test(text)) return "debug";
  return "info";
}

const PLUGIN_VERSIONS = [["1.1.0", "4.7.7"], ["1.1.0", "4.6.3"], ["1.0.4-alpha", "4.7.7"], ["0.10.0-beta", "3.6.2"], [null, null]];
const LOG_USERS = ["alice", "bob", "carol", "dave", "erin", "grace", "carlos_159", "mira_k", "tobias", "lena_w"];

const logs = [];

function makeLog(index) {
  const r = prng(1000 + index);
  const kind = r() < 0.72 ? "plugin" : "server";
  const createdAt = START - Math.floor(r() * (RETENTION_DAYS - 0.5) * DAY);
  let raw;
  let meta;
  if (kind === "plugin") {
    const username = pick(LOG_USERS, r);
    const known = userByName(username);
    const userId = known ? known.id : 2000 + index;
    const project = pick(projects, r);
    const [pluginVersion, musescoreVersion] = pick(PLUGIN_VERSIONS, r);
    const lineCount = index === 3 ? 26000 : index % 17 === 0 ? int(2000, 6000, r) : int(15, 900, r);
    raw = pluginLogText(r, createdAt, lineCount, pluginVersion !== null && pluginVersion.startsWith("1.1"));
    meta = {
      id: `${username}__LOG__${userId}__LOG__${project.projectId}__LOG__${createdAt}__LOG__${alnum(12, r)}`,
      kind,
      createdAt: iso(createdAt),
      userId,
      username,
      projectId: project.projectId,
      projectName: project.name,
      pluginVersion,
      musescoreVersion,
    };
  } else {
    const withUser = r() < 0.5;
    const user = withUser ? pick(users.slice(1, 6), r) : null;
    raw = serverLogText(r, createdAt);
    meta = {
      id: `server__LOG__${createdAt}__LOG__${alnum(12, r)}`,
      kind,
      createdAt: iso(createdAt),
      userId: user ? user.id : null,
      username: user ? user.username : null,
      projectId: withUser ? 12 : null,
      projectName: withUser ? "Band Show" : null,
      pluginVersion: null,
      musescoreVersion: null,
    };
  }
  const lines = parseLog(raw);
  const errorLines = lines.filter((l) => l.level === "error");
  meta.sizeBytes = Buffer.byteLength(raw, "utf8");
  meta.lineCount = lines.length;
  meta.errorCount = errorLines.length;
  meta.warningCount = lines.filter((l) => l.level === "warn").length;
  meta.summary = (errorLines[0] || lines[lines.length - 1] || { text: "" }).text.slice(0, 200);
  return { meta, raw, lines };
}

for (let i = 0; i < 137; i += 1) logs.push(makeLog(i));
logs.sort((a, b) => b.meta.createdAt.localeCompare(a.meta.createdAt));

// ─── sessions ───────────────────────────────────────────────────────────────

const tokens = new Map(); // token -> {userId, exp}
const verificationCodes = new Map(); // code -> userId
const resetTokens = new Map(); // token -> userId
const wrongPasswords = new Map(); // userId -> count

function b64url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function issueToken(user) {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + TOKEN_TTL;
  const token = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: user.username, id: user.id, iat, exp })}.${hex(43)}`;
  tokens.set(token, { userId: user.id, exp: exp * 1000 });
  return token;
}

function revokeTokens(userId, keep) {
  for (const [token, info] of tokens) if (info.userId === userId && token !== keep) tokens.delete(token);
}

// ─── HTTP plumbing ──────────────────────────────────────────────────────────

class HttpError extends Error {
  constructor(status, body) {
    super(typeof body === "string" ? body : body?.message || "error");
    this.status = status;
    this.body = body;
  }
}

const message = (text) => ({ message: text });
const apiError = (code, text) => (text ? { error: code, message: text } : { error: code });

function send(res, status, body, headers = {}) {
  if (body === undefined || body === null) {
    res.writeHead(status, headers);
    res.end();
    return;
  }
  if (typeof body === "string" || Buffer.isBuffer(body)) {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", ...headers });
    res.end(body);
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 25 * 1024 * 1024) {
        reject(new HttpError(413, apiError("Content Too Large", "File is too large")));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function json(buffer) {
  if (!buffer.length) return {};
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    throw new HttpError(400, apiError("Bad Request", "Malformed request body"));
  }
}

/** Minimal multipart/form-data parser: {fields, files}. */
function multipart(buffer, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!m) throw new HttpError(400, apiError("Bad Request", "Malformed multipart request"));
  const boundary = Buffer.from(`--${m[1] || m[2]}`);
  const fields = {};
  const files = {};
  let start = buffer.indexOf(boundary);
  while (start !== -1) {
    const next = buffer.indexOf(boundary, start + boundary.length);
    if (next === -1) break;
    const part = buffer.subarray(start + boundary.length + 2, next - 2);
    const split = part.indexOf("\r\n\r\n");
    if (split !== -1) {
      const head = part.subarray(0, split).toString("utf8");
      const content = part.subarray(split + 4);
      const name = /name="([^"]*)"/i.exec(head)?.[1];
      const filename = /filename="([^"]*)"/i.exec(head)?.[1];
      if (name && filename !== undefined) files[name] = { filename, content };
      else if (name) fields[name] = content.toString("utf8");
    }
    start = next;
  }
  return { fields, files };
}

function authUser(req, { required = true } = {}) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const info = token ? tokens.get(token) : null;
  const user = info && info.exp > Date.now() ? userById(info.userId) : null;
  if (!user && required) {
    throw new HttpError(401, {
      status: 401,
      error: "Unauthorized",
      message: "Full authentication is required to access this resource",
      path: req.url.split("?")[0],
    });
  }
  return user ? { user, token } : null;
}

function requireAdmin(user) {
  if (!user.roles.includes("ROLE_ADMIN")) {
    throw new HttpError(403, apiError("forbidden", "Administrators only."));
  }
}

function memberProject(user, id) {
  const project = projectById(id);
  if (!project) throw new HttpError(403, null);
  if (!project.members.has(user.id) && !isStaff(user)) throw new HttpError(403, null);
  return project;
}

/** Like the server's requireManageable: a member who may do more than the caller is off limits. */
function requireOutranks(project, user, targetId) {
  const mine = permissionsOf(project, user);
  const missing = (project.members.get(targetId) || []).find((p) => !mine.includes(p));
  if (missing) {
    throw new HttpError(403, {
      error: "forbidden",
      missing,
      message: `You can only grant permissions you have yourself (you do not have '${missing}').`,
    });
  }
}

function requirePermission(project, user, permission) {
  if (!permissionsOf(project, user).includes(permission)) {
    throw new HttpError(403, {
      error: "forbidden",
      missing: permission,
      message: `You need the "${permission}" permission for this.`,
    });
  }
}

function validPermissions(list) {
  if (list === undefined || list === null) return null;
  const unknown = Array.isArray(list) ? list.find((p) => !PERMISSIONS.includes(p)) : list;
  if (unknown !== undefined) {
    throw new HttpError(400, apiError("Bad Request", `Unknown permission: ${unknown}`));
  }
  return normalizePermissions(list);
}

// ─── routes ─────────────────────────────────────────────────────────────────

const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const regex = new RegExp(
    "^" + pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    }) + "$"
  );
  routes.push({ method, regex, keys, handler });
};

// Auth
route("POST", "/auth/login", async ({ body }) => {
  const { username, password } = json(body);
  const user = userByName(username);
  if (!user || user.password !== password) {
    throw new HttpError(401, { status: 401, error: "Unauthorized", message: "Bad credentials", path: "/api/auth/login" });
  }
  if (!user.verified) throw new HttpError(403, message("Account is not verified! Please check your email."));
  return { accessToken: issueToken(user), tokenType: "Bearer", id: user.id, username: user.username, email: user.email, roles: user.roles };
});

route("GET", "/auth/logout", async ({ req }) => {
  const auth = authUser(req, { required: false });
  if (auth) tokens.delete(auth.token);
  return message("Successfully logged out!");
});

route("POST", "/auth/register", async ({ body }) => {
  const { username = "", email = "", password = "" } = json(body);
  const name = String(username).trim();
  if (name.length < 3 || name.length > 20) throw new HttpError(400, apiError("Bad Request", "username: size must be between 3 and 20"));
  if (String(password).length < 8 || String(password).length > 40) {
    throw new HttpError(400, apiError("Bad Request", "password: Password must be between 8 and 40 characters (at most 72 bytes)"));
  }
  if (userByName(name)) throw new HttpError(400, message("Username is already in use!"));
  if (users.some((u) => u.email === String(email).trim().toLowerCase())) throw new HttpError(400, message("Email is already in use!"));
  const user = { id: nextUserId++, username: name, email: String(email).trim().toLowerCase(), password, roles: ["ROLE_USER"], verified: false };
  users.push(user);
  const code = alnum(36, Math.random);
  verificationCodes.set(code, user.id);
  console.log(`[mock] verification link for ${user.username}: ${SITE_URL}/verify/${code}`);
  return message("Successfully registered, please check your email!");
});

route("GET", "/auth/verify/:code", async ({ params }) => {
  const userId = verificationCodes.get(params.code);
  const user = userId ? userById(userId) : null;
  if (!/^[a-zA-Z0-9]{36}$/.test(params.code) || !user) {
    throw new HttpError(404, { status: 404, message: "Invalid verification code." });
  }
  // Following a link again (or any link of a verified account) is fine, like on the server.
  if (user.verified) return { status: 200, message: "Email already verified." };
  user.verified = true;
  return { status: 200, message: "Successfully verified email." };
});

route("POST", "/auth/resend_verification", async ({ body }) => {
  const email = String(json(body).email || "").trim().toLowerCase();
  const user = users.find((u) => u.email === email);
  if (!user) throw new HttpError(404, message(`No user found with email: ${email}`));
  if (user.verified) throw new HttpError(403, message("User already verified."));
  const code = alnum(36, Math.random);
  verificationCodes.set(code, user.id);
  console.log(`[mock] verification link for ${user.username}: ${SITE_URL}/verify/${code}`);
  return message("We have sent a verification link to your email.");
});

route("POST", "/auth/forgot_password", async ({ body }) => {
  const email = String(json(body).email || "").trim().toLowerCase();
  const user = users.find((u) => u.email === email);
  if (!user) throw new HttpError(404, message(`No user found with email: ${email}`));
  const token = alnum(36, Math.random);
  resetTokens.set(token, user.id);
  console.log(`[mock] password reset link for ${user.username}: ${SITE_URL}/reset?token=${token}`);
  return message("We have sent a reset password link to your email.");
});

route("POST", "/auth/reset_password/:token", async ({ params, body }) => {
  const userId = resetTokens.get(params.token);
  if (!userId) throw new HttpError(404, message("Invalid password reset token."));
  resetTokens.delete(params.token);
  userById(userId).password = String(json(body).password || "");
  revokeTokens(userId);
  return message("Password changed.");
});

route("GET", "/auth/roles", async ({ req }) => authUser(req).user.roles);

// Account
function checkPassword(user, password) {
  const wrong = wrongPasswords.get(user.id) || 0;
  if (wrong >= 5) {
    throw new HttpError(429, message("Too many attempts with a wrong password. Please try again later."));
  }
  if (password !== user.password) {
    wrongPasswords.set(user.id, wrong + 1);
    return false;
  }
  wrongPasswords.delete(user.id);
  return true;
}

route("GET", "/account/me", async ({ req }) => {
  const { user } = authUser(req);
  return { id: user.id, username: user.username, email: user.email, roles: user.roles };
});

route("POST", "/account/change_username", async ({ req, body }) => {
  const { user } = authUser(req);
  const { password, newUsername = "" } = json(body);
  const name = String(newUsername).trim();
  if (name.length < 3 || name.length > 20) throw new HttpError(400, apiError("Bad Request", "newUsername: size must be between 3 and 20"));
  if (!checkPassword(user, password)) throw new HttpError(403, message("Unable to update username."));
  if (name.toLowerCase() === user.username.toLowerCase()) throw new HttpError(400, message("New username must be different from current username"));
  if (userByName(name)) throw new HttpError(400, message("Username is already in use!"));
  user.username = name;
  projects.forEach((p) => p.files.forEach((f) => {
    if (f.user && f.user.id === user.id) f.user.username = name;
  }));
  return message("Updated username.");
});

route("POST", "/account/change_email", async ({ req, body }) => {
  const { user } = authUser(req);
  const { password, newEmail = "" } = json(body);
  const email = String(newEmail).trim().toLowerCase();
  if (!checkPassword(user, password)) throw new HttpError(403, message("Unable to update email."));
  if (email === user.email) throw new HttpError(400, message("New email must be different from current email"));
  if (users.some((u) => u.email === email)) throw new HttpError(400, message("Email is already in use!"));
  console.log(`[mock] email change for ${user.username} to ${email} (confirmed immediately in the mock)`);
  user.email = email;
  return message("We have sent a verification link to your email.");
});

route("POST", "/account/update_password", async ({ req, body }) => {
  const { user, token } = authUser(req);
  const { password, newPassword = "" } = json(body);
  if (String(newPassword).length < 8 || String(newPassword).length > 40) {
    throw new HttpError(400, apiError("Bad Request", "newPassword: Password must be between 8 and 40 characters (at most 72 bytes)"));
  }
  if (!checkPassword(user, password)) throw new HttpError(403, message("Unable to update password."));
  if (newPassword === user.password) throw new HttpError(400, message("New password must be different from current password"));
  user.password = newPassword;
  revokeTokens(user.id, token);
  return { message: "Updated password.", accessToken: issueToken(user) };
});

function deletionCheck(user) {
  const owned = projects.filter((p) => p.ownerId === user.id);
  const blockers = owned
    .filter((p) => p.members.size > 1)
    .map((p) => ({ projectId: p.projectId, name: p.name, memberCount: p.members.size }));
  const willDelete = owned.filter((p) => p.members.size <= 1).map((p) => ({ projectId: p.projectId, name: p.name }));
  const admins = users.filter((u) => u.roles.includes("ROLE_ADMIN") && u.verified);
  // Every reason, so an only admin who also owns shared projects learns both.
  const reasons = [];
  if (blockers.length) reasons.push("owns_shared_projects");
  if (user.roles.includes("ROLE_ADMIN") && admins.length <= 1) reasons.push("last_admin");
  return { canDelete: reasons.length === 0, blockers, willDelete, ...(reasons.length ? { reason: reasons[0] } : {}), reasons };
}

/** MOCK_ACCOUNT_DELETION=404|401: answer like a server that does not have these endpoints. */
function requireAccountDeletion() {
  if (ACCOUNT_DELETION === "401") {
    throw new HttpError(401, apiError("Unauthorized", "Full authentication is required to access this resource"));
  }
  if (ACCOUNT_DELETION === "404") throw new HttpError(404, apiError("Not Found", "No static resource api/account/deletion."));
}

route("GET", "/account/deletion", async ({ req }) => {
  const { user } = authUser(req);
  requireAccountDeletion();
  return deletionCheck(user);
});

route("POST", "/account/delete", async ({ req, body }) => {
  const { user } = authUser(req);
  requireAccountDeletion();
  const { password } = json(body);
  if (typeof password !== "string" || !password.trim()) {
    throw new HttpError(400, apiError("Bad Request", "password: must not be blank"));
  }
  if (!checkPassword(user, password)) throw new HttpError(403, apiError("wrong_password", "The password is not correct."));
  const check = deletionCheck(user);
  if (!check.canDelete) {
    const messages = [];
    if (check.reasons.includes("owns_shared_projects")) {
      messages.push("Transfer or delete the projects you share with other members first.");
    }
    if (check.reasons.includes("last_admin")) {
      messages.push(messages.length ? "You are also the only admin; make another account an admin first."
        : "You are the only admin; make another account an admin first.");
    }
    throw new HttpError(409, { error: check.reason, message: messages.join(" "), reasons: check.reasons, blockers: check.blockers });
  }
  for (let i = projects.length - 1; i >= 0; i -= 1) {
    const project = projects[i];
    if (project.ownerId === user.id) projects.splice(i, 1);
    else if (project.members.has(user.id)) project.members.delete(user.id);
  }
  projects.forEach((p) => p.files.forEach((f) => {
    if (f.user && f.user.id === user.id) f.user = { id: null, username: "deleted user" };
  }));
  for (let i = logs.length - 1; i >= 0; i -= 1) if (logs[i].meta.userId === user.id && logs[i].meta.kind === "plugin") logs.splice(i, 1);
  revokeTokens(user.id);
  users.splice(users.indexOf(user), 1);
  console.log(`[mock] account ${user.username} deleted`);
  return message("Your account has been deleted.");
});

// Projects
const SORTS = {
  version: (a, b) => (a.version - b.version) || (a.projectId - b.projectId),
  version_desc: (a, b) => (b.version - a.version) || (a.projectId - b.projectId),
  name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  oldest: (a, b) => a.date.localeCompare(b.date),
  newest: (a, b) => b.date.localeCompare(a.date),
};

route("GET", "/projects/list", async ({ req, query }) => {
  const { user } = authUser(req);
  const sort = SORTS[query.get("sort")] || SORTS.newest;
  return projects.filter((p) => p.members.has(user.id)).sort(sort).map((p) => projectJson(p, user));
});

route("GET", "/projects/get/:id", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = projectById(params.id);
  if (!project || (!project.members.has(user.id) && !isStaff(user))) throw new HttpError(403, {});
  return projectJson(project, user);
});

route("GET", "/projects/get/:id/role", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = projectById(params.id);
  if (!project || (!project.members.has(user.id) && !isStaff(user))) {
    throw new HttpError(403, message("You are not a member of this project."));
  }
  const role = project.members.has(user.id) ? roleOf(project, user.id) : "ADMIN";
  return { role, projectId: project.projectId, userId: user.id, username: user.username, permissions: permissionsOf(project, user) };
});

/** ProjectCreateRequest / ProjectUpdateRequest: @Size(max = 32) on name, never blank. */
function requireNameLength(name) {
  if (name != null && String(name).length > 32) {
    throw new HttpError(400, apiError("Bad Request", "name: Project name must be at most 32 characters"));
  }
  if (name != null && !String(name).trim()) {
    throw new HttpError(400, apiError("Bad Request", "name: Project name must not be blank"));
  }
}

route("POST", "/projects/create", async ({ req, body }) => {
  const { user } = authUser(req);
  const { name, genre, ensemble, version = 3 } = json(body);
  if (!name || !String(name).trim()) throw new HttpError(400, apiError("Bad Request", "name: must not be blank"));
  if (version !== 3 && version !== 4) throw new HttpError(400, message("Project version must be 3 or 4"));
  requireNameLength(name);
  const project = {
    projectId: nextProjectId++,
    name: String(name).trim(),
    genre: genre || "Any",
    ensemble: ensemble || "Any",
    version,
    date: iso(Date.now()),
    ownerId: user.id,
    members: new Map([[user.id, PERMISSIONS.slice()]]),
    files: [],
  };
  project.files.push(defaultVersion(project, user, project.date));
  projects.push(project);
  return { id: project.projectId, name: project.name, version: project.version };
});

route("POST", "/projects/update/:id", async ({ req, params, body }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  requirePermission(project, user, "rename");
  const { name, genre, ensemble } = json(body);
  if (name !== undefined) {
    requireNameLength(name);
    project.name = String(name);
  }
  if (genre !== undefined) project.genre = String(genre);
  if (ensemble !== undefined) project.ensemble = String(ensemble);
  return projectJson(project, user);
});

route("DELETE", "/projects/delete/:id", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  if (project.ownerId !== user.id && !isStaff(user)) throw new HttpError(403, message("Only the project owner can delete this project."));
  projects.splice(projects.indexOf(project), 1);
  return message("Project deleted.");
});

route("POST", "/projects/:id/add/user", async ({ req, params, body }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  requirePermission(project, user, "invite");
  const { username, permissions } = json(body);
  const wanted = validPermissions(permissions) || PRESETS.editor.slice();
  const mine = permissionsOf(project, user);
  if (!wanted.every((p) => mine.includes(p))) {
    throw new HttpError(403, apiError("forbidden", "You can only grant permissions you have yourself."));
  }
  const invitee = userByName(username);
  if (!invitee) throw new HttpError(404, message(`User not found: ${username}`));
  if (project.members.has(invitee.id)) return null; // already a member: 200 without a body
  project.members.set(invitee.id, wanted);
  return memberJson(project, invitee.id);
});

route("POST", "/projects/:id/remove/user", async ({ req, params, body }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  const target = userByName(json(body).username);
  if (!target) throw new HttpError(404, message(`User not found: ${json(body).username}`));
  if (!project.members.has(target.id)) return null;
  if (project.ownerId === target.id) throw new HttpError(403, message("Cannot remove the project owner. Transfer ownership first."));
  requirePermission(project, user, "manage");
  requireOutranks(project, user, target.id);
  project.members.delete(target.id);
  return { id: target.id, username: target.username };
});

route("PUT", "/projects/:id/members/:userId/permissions", async ({ req, params, body }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  requirePermission(project, user, "manage");
  const wanted = validPermissions(json(body).permissions);
  if (!wanted) throw new HttpError(400, apiError("Bad Request", "permissions: must not be null"));
  const targetId = Number(params.userId);
  if (!project.members.has(targetId)) throw new HttpError(404, apiError("Not Found", "This user is not a member of the project."));
  // Nobody changes their own permissions (the owner's cannot be changed at all).
  if (targetId === user.id && project.ownerId !== user.id) {
    throw new HttpError(403, apiError("forbidden", "You cannot change your own permissions."));
  }
  if (project.ownerId === targetId) {
    throw new HttpError(403, apiError("forbidden", "The project owner's membership and permissions cannot be changed."));
  }
  requireOutranks(project, user, targetId);
  const mine = permissionsOf(project, user);
  if (!wanted.every((p) => mine.includes(p))) {
    throw new HttpError(403, apiError("forbidden", "You cannot grant permissions you do not have."));
  }
  project.members.set(targetId, wanted);
  return memberJson(project, targetId);
});

route("POST", "/projects/:id/leave", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = projectById(params.id);
  if (!project || !project.members.has(user.id)) throw new HttpError(404, message("Project not found or you are not a member."));
  if (project.ownerId === user.id && project.members.size > 1) {
    throw new HttpError(403, message("As the project owner you must transfer ownership before leaving, or delete the project."));
  }
  project.members.delete(user.id);
  if (project.members.size === 0) {
    projects.splice(projects.indexOf(project), 1);
    return message("You left the project. It has been deleted because no members remain.");
  }
  return message("You have left the project.");
});

route("POST", "/projects/:id/transfer-ownership", async ({ req, params, body }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  if (project.ownerId !== user.id && !isStaff(user)) throw new HttpError(403, message("Only the project owner can transfer ownership."));
  const target = userByName(json(body).username);
  if (!target) throw new HttpError(404, message(`User not found: ${json(body).username}`));
  if (!project.members.has(target.id)) throw new HttpError(400, message("Target user is not a member of this project."));
  const previous = project.ownerId;
  project.ownerId = target.id;
  project.members.set(target.id, PERMISSIONS.slice());
  if (project.members.has(previous)) project.members.set(previous, PRESETS.manager.slice());
  return message(`Ownership transferred to ${target.username}.`);
});

route("DELETE", "/projects/get/:id/files/delete/:fileId", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = memberProject(user, params.id);
  const file = project.files.find((f) => f.id === params.fileId);
  if (!file) throw new HttpError(404, null);
  const own = file.user && file.user.id === user.id;
  const mine = permissionsOf(project, user);
  if (!(mine.includes("manage") || (own && mine.includes("save")))) {
    throw new HttpError(403, { error: "forbidden", missing: own ? "save" : "manage", message: "You may only delete versions you uploaded yourself." });
  }
  if (project.files.length === 1) throw new HttpError(409, message("The only version of a project cannot be deleted."));
  project.files.splice(project.files.indexOf(file), 1);
  return null;
});

// Presence (made up: the mock has no live sessions). Positions are 0-based indexes, as the plugins send them.
const PRESENCE = {
  12: [
    { username: "bob", measure: 16, staff: 2, staffName: "Trumpet in B\u266d 1", activity: "editing", joinedMinutesAgo: 23, updatedSecondsAgo: 4 },
    { username: "dave", measure: 3, staff: 0, staffName: "Flute", activity: "selecting", joinedMinutesAgo: 11, updatedSecondsAgo: 40 },
    { username: "alice", measure: null, staff: null, staffName: null, activity: null, joinedMinutesAgo: 2, updatedSecondsAgo: null },
  ],
  31: [{ username: "carol", measure: 41, staff: 1, staffName: "Piano", activity: "typing", joinedMinutesAgo: 4, updatedSecondsAgo: 1 }],
};

route("GET", "/projects/:id/presence", async ({ req, params }) => {
  const { user } = authUser(req);
  // MOCK_PRESENCE=404|401: answer like a server that does not have this endpoint.
  if (PRESENCE_ENDPOINT === "401") {
    throw new HttpError(401, apiError("Unauthorized", "Full authentication is required to access this resource"));
  }
  if (PRESENCE_ENDPOINT === "404") {
    throw new HttpError(404, apiError("Not Found", `No static resource api/projects/${params.id}/presence.`));
  }
  const project = projectById(params.id);
  if (!project || (!project.members.has(user.id) && !isStaff(user))) {
    throw new HttpError(403, message("You are not a member of this project."));
  }
  const now = Date.now();
  const second = (ms) => iso(Math.floor(ms / 1000) * 1000).replace(".000Z", "Z");
  const entries = (PRESENCE[project.projectId] || [])
    .map((p) => ({ ...p, member: userByName(p.username) }))
    .filter((p) => p.member && project.members.has(p.member.id))
    .map((p) => {
      // The position moves a little on every refresh, so the panel can be seen updating.
      const drift = p.measure === null ? 0 : Math.floor(now / 10000) % 3;
      return {
        user: { id: p.member.id, username: p.member.username },
        measure: p.measure === null ? null : p.measure + drift,
        staff: p.staff,
        staffName: p.staffName,
        activity: p.activity,
        since: second(now - p.joinedMinutesAgo * 60000),
        updatedAt: p.updatedSecondsAgo === null ? null : second(now - p.updatedSecondsAgo * 1000),
      };
    })
    .sort((a, b) => a.since.localeCompare(b.since));
  return { projectId: project.projectId, generatedAt: second(now), users: entries };
});

// Files
const OPEN_IN_MUSESCORE_4 = "Open and save this score in MuseScore 4 first";

route("POST", "/files/upload", async ({ req, body }) => {
  const { user } = authUser(req);
  const { fields, files } = multipart(body, req.headers["content-type"]);
  const file = files.file;
  if (!file || !file.content.length) throw new HttpError(400, "Please do not upload an empty file!");
  const project = projectById(fields.project_id);
  if (!project || (!project.members.has(user.id) && !isStaff(user))) throw new HttpError(403, "Project not found!");
  // A new version becomes everyone's live score: save and edit (save is named first).
  requirePermission(project, user, "save");
  requirePermission(project, user, "edit");
  const head = file.content.subarray(0, 400).toString("utf8");
  const xmlVersion = /<museScore version="(\d+)/.exec(head);
  if (project.version >= 4 && xmlVersion && Number(xmlVersion[1]) < 4) {
    // "error" carries the text too: the upload dialog shows the server's text.
    throw new HttpError(400, apiError(OPEN_IN_MUSESCORE_4, OPEN_IN_MUSESCORE_4));
  }
  const stored = {
    id: hex(32),
    fileName: (fields.name || file.filename || "score").slice(0, 64),
    version: (project.files.reduce((max, f) => Math.max(max, f.version || 0), 0) || 0) + 1,
    date: iso(Date.now()),
    title: (fields.title || "MuseLab Project File").slice(0, 128),
    user: { id: user.id, username: user.username },
  };
  project.files.push(stored);
  return { id: stored.id, fileName: stored.fileName };
});

route("GET", "/files/get/:id", async ({ req, params }) => {
  const { user } = authUser(req);
  const project = projects.find((p) => p.files.some((f) => f.id === params.id));
  if (!project || (!project.members.has(user.id) && !isStaff(user))) throw new HttpError(404, null);
  const file = project.files.find((f) => f.id === params.id);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<museScore version="${project.version >= 4 ? "4.20" : "3.02"}">\n  <Score>\n    <metaTag name="workTitle">${project.name}</metaTag>\n    <!-- mock score: ${file.title} -->\n  </Score>\n</museScore>\n`;
  return { raw: xml, headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${file.id}"` } };
});

// Plugin
const PLUGIN_RELEASES = { 4: "1.1.0", 3: "0.10.0-beta" };
// An empty zip archive (just the end-of-central-directory record).
const EMPTY_ZIP = Buffer.from([0x50, 0x4b, 0x05, 0x06, ...new Array(18).fill(0)]);

route("GET", "/plugin/version", async ({ query }) => ({ version: PLUGIN_RELEASES[query.get("v") === "4" ? 4 : 3] }));
route("GET", "/plugin/download", async ({ query }) => {
  const v4 = query.get("v") === "4";
  return { raw: EMPTY_ZIP, headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${v4 ? "MuseLab-v4.zip" : "MuseLab.zip"}"` } };
});

// Admin
route("GET", "/admin/stats", async ({ req }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  const base = { users: 1890, verified: 1693, admins: 1, projects: 1386, ms3: 897, files: 4920 };
  const verified = users.filter((u) => u.verified).length;
  const rooms = [
    { projectId: 12, name: "Band Show", users: ["alice", "bob", "dave"], since: iso(Date.now() - 23 * 60 * 1000) },
    { projectId: 31, name: "Jazz Combo", users: ["carol"], since: iso(Date.now() - 4 * 60 * 1000) },
  ].filter((room) => projectById(room.projectId));
  const fileCount = projects.reduce((sum, p) => sum + p.files.length, 0);
  const recentFiles = projects.reduce((sum, p) => sum + p.files.filter((f) => Date.parse(f.date) > Date.now() - 7 * DAY).length, 0);
  return {
    generatedAt: iso(Date.now()),
    users: {
      total: base.users + users.length,
      verified: base.verified + verified,
      unverified: base.users - base.verified + users.length - verified,
      admins: users.filter((u) => u.roles.includes("ROLE_ADMIN")).length,
      newLast7d: 14,
      newLast30d: 61,
    },
    projects: {
      total: base.projects + projects.length,
      musescore3: base.ms3 + projects.filter((p) => p.version === 3).length,
      musescore4: base.projects - base.ms3 + projects.filter((p) => p.version === 4).length,
      createdLast7d: 9,
      createdLast30d: 40,
    },
    files: { total: base.files + fileCount, createdLast7d: 118 + recentFiles, storageBytes: 1180000000 },
    live: { onlineSessions: rooms.reduce((sum, r) => sum + r.users.length, 0) + 1, activeRooms: rooms.length, rooms },
    clients: {
      plugin: { "1.1.0": 3, "1.0.4-alpha": 1, "0.10.0-beta": 1 },
      musescore: { "4.7.7": 3, "4.6.3": 1, "3.6.2": 1 },
    },
    logs: { count: logs.length, sizeBytes: logs.reduce((sum, l) => sum + l.meta.sizeBytes, 0), retentionDays: RETENTION_DAYS },
    disk: { dataFreeBytes: 18000000000, dataTotalBytes: 21000000000 },
  };
});

function parseDate(value, endOfDay) {
  if (!value) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const ms = Date.parse(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(ms)) {
    throw new HttpError(400, apiError("bad_request", "from and to must be ISO dates (2026-11-28) or times (2026-11-28T10:00:00Z)"));
  }
  return dateOnly && endOfDay ? ms + DAY - 1 : ms;
}

route("GET", "/admin/logs", async ({ req, query }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  const kind = query.get("kind");
  const username = (query.get("user") || "").trim().toLowerCase();
  const projectId = query.get("projectId");
  const from = parseDate(query.get("from"), false);
  const to = parseDate(query.get("to"), true);
  const q = query.get("q") || "";
  if (kind && kind !== "plugin" && kind !== "server") throw new HttpError(400, apiError("bad_request", "kind must be plugin or server"));
  const sort = query.get("sort");
  if (sort && sort !== "newest" && sort !== "oldest") throw new HttpError(400, apiError("bad_request", "sort must be newest or oldest"));
  if (q.length > 200) throw new HttpError(400, apiError("bad_request", "q must be at most 200 characters"));
  const integer = (value, fallback) => {
    if (value === null || !value.trim()) return fallback;
    if (!/^-?\d+$/.test(value.trim())) throw new HttpError(400, apiError("bad_request", "projectId, page and size must be integers"));
    return Number(value.trim());
  };
  integer(projectId, null);
  const page = integer(query.get("page"), 0);
  const size = integer(query.get("size"), 50);
  if (page < 0 || size < 1 || size > 100) {
    throw new HttpError(400, apiError("bad_request", "page must be 0 or more and size between 1 and 100"));
  }
  const needle = q.trim().toLowerCase();
  let items = logs.filter(({ meta, raw }) => {
    if (kind && meta.kind !== kind) return false;
    if (username && (meta.username || "").toLowerCase() !== username) return false;
    if (projectId && String(meta.projectId) !== String(projectId)) return false;
    const created = Date.parse(meta.createdAt);
    if (from !== null && created < from) return false;
    if (to !== null && created > to) return false;
    if (needle && !raw.toLowerCase().includes(needle)) return false;
    return true;
  });
  if (sort === "oldest") items = items.slice().reverse();
  return {
    items: items.slice(page * size, page * size + size).map((l) => l.meta),
    total: items.length,
    page,
    size,
    retentionDays: RETENTION_DAYS,
  };
});

function findLog(id) {
  const log = logs.find((l) => l.meta.id === id);
  if (!log) throw new HttpError(404, apiError("not_found", "No such log"));
  return log;
}

route("GET", "/admin/logs/:id", async ({ req, params }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  const log = findLog(decodeURIComponent(params.id));
  return {
    meta: log.meta,
    lines: log.lines.slice(0, MAX_LOG_LINES),
    truncated: log.lines.length > MAX_LOG_LINES,
    retentionDays: RETENTION_DAYS,
  };
});

route("GET", "/admin/logs/:id/raw", async ({ req, params }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  const log = findLog(decodeURIComponent(params.id));
  return { raw: log.raw, headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${log.meta.id}.log"` } };
});

route("DELETE", "/admin/logs/:id", async ({ req, params }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  const log = findLog(decodeURIComponent(params.id));
  logs.splice(logs.indexOf(log), 1);
  console.log(`[mock] log ${log.meta.id} deleted by ${user.username}`);
  return { status: 204 };
});

route("GET", "/admin/release", async ({ req, base }) => {
  const { user } = authUser(req);
  requireAdmin(user);
  return {
    server: { revision: "2ce4c3c30d94", startedAt: iso(START), java: "21.0.13", springBoot: "4.2.0" },
    plugins: [
      { musescore: 4, version: PLUGIN_RELEASES[4], download: `${base}/plugin/download?v=4` },
      { musescore: 3, version: PLUGIN_RELEASES[3], download: `${base}/plugin/download?v=3` },
    ],
    howToRelease: "Merge main into prod on GitHub; Jenkins tests and deploys server and plugins together.",
  };
});

// Removed on purpose in the real API (plugins are deployed by Jenkins).
["/plugin/upload", "/plugin/upload-zip", "/files/upload-plugin"].forEach((path) =>
  route("POST", path, async () => {
    throw new HttpError(410, apiError("gone", "Plugins are deployed from git by Jenkins; push to the prod branch."));
  })
);

// ─── server ─────────────────────────────────────────────────────────────────

function corsHeaders(req) {
  return {
    "Access-Control-Allow-Origin": req.headers.origin || "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept",
    "Access-Control-Expose-Headers": "Content-Disposition",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export function startMockApi({ port = Number(process.env.MOCK_API_PORT || 4010), quiet = false } = {}) {
  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const cors = corsHeaders(req);
    Object.entries(cors).forEach(([key, value]) => res.setHeader(key, value));
    const done = (status) => {
      if (!quiet) console.log(`[mock] ${req.method} ${url.pathname}${url.search} -> ${status} (${Date.now() - started} ms)`);
    };

    if (req.method === "OPTIONS") {
      send(res, 204);
      done(204);
      return;
    }
    if (!url.pathname.startsWith("/api/")) {
      send(res, 404, apiError("Not Found", "The mock API lives under /api"));
      done(404);
      return;
    }
    const path = url.pathname.slice(4);
    const match = routes
      .map((r) => ({ r, m: r.method === req.method ? r.regex.exec(path) : null }))
      .find((x) => x.m);
    if (!match) {
      const known = routes.some((r) => r.regex.test(path));
      const status = known ? 405 : 404;
      send(res, status, apiError(known ? "Method Not Allowed" : "Not Found", `No mock endpoint for ${req.method} ${url.pathname}`));
      done(status);
      return;
    }
    const params = {};
    match.r.keys.forEach((key, i) => {
      params[key] = match.m[i + 1];
    });
    try {
      const body = req.method === "GET" ? Buffer.alloc(0) : await readBody(req);
      if (LATENCY > 0) await new Promise((resolve) => setTimeout(resolve, LATENCY));
      const base = `http://${req.headers.host || `localhost:${port}`}/api`;
      const result = await match.r.handler({ req, params, query: url.searchParams, body, base });
      if (result && result.raw !== undefined) {
        res.writeHead(200, result.headers);
        res.end(result.raw);
        done(200);
      } else if (result && result.status === 204) {
        send(res, 204);
        done(204);
      } else {
        send(res, 200, result);
        done(200);
      }
    } catch (error) {
      if (error instanceof HttpError) {
        send(res, error.status, error.body);
        done(error.status);
      } else {
        console.error("[mock] unexpected error", error);
        send(res, 500, apiError("Internal Server Error", "An unknown error occurred!"));
        done(500);
      }
    }
  });
  server.listen(port, () => {
    console.log(`[mock] MuseLab mock API on http://localhost:${port}/api`);
    console.log(`[mock] accounts: ${users.map((u) => u.username).join(", ")} (password: ${MOCK_PASSWORD})`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startMockApi();
}
