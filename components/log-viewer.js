import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FiAlertOctagon,
  FiArrowDown,
  FiArrowUp,
  FiChevronDown,
  FiChevronUp,
  FiCopy,
  FiDownload,
  FiTrash2,
} from "react-icons/fi";
import Button from "./button";
import { Checkbox, INPUT_CLASS } from "./forms";
import { Notice } from "./ui";
import { formatDateTime, formatNumber, formatTime, plural } from "../utils/format";
import { LEVELS, LEVEL_STYLES, levelOf } from "../utils/logs";
import { showError, showSuccess } from "../utils/verify";

const ROW_HEIGHT = 22;
const OVERSCAN = 30;

function Highlighted({ text, needle, current }) {
  if (!needle) return text;
  const lower = text.toLowerCase();
  const parts = [];
  let from = 0;
  let at = lower.indexOf(needle, from);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} data-current={current ? "true" : undefined}>
        {text.slice(at, at + needle.length)}
      </mark>
    );
    from = at + needle.length;
    at = lower.indexOf(needle, from);
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

/**
 * Scrolls the list sideways so the current match of the focused row is visible (centred,
 * clear of the sticky line-number column), or back to the start of the line when the row
 * has no match (e.g. a jump to an error).
 */
function revealHorizontally(el, row) {
  const mark = row.querySelector("mark[data-current]");
  if (!mark) {
    el.scrollLeft = 0;
    return;
  }
  const box = el.getBoundingClientRect();
  const gutter = row.firstElementChild ? row.firstElementChild.getBoundingClientRect().width : 0;
  const m = mark.getBoundingClientRect();
  const left = box.left + gutter;
  const right = box.left + el.clientWidth;
  if (m.left >= left && m.right <= right) return;
  el.scrollLeft += m.left + m.width / 2 - (left + (right - left) / 2);
}

