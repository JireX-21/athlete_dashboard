import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDateRange } from "../utils";

interface WeekCalendarPickerProps {
  weekOffset: number;
  onWeekOffsetChange: (offset: number) => void;
  weekStart?: string;
  weekEnd?: string;
}

function getMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7; // Mon=0..Sun=6
  copy.setDate(copy.getDate() - diff);
  return copy;
}

function addDays(d: Date, n: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + n);
  return copy;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function WeekCalendarPicker({
  weekOffset,
  onWeekOffsetChange,
  weekStart,
  weekEnd,
}: WeekCalendarPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const currentMonday = useMemo(() => getMonday(today), [today]);
  const selectedMonday = useMemo(
    () => addDays(currentMonday, weekOffset * 7),
    [currentMonday, weekOffset]
  );

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(selectedMonday.getFullYear(), selectedMonday.getMonth(), 1)
  );

  // Sync displayed month whenever popover opens or weekOffset changes
  useEffect(() => {
    if (open) {
      setViewMonth(new Date(selectedMonday.getFullYear(), selectedMonday.getMonth(), 1));
    }
  }, [open, selectedMonday]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const monthLabel = viewMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Build full weeks (Mon..Sun) covering the entire displayed month
  const weeksInMonth = useMemo(() => {
    const firstOfMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const lastOfMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0);
    const gridStart = getMonday(firstOfMonth);
    const gridEnd = addDays(getMonday(lastOfMonth), 6);

    const rows: { monday: Date; offset: number; days: Date[] }[] = [];
    let cursor = gridStart;
    while (cursor <= gridEnd) {
      const days = Array.from({ length: 7 }, (_, i) => addDays(cursor, i));
      const diffDays = Math.round((cursor.getTime() - currentMonday.getTime()) / 86_400_000);
      const offset = Math.round(diffDays / 7);
      rows.push({ monday: cursor, offset, days });
      cursor = addDays(cursor, 7);
    }
    return rows;
  }, [viewMonth, currentMonday]);

  const isCurrentOrFutureMonth =
    viewMonth.getFullYear() > today.getFullYear() ||
    (viewMonth.getFullYear() === today.getFullYear() && viewMonth.getMonth() >= today.getMonth());

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      {weekOffset !== 0 && (
        <button
          onClick={() => onWeekOffsetChange(0)}
          className="flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>This Week</span>
        </button>
      )}

      <div className="flex items-center rounded-xl bg-[#071326]/90 border border-sky-400/20 px-1 py-0.5">
        <button
          onClick={() => onWeekOffsetChange(Math.max(-52, weekOffset - 1))}
          disabled={weekOffset <= -52}
          className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          aria-label="Previous week"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer min-w-[156px] justify-center ${
            open
              ? "bg-sky-500/20 text-white"
              : "text-sky-100 hover:bg-sky-500/15 hover:text-white"
          }`}
          title="Open full-month calendar"
        >
          <CalendarDays className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>
            {weekStart && weekEnd
              ? formatDateRange(weekStart, weekEnd)
              : weekOffset === 0
              ? "Current Week"
              : `${weekOffset}w`}
          </span>
        </button>

        <button
          onClick={() => onWeekOffsetChange(Math.min(0, weekOffset + 1))}
          disabled={weekOffset >= 0}
          className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          aria-label="Next week"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Full-Month Calendar Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-label="Select week from month calendar"
            className="absolute right-0 top-full mt-2.5 z-50 w-[320px] rounded-2xl bg-[#071326]/95 backdrop-blur-xl border border-sky-400/30 p-4 shadow-[0_20px_50px_rgba(2,8,23,0.85)]"
          >
            {/* Month Header */}
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                }
                className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-sm font-bold text-white tracking-tight">
                {monthLabel}
              </span>

              <button
                type="button"
                disabled={isCurrentOrFutureMonth}
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                }
                className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday Labels */}
            <div className="grid grid-cols-7 gap-1 mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-sky-300/60">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            {/* Week Rows */}
            <div className="space-y-1">
              {weeksInMonth.map((week) => {
                const isSelected = week.offset === weekOffset;
                const isDisabled = week.offset > 0 || week.offset < -52;

                return (
                  <button
                    key={week.monday.toISOString()}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      onWeekOffsetChange(week.offset);
                      setOpen(false);
                    }}
                    className={`w-full grid grid-cols-7 gap-1 rounded-xl px-1 py-1 transition-all border ${
                      isDisabled
                        ? "opacity-25 cursor-not-allowed border-transparent"
                        : isSelected
                        ? "bg-gradient-to-r from-sky-500/30 to-blue-600/35 border-sky-400/50 shadow-[0_0_14px_rgba(14,165,233,0.25)] cursor-pointer"
                        : "border-transparent hover:bg-sky-500/15 hover:border-sky-400/25 cursor-pointer"
                    }`}
                  >
                    {week.days.map((d) => {
                      const inMonth = d.getMonth() === viewMonth.getMonth();
                      const isToday = sameDay(d, today);

                      return (
                        <div
                          key={d.toISOString()}
                          className={`relative flex h-8 items-center justify-center rounded-lg text-xs font-mono tabular-nums ${
                            isToday
                              ? "font-extrabold text-cyan-300"
                              : isSelected
                              ? "font-bold text-white"
                              : inMonth
                              ? "font-medium text-sky-100"
                              : "text-sky-200/35"
                          }`}
                        >
                          {d.getDate()}
                          {isToday && (
                            <span className="absolute bottom-1 h-1 w-1 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
                          )}
                        </div>
                      );
                    })}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-3 pt-2.5 border-t border-sky-400/15 flex items-center justify-between text-[11px]">
              <span className="text-sky-200/55">Click any week row to load</span>
              <button
                type="button"
                onClick={() => {
                  onWeekOffsetChange(0);
                  setOpen(false);
                }}
                className="font-semibold text-sky-300 hover:text-white transition-colors cursor-pointer"
              >
                Jump to Today
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
