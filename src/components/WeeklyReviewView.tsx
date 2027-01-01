import { useState } from "react";
import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import type { WeeklySaveState } from "../hooks/useWeeklyReviews";
import {
  formatShortDateLabel,
  formatWeekRange,
  getPreviousISOWeekKey,
  isBackupStale,
  shiftISOWeekKey,
} from "../utils/date";
import { getWeekLogs, getWeekStats } from "../utils/weekly";

interface WeeklyReviewViewProps {
  weekKey: string;
  review: WeeklyReview | null;
  loading: boolean;
  loadError: string | null;
  saveState: WeeklySaveState;
  dailyLogs: DailyLog[];
  currentWeekKey: string;
  hasPre2027Logs: boolean;
  lastBackupAt: string | null;
  backLabel: string;
  onBack: () => void;
  onNavigateWeek: (weekKey: string) => void;
  onUpdateBestThing: (text: string) => void;
  onUpdateReflection: (text: string) => void;
  onUpdateNextWeekFocus: (text: string) => void;
  onCrownWin: (win: { id: string; text: string; date: string }) => void;
  onClearCrown: () => void;
  onToggleClosed: () => void;
  onExportBackup: () => Promise<void>;
}

function getSummarySnippet(summary: string): string {
  const singleLine = summary.trim().replace(/\s+/g, " ");
  if (singleLine.length <= 140) return singleLine;
  return `${singleLine.slice(0, 140).trimEnd()}…`;
}