/** Only the rows in view are rendered, so logs with 20,000 lines stay fast. */
function VirtualLines({ rows, focus, focusKey, renderRow, label }) {
  const ref = useRef(null);
  const reveal = useRef(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setViewport(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Bring the focused row (search match, error) into view.
  useEffect(() => {
    const el = ref.current;
    if (!el || focus === null || focus === undefined) return;
    const top = focus * ROW_HEIGHT;
    if (top < el.scrollTop || top + ROW_HEIGHT > el.scrollTop + el.clientHeight) {
      el.scrollTo({ top: Math.max(0, top - el.clientHeight / 3) });
    }
    reveal.current = true;
  }, [focus, focusKey]);

  // Then sideways, once the row is rendered (after a long vertical jump that is the next
  // render): on phones only a few characters of each line fit next to the fixed columns.
  useEffect(() => {
    const el = ref.current;
    if (!reveal.current || !el) return;
    const row = el.querySelector("[data-focus-row]");
    if (!row) return;
    reveal.current = false;
    revealHorizontally(el, row);
  });

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(rows.length, Math.ceil((scrollTop + viewport) / ROW_HEIGHT) + OVERSCAN);

  return (
    <div
      ref={ref}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      tabIndex={0}
      role="region"
      aria-label={label}
      className="h-[65vh] min-h-80 overflow-auto rounded-lg bg-slate-950/70 ring-1 ring-slate-700 font-mono text-xs sm:text-[13px] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
    >
      <div style={{ height: rows.length * ROW_HEIGHT, position: "relative", minWidth: "100%" }} className="w-max">
        <div style={{ transform: `translateY(${start * ROW_HEIGHT}px)` }}>
          {rows.slice(start, end).map((row, i) => renderRow(row, start + i))}
        </div>
      </div>
    </div>
  );
}

/**
 * The lines of one log: level filter, search with highlighting and match navigation,
 * jumping between errors, copy, raw download and delete.
 */
export default function LogViewer({ lines, truncated, onDownload, onDelete, downloading }) {
  const [shownLevels, setShownLevels] = useState(() => new Set(LEVELS));
  const [query, setQuery] = useState("");
  const [onlyMatches, setOnlyMatches] = useState(false);
  const [focus, setFocus] = useState(null); // index into `rows`
  const [focusKey, setFocusKey] = useState(0);
  const [jumpedTo, setJumpedTo] = useState("match"); // what the last jump looked for: "match" | "error"
  const needle = query.trim().toLowerCase();

  const counts = useMemo(() => {
    const c = { error: 0, warn: 0, info: 0, debug: 0 };
    lines.forEach((line) => {
      c[levelOf(line)] += 1;
    });
    return c;
  }, [lines]);

  // Lines that pass the level filter, with their original line number.
  const leveled = useMemo(
    () =>
      lines
        .map((line, index) => ({ line, number: index + 1, level: levelOf(line) }))
        .filter((row) => shownLevels.has(row.level)),
    [lines, shownLevels]
  );

  const matchesOf = (list, text) =>
    text
      ? list.reduce((acc, row, i) => {
          if ((row.line.text || "").toLowerCase().includes(text)) acc.push(i);
          return acc;
        }, [])
      : [];

  const rows = useMemo(
    () => (onlyMatches && needle ? leveled.filter((row) => (row.line.text || "").toLowerCase().includes(needle)) : leveled),
    [leveled, onlyMatches, needle]
  );
  const matches = useMemo(() => matchesOf(rows, needle), [rows, needle]);
  const errors = useMemo(
    () => rows.reduce((acc, row, i) => (row.level === "error" ? (acc.push(i), acc) : acc), []),
    [rows]
  );

  const jump = (index, kind) => {
    setFocus(index);
    setFocusKey((k) => k + 1);
    setJumpedTo(kind);
  };

  const step = (list, direction, kind) => {
    if (list.length === 0) return;
    const current = focus ?? (direction > 0 ? -1 : rows.length);
    const next =
      direction > 0 ? list.find((i) => i > current) ?? list[0] : [...list].reverse().find((i) => i < current) ?? list[list.length - 1];
    jump(next, kind);
  };

  const onSearch = (value) => {
    setQuery(value);
    const text = value.trim().toLowerCase();
    const base = onlyMatches && text ? leveled.filter((row) => (row.line.text || "").toLowerCase().includes(text)) : leveled;
    const found = matchesOf(base, text);
    if (found.length) jump(found[0], "match");
    else setFocus(null);
  };

  const toggleLevel = (level, on) => {
    setShownLevels((prev) => {
      const next = new Set(prev);
      if (on) next.add(level);
      else next.delete(level);
      return next;
    });
    setFocus(null);
  };

  const copy = async () => {
    const text = rows
      .map((row) => [row.line.ts || "", LEVEL_STYLES[row.level].label, row.line.text || ""].join("\t"))
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showSuccess(`Copied ${plural(rows.length, "line")}.`);
    } catch {
      showError("Could not copy to the clipboard. Use the download instead.");
    }
  };

  const matchPosition = focus !== null ? matches.indexOf(focus) : -1;
  const errorPosition = focus !== null ? errors.indexOf(focus) : -1;
  const current = focus !== null ? rows[focus] : null;
  const where = current ? `line ${formatNumber(current.number)}` : "";
  const snippet = current ? (current.line.text || "").trim().slice(0, 120) : "";

  const searchStatus = needle
    ? matches.length
      ? matchPosition >= 0
        ? `${formatNumber(matchPosition + 1)} of ${plural(matches.length, "matching line")} · ${where}`
        : plural(matches.length, "matching line")
      : "No matches"
    : "Enter: next match · Shift+Enter: previous match";
  const errorStatus = errorPosition >= 0 ? `Error ${formatNumber(errorPosition + 1)} of ${formatNumber(errors.length)} · ${where}` : "";

  // One live region for both kinds of jumps, with the line number and text of the line
  // jumped to: the highlighted row itself is not reachable for screen readers.
  let announcement = "";
  if (current && jumpedTo === "error" && errorPosition >= 0) {
    announcement = `Error ${errorPosition + 1} of ${errors.length}, ${where}: ${snippet}`;
  } else if (needle && current && matchPosition >= 0) {
    announcement = `Match ${matchPosition + 1} of ${matches.length}, ${where}: ${snippet}`;
  } else if (needle) {
    announcement = matches.length ? plural(matches.length, "matching line") : "No matches";
  }
  const navButton =
    "inline-flex items-center justify-center size-9 rounded-md ring-1 ring-slate-600 text-white/80 hover:bg-slate-600/50 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400";

  const renderRow = (row, index) => {
    const style = LEVEL_STYLES[row.level];
    const isFocus = index === focus;
    return (
      <div
        key={row.number}
        style={{ height: ROW_HEIGHT }}
        data-focus-row={isFocus ? "true" : undefined}
        aria-current={isFocus ? "true" : undefined}
        className={`flex items-center gap-3 pr-4 whitespace-pre ${style.row} ${isFocus ? "bg-teal-500/20 shadow-[inset_3px_0_0_0_rgb(45_212_191)]" : ""}`}
      >
        <span className="sticky left-0 w-14 shrink-0 text-right pr-2 text-slate-500 bg-slate-950/90 select-none">
          {row.number}
        </span>
        {/* Phones leave the time out, so more of the message fits next to the fixed columns. */}
        <span
          className="hidden sm:block w-24 shrink-0 text-slate-400"
          title={row.line.ts ? formatDateTime(row.line.ts) : "No timestamp"}
        >
          {row.line.ts ? formatTime(row.line.ts) : ""}
        </span>
        <span className={`w-12 shrink-0 font-bold ${style.text}`}>{style.label}</span>
        <span className={row.level === "error" ? "text-rose-100" : row.level === "debug" ? "text-slate-400" : "text-slate-100"}>
          <Highlighted text={row.line.text || ""} needle={needle} current={isFocus} />
        </span>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {truncated && (
        <Notice tone="warning">
          <p>
            Only the first {formatNumber(lines.length)} lines are shown. Download the raw log for
            everything.
          </p>
        </Notice>
      )}

      <div className="flex flex-col gap-4 rounded-lg ring-1 ring-slate-600 bg-slate-900/50 p-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1 flex flex-col gap-1.5 min-w-0">
            <label htmlFor="log-search" className="text-xs font-bold text-white/60">
              Search in this log
            </label>
            <div className="flex items-center gap-2">
              <input
                id="log-search"
                type="search"
                value={query}
                onChange={(e) => onSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    step(matches, e.shiftKey ? -1 : 1, "match");
                  }
                }}
                className={`${INPUT_CLASS} h-9 text-sm`}
                placeholder="Find text"
                aria-describedby="log-search-status"
              />
              <button type="button" className={navButton} onClick={() => step(matches, -1, "match")} disabled={!matches.length} aria-label="Previous match">
                <FiChevronUp aria-hidden="true" />
              </button>
              <button type="button" className={navButton} onClick={() => step(matches, 1, "match")} disabled={!matches.length} aria-label="Next match">
                <FiChevronDown aria-hidden="true" />
              </button>
            </div>
            {/* The keyboard hint while the field is empty, then the match count. */}
            <p id="log-search-status" className={`text-xs min-h-4 ${needle ? "text-white/60" : "text-white/50"}`}>
              {searchStatus}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-sm text-rose-200">
              <FiAlertOctagon aria-hidden="true" /> {plural(errors.length, "error")}
            </span>
            <button type="button" className={navButton} onClick={() => step(errors, -1, "error")} disabled={!errors.length} aria-label="Previous error">
              <FiArrowUp aria-hidden="true" />
            </button>
            <button type="button" className={navButton} onClick={() => step(errors, 1, "error")} disabled={!errors.length} aria-label="Next error">
              <FiArrowDown aria-hidden="true" />
            </button>
            <span className="text-xs text-white/50 min-w-16">{errorStatus}</span>
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <legend className="sr-only">Show levels</legend>
            {LEVELS.map((level) => (
              <Checkbox
                key={level}
                label={`${LEVEL_STYLES[level].label} (${formatNumber(counts[level])})`}
                checked={shownLevels.has(level)}
                onChange={(e) => toggleLevel(level, e.target.checked)}
              />
            ))}
            <Checkbox
              label="Only matching lines"
              checked={onlyMatches}
              disabled={!needle}
              onChange={(e) => {
                setOnlyMatches(e.target.checked);
                setFocus(null);
              }}
            />
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={copy} disabled={!rows.length}>
              <FiCopy aria-hidden="true" /> Copy {rows.length === lines.length ? "all" : "shown"}
            </Button>
            <Button size="sm" variant="ghost" onClick={onDownload} loading={downloading}>
              <FiDownload aria-hidden="true" /> Raw log
            </Button>
            <Button size="sm" variant="danger-outline" onClick={onDelete}>
              <FiTrash2 aria-hidden="true" /> Delete
            </Button>
          </div>
        </div>
      </div>

      <p className="text-xs text-white/50">
        Showing {formatNumber(rows.length)} of {plural(lines.length, "line")}.{" "}
        <span className="hidden sm:inline">Times are in your time zone.</span>
        <span className="sm:hidden">The time of each line is shown on wider screens.</span>
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-white/60 py-10 text-center">No lines to show with these filters.</p>
      ) : (
        <VirtualLines rows={rows} focus={focus} focusKey={focusKey} renderRow={renderRow} label="Log lines" />
      )}
    </div>
  );
}
