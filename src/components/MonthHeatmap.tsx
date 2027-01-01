import { useMemo, useState } from "react";
import type { DailyLog } from "../types/dailyLog";
import { formatDisplayDate } from "../utils/date";
import {
  formatMonthLabel,
  getDailyActivityLevel,
  getMonthGrid,
  shiftMonthKey,
} from "../utils/history";

interface MonthHeatmapProps {
  logs: DailyLog[];
  todayKey: string;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getCellActivityLabel(log: DailyLog | undefined): string {
  if (!log) return "No entries";
  const hasEntry =
    log.wins.length > 0 ||
    log.losses.length > 0 ||
    log.summary.trim().length > 0 ||
    log.takeaway.trim().length > 0;
  if (!hasEntry) return "No entries";
  const parts = [
    `${log.wins.length} ${log.wins.length === 1 ? "win" : "wins"}`,
    `${log.losses.length} ${log.losses.length === 1 ? "loss" : "losses"}`,
  ];
  if (log.summary.trim()) parts.push("with summary");
  if (log.takeaway.trim()) parts.push("with takeaway");
  return parts.join(", ");
}

export default function MonthHeatmap({
  logs,
  todayKey,
  onSelectDate,
}: MonthHeatmapProps) {
  const currentMonthKey = todayKey.slice(0, 7);
  const [monthKey, setMonthKey] = useState(currentMonthKey);

  const logsByDate = useMemo(
    () => new Map(logs.map((log) => [log.date, log])),
    [logs]
  );
  const cells = useMemo(() => getMonthGrid(monthKey), [monthKey]);
  const canGoNext = monthKey < currentMonthKey;

  return (
    <section className="month-heatmap" aria-label="Monthly activity">
      <div className="month-heatmap-header">
        <h3 className="month-heatmap-title">{formatMonthLabel(monthKey)}</h3>
        <div className="month-heatmap-nav">
          <button
            type="button"
            className="month-heatmap-nav-btn"
            onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
            aria-label="Previous month"
          >
            {"<"}
          </button>
          <button
            type="button"
            className="month-heatmap-nav-btn"
            onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
            disabled={!canGoNext}
            aria-label="Next month"
          >
            {">"}
          </button>
        </div>
      </div>

      <div className="month-heatmap-weekdays" aria-hidden="true">
        {WEEKDAY_LABELS.map((day) => (
          <span key={day} className="month-heatmap-weekday">
            {day.charAt(0)}
          </span>
        ))}
      </div>

      <div className="month-heatmap-grid">
        {cells.map((dateKey, index) => {
          if (!dateKey) {
            return (
              <span
                key={`empty-${index}`}
                className="heatmap-cell heatmap-cell--empty"
                aria-hidden="true"
              />
            );
          }

          const log = logsByDate.get(dateKey);
          const level = log ? getDailyActivityLevel(log) : 0;
          const isToday = dateKey === todayKey;
          const isFuture = dateKey > todayKey;

          return (
            <button
              key={dateKey}
              type="button"
              className={`heatmap-cell heatmap-cell--level-${level} ${
                isToday ? "heatmap-cell--today" : ""
              } ${isFuture ? "heatmap-cell--future" : ""}`}
              disabled={isFuture}
              onClick={() => onSelectDate(dateKey)}
              aria-label={`${formatDisplayDate(dateKey)}${
                isToday ? " (today)" : ""
              }${isFuture ? ", upcoming" : ""}. ${getCellActivityLabel(log)}`}
              aria-current={isToday ? "date" : undefined}
            >
              {Number(dateKey.slice(8, 10))}
            </button>
          );
        })}
      </div>

      <div className="month-heatmap-legend" aria-hidden="true">
        <span className="month-heatmap-legend-label">Less</span>
        {[0, 1, 2, 3].map((level) => (
          <span
            key={level}
            className={`heatmap-legend-swatch heatmap-cell--level-${level}`}
          />
        ))}
        <span className="month-heatmap-legend-label">More</span>
      </div>
    </section>
  );
}