function formatCount(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default function WeeklyReviewView({
  weekKey,
  review,
  loading,
  loadError,
  saveState,
  dailyLogs,
  currentWeekKey,
  hasPre2027Logs,
  lastBackupAt,
  backLabel,
  onBack,
  onNavigateWeek,
  onUpdateBestThing,
  onUpdateReflection,
  onUpdateNextWeekFocus,
  onCrownWin,
  onClearCrown,
  onToggleClosed,
  onExportBackup,
}: WeeklyReviewViewProps) {
  const [dismissedNudgeWeeks, setDismissedNudgeWeeks] = useState<Set<string>>(
    () => new Set()
  );
  const [isExporting, setIsExporting] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);

  if (!review) {
    return (
      <article className="daily-log-view weekly-review-view">
        <div className="weekly-header-top">
          <button type="button" className="weekly-back-btn" onClick={onBack}>
            {backLabel}
          </button>
        </div>
        <div className="loading-state" role={loadError ? "alert" : "status"}>
          {loading
            ? "Loading this week…"
            : (loadError ?? "Could not open this week.")}
        </div>
      </article>
    );
  }

  const range = formatWeekRange(weekKey, hasPre2027Logs);
  const weekLogs = getWeekLogs(dailyLogs, weekKey);
  const stats = getWeekStats(dailyLogs, weekKey);
  const previousWeekKey = getPreviousISOWeekKey(weekKey);
  const nextWeekKey = shiftISOWeekKey(weekKey, 1);
  const canGoNext = nextWeekKey <= currentWeekKey;
  const linkedDateLabel =
    review.sourceWinDate !== null
      ? formatShortDateLabel(review.sourceWinDate)
      : null;
  const showBackupNudge =
    review.status === "closed" &&
    isBackupStale(lastBackupAt, new Date(), 7) &&
    !dismissedNudgeWeeks.has(weekKey);

  const handleExportBackup = async () => {
    try {
      setIsExporting(true);
      setBackupError(null);
      await onExportBackup();
    } catch {
      setBackupError("Backup export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <article className="daily-log-view weekly-review-view">
      <header className="weekly-header">
        <div className="weekly-header-top">
          <button type="button" className="weekly-back-btn" onClick={onBack}>
            {backLabel}
          </button>
          <div className="weekly-header-nav">
            <button
              type="button"
              className="daily-nav-btn"
              onClick={() => onNavigateWeek(previousWeekKey)}
              aria-label="Previous week"
            >
              {"<"}
            </button>
            <button
              type="button"
              className="daily-nav-btn"
              onClick={() => onNavigateWeek(nextWeekKey)}
              aria-label="Next week"
              disabled={!canGoNext}
            >
              {">"}
            </button>
          </div>
        </div>

        <div className="weekly-title-wrap">
          <h2 className="weekly-title">{range.title}</h2>
          <p className="weekly-range">{range.rangeLabel}</p>
        </div>

        <p className="weekly-stats-line">
          {formatCount(stats.days, "day", "days")} logged ·{" "}
          {formatCount(stats.wins, "win", "wins")} ·{" "}
          {formatCount(stats.losses, "loss", "losses")}
        </p>
      </header>

      <section className="weekly-section">
        <div className="weekly-section-head">
          <h3 className="weekly-section-title">Week Rollup</h3>
        </div>

        {weekLogs.length === 0 ? (
          <p className="weekly-rollup-empty">
            No daily entries logged this week yet.
          </p>
        ) : (
          <div className="weekly-day-list">
            {weekLogs.map((log) => {
              const summarySnippet = getSummarySnippet(log.summary);
              const takeaway = log.takeaway.trim();
              return (
                <div key={log.date} className="weekly-day-card">
                  <div className="weekly-day-header">
                    <h4 className="weekly-day-label">
                      {formatShortDateLabel(log.date)}
                    </h4>
                    {log.status === "closed" && (
                      <span className="weekly-day-closed">Closed</span>
                    )}
                  </div>

                  {log.wins.length > 0 && (
                    <ul className="weekly-day-wins">
                      {log.wins.map((win) => {
                        const isCrowned =
                          review.sourceWinId === win.id &&
                          review.sourceWinDate === log.date;
                        return (
                          <li key={win.id}>
                            <button
                              type="button"
                              className={`weekly-win-btn ${
                                isCrowned ? "weekly-win-btn--crowned" : ""
                              }`}
                              onClick={() => {
                                if (isCrowned) {
                                  onClearCrown();
                                } else {
                                  onCrownWin({
                                    id: win.id,
                                    text: win.text,
                                    date: log.date,
                                  });
                                }
                              }}
                              aria-pressed={isCrowned}
                            >
                              <span className="weekly-win-text">
                                {win.text}
                              </span>
                              {isCrowned && (
                                <span className="weekly-win-badge">
                                  Crowned ✓
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {log.losses.length > 0 && (
                    <ul className="weekly-day-losses">
                      {log.losses.map((loss) => (
                        <li key={loss.id} className="weekly-loss-item">
                          {loss.text}
                        </li>
                      ))}
                    </ul>
                  )}

                  {summarySnippet && (
                    <p className="weekly-day-summary">{summarySnippet}</p>
                  )}

                  {takeaway && (
                    <p className="weekly-day-takeaway">{takeaway}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="weekly-section">
        <div className="weekly-section-head">
          <h3 className="weekly-section-title">
            One Best Thing of the Week
          </h3>
          {linkedDateLabel && (
            <div className="weekly-best-link">
              <span className="weekly-link-tag">
                From {linkedDateLabel}
              </span>
              <button
                type="button"
                className="weekly-clear-link"
                onClick={onClearCrown}
              >
                Clear link
              </button>
            </div>
          )}
        </div>
        <textarea
          value={review.bestThing}
          onChange={(e) => onUpdateBestThing(e.target.value)}
          placeholder="The moment, win, or small thing that defined the week..."
          rows={2}
          className="weekly-best-input"
          aria-label="One best thing of the week"
        />
      </section>

      <section className="weekly-section">
        <h3 className="weekly-section-title">Optional Closing Lines</h3>

        <div className="weekly-field">
          <label className="weekly-field-label" htmlFor="weekly-reflection">
            Reflection
          </label>
          <textarea
            id="weekly-reflection"
            value={review.reflection}
            onChange={(e) => onUpdateReflection(e.target.value)}
            placeholder="A short takeaway from the week..."
            rows={2}
            className="weekly-textarea"
          />
        </div>

        <div className="weekly-field">
          <label className="weekly-field-label" htmlFor="weekly-next-focus">
            Next week focus
          </label>
          <input
            id="weekly-next-focus"
            type="text"
            value={review.nextWeekFocus}
            onChange={(e) => onUpdateNextWeekFocus(e.target.value)}
            placeholder="One thing to carry into next week..."
            className="weekly-input"
          />
        </div>
      </section>

      {showBackupNudge && (
        <div className="weekly-backup-nudge" role="status">
          <div className="weekly-backup-nudge-copy">
            <p className="weekly-backup-nudge-text">
              Week wrapped — save a backup snapshot?
            </p>
            {backupError && (
              <p className="settings-status settings-status--danger">
                {backupError}
              </p>
            )}
          </div>
          <div className="weekly-backup-nudge-actions">
            <button
              type="button"
              className="weekly-backup-export-btn"
              onClick={handleExportBackup}
              disabled={isExporting}
            >
              {isExporting ? "Exporting..." : "Export backup"}
            </button>
            <button
              type="button"
              className="weekly-backup-dismiss"
              aria-label="Dismiss backup reminder"
              onClick={() =>
                setDismissedNudgeWeeks((previous) => {
                  const next = new Set(previous);
                  next.add(weekKey);
                  return next;
                })
              }
            >
              ×
            </button>
          </div>
        </div>
      )}

      <footer className="daily-footer weekly-footer">
        <div className="daily-footer-status" role="status" aria-live="polite">
          {saveState === "saving" && "Saving..."}
          {saveState === "saved" && "Saved"}
          {saveState === "error" &&
            "Could not save — changes may not persist"}
        </div>
        <button
          type="button"
          className={`daily-close-btn ${
            review.status === "closed" ? "daily-close-btn--closed" : ""
          }`}
          onClick={onToggleClosed}
        >
          {review.status === "closed"
            ? "Wrapped ✓ — Reopen"
            : "Close week"}
        </button>
      </footer>
    </article>
  );
}
