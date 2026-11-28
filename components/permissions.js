import React, { useId } from "react";
import { FiStar } from "react-icons/fi";
import { Badge } from "./ui";
import { Checkbox, SELECT_CLASS } from "./forms";
import {
  PERMISSIONS,
  PRESETS,
  canGrantAll,
  normalizePermissions,
  presetFor,
  presetLabel,
} from "../utils/permissions";

const PRESET_TONES = {
  owner: "amber",
  manager: "violet",
  collaborator: "sky",
  editor: "teal",
  viewer: "slate",
  custom: "lime",
};

export function PresetBadge({ preset, className = "" }) {
  return (
    <Badge tone={PRESET_TONES[preset] || "lime"} className={className}>
      {preset === "owner" && <FiStar aria-hidden="true" />}
      {presetLabel(preset)}
    </Badge>
  );
}

/** The permissions as small labels, e.g. for a custom member. */
export function PermissionList({ permissions, className = "" }) {
  const set = new Set(normalizePermissions(permissions));
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`} aria-label="Permissions">
      {PERMISSIONS.filter((p) => set.has(p.key)).map((p) => (
        <li
          key={p.key}
          className="px-1.5 py-0.5 rounded-sm text-[11px] font-bold text-white/70 bg-slate-700/60"
        >
          {p.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * A preset <select>. Presets with permissions the user may not grant are disabled;
 * "Custom" appears when the current permissions match no preset. `onChange` only reports
 * the choice: callers decide when to save, so arrowing through the list grants nothing.
 */
export function PresetSelect({
  value,
  onChange,
  grantable,
  disabled,
  label,
  hideLabel = false,
  selectRef,
  describedBy,
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-bold text-white/70"}>
        {label}
      </label>
      <select
        id={id}
        ref={selectRef}
        className={`${SELECT_CLASS} h-10 text-sm`}
        value={value}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
      >
        {PRESETS.map((preset) => {
          const allowed = canGrantAll(grantable, preset.permissions);
          return (
            <option key={preset.key} value={preset.key} disabled={!allowed}>
              {preset.label}
              {allowed ? "" : " (you cannot grant this)"}
            </option>
          );
        })}
        {value === "custom" && (
          <option value="custom" disabled>
            Custom
          </option>
        )}
      </select>
    </div>
  );
}

/** One checkbox per permission. "view" is always on; ungrantable ones are read-only. */
export function PermissionEditor({ value, onChange, grantable, disabled, legend }) {
  const current = new Set(normalizePermissions(value));
  const allowed = new Set(grantable);
  const toggle = (key, checked) => {
    const next = new Set(current);
    if (checked) next.add(key);
    else next.delete(key);
    onChange(normalizePermissions([...next]));
  };
  return (
    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="text-sm font-bold text-white/70 mb-2">{legend}</legend>
      {PERMISSIONS.map((p) => (
        <Checkbox
          key={p.key}
          label={p.label}
          description={
            p.key === "view"
              ? "Every member can view the project."
              : !allowed.has(p.key)
                ? `${p.description} (You do not have this permission, so you cannot grant it.)`
                : p.description
          }
          checked={current.has(p.key)}
          disabled={disabled || p.key === "view" || !allowed.has(p.key)}
          onChange={(e) => toggle(p.key, e.target.checked)}
        />
      ))}
    </fieldset>
  );
}

export { presetFor };
