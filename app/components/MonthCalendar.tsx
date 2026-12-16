"use client";

import { useEffect, useRef, useState } from "react";
import { loadMonth } from "@/app/actions";
import { isWeekend, monthGrid, prettyMonth, shiftMonth } from "@/lib/time";
import { ChevronLeft, ChevronRight, XIcon } from "./Icons";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month view: every day with its lunch count. Tap a day to open it. */
export default function MonthCalendar({
  date,
  today,
  selectedCount,
  onPick,
  onClose,
}: {
  date: string;
  today: string;
  selectedCount: number;
  onPick: (d: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(date.slice(0, 7));
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const cache = useRef(new Map<string, Record<string, number>>());

  useEffect(() => {
    let live = true;
    const hit = cache.current.get(month);
    setCounts(hit ?? null);
    loadMonth(month)
      .then((c) => {
        cache.current.set(month, c);
        if (live) setCounts(c);
      })
      .catch(() => live && !hit && setCounts({}));
    return () => {
      live = false;
    };
  }, [month]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const days = monthGrid(month);
  const inMonth = (d: string) => d.slice(0, 7) === month;
  const countOf = (d: string) => (d === date ? selectedCount : (counts?.[d] ?? 0));
  const monthDays = days.filter(inMonth);
  const total = monthDays.reduce((a, d) => a + countOf(d), 0);
  const ordered = monthDays.filter((d) => countOf(d) > 0).length;
  const busiest = Math.max(1, ...monthDays.map(countOf));

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="cal" role="dialog" aria-modal="true" aria-labelledby="cal-title" onClick={(e) => e.stopPropagation()}>
        <div className="cal-head">
          <button type="button" className="nav-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
            <ChevronLeft size={20} />
          </button>
          <div className="cal-title-wrap">
            <h2 id="cal-title" className="cal-title">
              {prettyMonth(month)}
            </h2>
            <p className="cal-sum num">{counts ? `${total} lunches on ${ordered} ${ordered === 1 ? "day" : "days"}` : "Loading..."}</p>
          </div>
          <button type="button" className="nav-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
            <ChevronRight size={20} />
          </button>
          <button type="button" className="icon-btn cal-close" onClick={onClose} aria-label="Close calendar" autoFocus>
            <XIcon size={18} />
          </button>
        </div>

        <div className="cal-grid" role="grid" aria-busy={!counts}>
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-wd" role="columnheader">
              {w}
            </span>
          ))}
          {days.map((d) => {
            const n = countOf(d);
            const cls = [
              "cal-day",
              !inMonth(d) && "is-out",
              isWeekend(d) && "is-weekend",
              d === today && "is-today",
              d === date && "is-selected",
              n > 0 && "has",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={d}
                type="button"
                role="gridcell"
                className={cls}
                style={n > 0 ? ({ "--heat": String(0.35 + 0.65 * (n / busiest)) } as React.CSSProperties) : undefined}
                onClick={() => onPick(d)}
                aria-label={`${d}, ${n} lunches`}
                aria-selected={d === date}
              >
                <span className="cal-num">{Number(d.slice(8))}</span>
                <span className="cal-count num">{n > 0 ? n : ""}</span>
              </button>
            );
          })}
        </div>

        <div className="cal-foot">
          <span className="cal-key">
            <span className="cal-key-dot" aria-hidden /> lunches that day
          </span>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              if (today.slice(0, 7) !== month) setMonth(today.slice(0, 7));
              else onPick(today);
            }}
          >
            {today.slice(0, 7) !== month ? "This month" : "Go to today"}
          </button>
        </div>
      </div>
    </div>
  );
}
