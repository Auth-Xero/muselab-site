import React from "react";
import { FiAlertOctagon, FiAlertTriangle, FiCheckCircle } from "react-icons/fi";
import { formatNumber, formatPercent } from "../utils/format";

/** A headline number: label, value and an optional detail line. */
export function StatTile({ label, value, detail, icon }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl ring-1 ring-slate-600 bg-blue-950/30 backdrop-blur-xs px-5 py-4 min-w-0">
      <div className="flex items-center gap-2 text-sm text-white/60">
        {icon && (
          <span className="text-teal-300" aria-hidden="true">
            {icon}
          </span>
        )}
        <span>{label}</span>
      </div>
      <div className="text-3xl lg:text-4xl font-black text-white">{value ?? "—"}</div>
      {detail && <div className="text-sm text-white/60">{detail}</div>}
    </div>
  );
}

/**
 * A list of named counts with a bar each (one hue, largest first unless `keepOrder`).
 * Bars show each row's share of `total` (default: the sum of the rows).
 */
export function MeterList({ rows, total, keepOrder = false, emptyText = "Nothing to show.", label }) {
  const list = keepOrder ? rows : rows.slice().sort((a, b) => b.value - a.value);
  const sum = total ?? list.reduce((acc, r) => acc + (Number(r.value) || 0), 0);
  if (list.length === 0) return <p className="text-sm text-white/60">{emptyText}</p>;
  return (
    <ul className="flex flex-col gap-3" aria-label={label}>
      {list.map((row) => {
        const share = sum > 0 ? Math.max(0, Math.min(1, row.value / sum)) : 0;
        return (
          <li key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[10rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
            <span className="text-sm text-white/90 truncate" title={row.label}>
              {row.label}
            </span>
            <span className="col-span-2 sm:col-span-1 sm:order-none order-last h-2 rounded-full bg-teal-950/80 overflow-hidden">
              <span
                className="block h-full rounded-full bg-teal-400"
                style={{ width: `${share * 100}%` }}
              />
            </span>
            <span className="text-sm text-white/80 tabular-nums text-right whitespace-nowrap">
              <b className="text-white">{formatNumber(row.value)}</b>{" "}
              <span className="text-white/50">({formatPercent(row.value, sum)})</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const SEVERITY = {
  ok: { bar: "bg-teal-400", track: "bg-teal-950/80", icon: FiCheckCircle, text: "text-teal-200", label: "OK" },
  warning: { bar: "bg-amber-400", track: "bg-amber-950/70", icon: FiAlertTriangle, text: "text-amber-200", label: "Getting full" },
  critical: { bar: "bg-rose-500", track: "bg-rose-950/70", icon: FiAlertOctagon, text: "text-rose-200", label: "Almost full" },
};

/** A single ratio against a limit; turns amber at `warnAt` and red at `criticalAt`. */
export function Meter({ value, max, label, valueText, warnAt = 0.8, criticalAt = 0.9 }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const level = ratio >= criticalAt ? "critical" : ratio >= warnAt ? "warning" : "ok";
  const s = SEVERITY[level];
  const Icon = s.icon;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm text-white/90">{label}</span>
        <span className={`inline-flex items-center gap-1 text-xs font-black ${s.text}`}>
          <Icon aria-hidden="true" /> {s.label}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        className={`h-3 rounded-full overflow-hidden ${s.track}`}
      >
        <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <p className="text-sm text-white/70">{valueText}</p>
    </div>
  );
}

export const TABLE_CLASS = "w-full text-left text-sm border-collapse";
export const TH_CLASS =
  "px-3 py-2 text-xs uppercase tracking-wider font-black text-white/50 border-b border-slate-700 whitespace-nowrap";
export const TD_CLASS = "px-3 py-3 align-top border-b border-slate-800/80";
