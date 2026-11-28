// Shared bits of the admin log list and log viewer.

import { plural } from "./format";

export const LOG_KINDS = { plugin: "Plugin feedback", server: "Server error report" };

export const LEVELS = ["error", "warn", "info", "debug"];

export const LEVEL_STYLES = {
  error: { label: "ERROR", text: "text-rose-300", row: "bg-rose-500/10" },
  warn: { label: "WARN", text: "text-amber-300", row: "bg-amber-400/5" },
  info: { label: "INFO", text: "text-sky-300", row: "" },
  debug: { label: "DEBUG", text: "text-slate-400", row: "" },
};

export function levelOf(line) {
  return LEVEL_STYLES[line && line.level] ? line.level : "info";
}

/** When a log is deleted automatically (createdAt + retention), in ms. */
export function expiresAt(createdAt, retentionDays) {
  const created = Date.parse(createdAt);
  if (Number.isNaN(created) || !retentionDays) return null;
  return created + retentionDays * 24 * 3600 * 1000;
}

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

/**
 * When a log goes, in whole days: "deleted in 30 days", "deleted in 5 hours", or "due for
 * deletion" once the date has passed (the daily cleanup has not removed it yet).
 * `prefix: false` leaves out "deleted" (for places that already say so).
 */
export function formatExpiry(expires, now, { prefix = true } = {}) {
  if (!expires || !now) return "";
  const left = expires - now;
  if (left <= 0) return prefix ? "due for deletion" : "due now (removed by the daily cleanup)";
  const text =
    left < HOUR
      ? "within the hour"
      : left < DAY
        ? `in ${plural(Math.ceil(left / HOUR), "hour")}`
        : `in ${plural(Math.ceil(left / DAY), "day")}`;
  return prefix ? `deleted ${text}` : text;
}

// The list URL (with its filters) the viewer's "back" link returns to.
let lastListUrl = "/admin/logs";

export function rememberLogList(url) {
  lastListUrl = url;
}

export function logListUrl() {
  return lastListUrl;
}

// retentionDays as last reported by GET /admin/logs, for log details from servers that do not
// send it with GET /admin/logs/{id}.
let retentionDays = 30;

export function rememberRetentionDays(days) {
  if (Number.isFinite(days) && days > 0) retentionDays = days;
}

export function knownRetentionDays() {
  return retentionDays;
}
