import { useState } from "react";
import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import { formatDisplayDate } from "../utils/date";
import { isQualifyingDailyLog } from "../utils/weekly";
import WeeklyHistoryView from "./WeeklyHistoryView";

export type HistoryMode = "days" | "weeks";

interface DailyHistoryViewProps {
  logs: DailyLog[];
  weeklyReviews: WeeklyReview[];
  todayKey: string;
  hasPre2027Logs: boolean;
  mode?: HistoryMode;
  onModeChange?: (mode: HistoryMode) => void;
  onSelectDate: (date: string) => void;
  onSelectWeek: (weekKey: string) => void;
}

function getPreviewText(text: string): string {
  const singleLine = text.trim().replace(/\s+/g, " ");
  if (singleLine.length <= 120) return singleLine;
  return `${singleLine.slice(0, 120).trimEnd()}…`;
}

export default function DailyHistoryView({
  logs,
  weeklyReviews,
  todayKey,
  hasPre2027Logs,
  mode,
  onModeChange,
  onSelectDate,
  onSelectWeek,
}: DailyHistoryViewProps) {
  const [localMode, setLocalMode] = useState<HistoryMode>("days");
  const activeMode = mode ?? localMode;
  const setMode = (nextMode: HistoryMode) => {
    if (onModeChange) {
      onModeChange(nextMode);
    } else {
      setLocalMode(nextMode);
    }
  };

  const visibleLogs = logs.filter(isQualifyingDailyLog);

  return (
    <section className="daily-history-view">
      <div className="history-view-toggle-row">
        <div
          className="minimal-nav history-view-toggle"
          role="group"
          aria-label="History view"
        >
          <button
            type="button"
            onClick={() => setMode("days")}
            className={`nav-btn ${activeMode === "days" ? "nav-btn--active" : ""}`}
            aria-pressed={activeMode === "days"}
          >
            Days
          </button>
          <button
            type="button"
            onClick={() => setMode("weeks")}
            className={`nav-btn ${activeMode === "weeks" ? "nav-btn--active" : ""}`}
            aria-pressed={activeMode === "weeks"}
          >
            Weeks
          </button>
        </div>
      </div>

      {activeMode === "weeks" ? (
        <WeeklyHistoryView
          dailyLogs={logs}
          reviews={weeklyReviews}
          todayKey={todayKey}
          hasPre2027Logs={hasPre2027Logs}
          onSelectWeek={onSelectWeek}
        />
      ) : (
        <>
          <div className="daily-history-header">
            <h2 className="archive-title">DAILY HISTORY</h2>
            {visibleLogs.length > 0 && (
              <span className="archive-count">{visibleLogs.length}</span>
            )}
          </div>

          {visibleLogs.length === 0 ? (
            <div className="empty-archive-state">
              <p className="empty-title">No days logged yet.</p>
              <p className="empty-subtitle">
                Start with a small win or loss today.
              </p>
            </div>
          ) : (
            <div className="daily-history-list">
              {visibleLogs.map((log) => {
                const preview = getPreviewText(log.summary);
                const takeawayPreview = getPreviewText(log.takeaway);
                return (
                  <article
                    key={log.date}
                    className="daily-history-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectDate(log.date)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectDate(log.date);
                      }
                    }}
                    aria-label={`Open daily log for ${formatDisplayDate(log.date)}`}
                  >
                    <div className="daily-history-card-top">
                      <h3 className="daily-history-date">
                        {formatDisplayDate(log.date)}
                      </h3>
                      {log.status === "closed" && (
                        <span className="daily-history-closed">✓ Closed</span>
                      )}
                    </div>
                    <div className="daily-history-meta">
                      <span>
                        {log.wins.length}{" "}
                        {log.wins.length === 1 ? "win" : "wins"}
                      </span>
                      <span className="dump-card-divider">•</span>
                      <span>
                        {log.losses.length}{" "}
                        {log.losses.length === 1 ? "loss" : "losses"}
                      </span>
                    </div>
                    {preview && (
                      <p className="daily-history-preview">{preview}</p>
                    )}
                    {takeawayPreview && (
                      <p className="daily-history-preview daily-history-takeaway">
                        {preview
                          ? `Takeaway: ${takeawayPreview}`
                          : takeawayPreview}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
