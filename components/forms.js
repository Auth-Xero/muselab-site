import React, { useId } from "react";

export const INPUT_CLASS =
  "w-full h-11 px-4 text-base ring-1 ring-slate-600 bg-slate-700/40 rounded-lg text-white placeholder:text-slate-400 hover:bg-slate-600/60 focus:bg-slate-600/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-300 ease-in-out disabled:cursor-not-allowed disabled:bg-slate-800/40 disabled:text-white/50 aria-invalid:ring-rose-400";

export const SELECT_CLASS =
  "w-full h-11 pl-3 pr-8 text-base ring-1 ring-slate-600 bg-slate-800/70 rounded-lg text-white hover:bg-slate-700/70 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 duration-300 ease-in-out disabled:cursor-not-allowed disabled:opacity-50";

const LABEL_CLASS = "text-sm font-bold text-white/70";

/** A labelled input. Extra props go to the <input>. */
export function TextField({ label, hint, error, id, className = "", inputClassName = "", ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className={LABEL_CLASS}>
        {label}
      </label>
      <input
        id={inputId}
        className={`${INPUT_CLASS} ${inputClassName}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-xs text-white/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-rose-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** A labelled <select>. `options` are {value, label, disabled}. */
export function SelectField({ label, hint, id, options, className = "", ...props }) {
  const autoId = useId();
  const selectId = id || autoId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={selectId} className={LABEL_CLASS}>
        {label}
      </label>
      <select id={selectId} className={SELECT_CLASS} aria-describedby={hintId} {...props}>
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={hintId} className="text-xs text-white/50">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A checkbox with a label and an optional description. */
export function Checkbox({ label, description, id, className = "", ...props }) {
  const autoId = useId();
  const boxId = id || autoId;
  const descId = description ? `${boxId}-desc` : undefined;
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <input
        id={boxId}
        type="checkbox"
        className="mt-1 size-4 shrink-0 accent-teal-500 rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
        aria-describedby={descId}
        {...props}
      />
      <div className="flex flex-col">
        <label
          htmlFor={boxId}
          className={`text-sm font-bold ${props.disabled ? "text-white/40" : "text-white/90"}`}
        >
          {label}
        </label>
        {description && (
          <span id={descId} className="text-xs text-white/50">
            {description}
          </span>
        )}
      </div>
    </div>
  );
}
