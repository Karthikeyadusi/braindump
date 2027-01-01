import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import {
  formatWeekRange,
  getISOWeekKey,
  getTargetReviewWeekKey,
} from "../utils/date";
import {
  getWeekStats,
  isQualifyingDailyLog,
  isQualifyingWeeklyReview,
} from "../utils/weekly";

interface WeeklyHistoryViewProps {
  dailyLogs: DailyLog[];
  reviews: WeeklyReview[];
  todayKey: string;
  hasPre2027Logs: boolean;
  onSelectWeek: (weekKey: string) => void;
}

function getBestThingPreview(bestThing: string): string {
  const singleLine = bestThing.trim().replace(/\s+/g, " ");
  if (singleLine.length <= 120) return singleLine;
  return `${singleLine.slice(0, 120).trimEnd()}…`;
}

function hasReviewContent(review: WeeklyReview): boolean {
  return (
    review.bestThing.trim().length > 0 ||
    review.reflection.trim().length > 0 ||
    review.nextWeekFocus.trim().length > 0 ||
    review.sourceWinId !== null ||
    review.sourceWinDate !== null
  );
}

function formatCount(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default function WeeklyHistoryView({
  dailyLogs,
  reviews,
  todayKey,
  hasPre2027Logs,
  onSelectWeek,
}: WeeklyHistoryViewProps) {
  const weekKeys = new Set<string>();
  for (const log of dailyLogs) {
    if (isQualifyingDailyLog(log)) weekKeys.add(log.weekKey);
  }
  for (const review of reviews) {
    if (isQualifyingWeeklyReview(review)) weekKeys.add(review.weekKey);
  }

  const sortedWeekKeys = [...weekKeys].sort((a, b) => b.localeCompare(a));
  const reviewByWeek = new Map(reviews.map((review) => [review.weekKey, review]));
  const currentWeekKey = getISOWeekKey(todayKey);
  const targetWeekKey = getTargetReviewWeekKey(todayKey);

  return (
    <section className="weekly-history-view">
      <div className="daily-history-header">
        <h2 className="archive-title">WEEKLY HISTORY</h2>
        {sortedWeekKeys.length > 0 && (
          <span className="archive-count">{sortedWeekKeys.length}</span>
        )}
      </div>

      {sortedWeekKeys.length === 0 ? (
        <div className="empty-archive-state">
          <p className="empty-title">No weeks logged yet.</p>
          <p className="empty-subtitle">
            Log a few days and your weeks will appear here.
          </p>
        </div>
      ) : (
        <div className="daily-history-list">
          {sortedWeekKeys.map((weekKey) => {
            const range = formatWeekRange(weekKey, hasPre2027Logs);
            const stats = getWeekStats(dailyLogs, weekKey);
            const review = reviewByWeek.get(weekKey);
            const preview = review
              ? getBestThingPreview(review.bestThing)
              : "";
            const isClosed = review?.status === "closed";
            const isInProgress =
              !isClosed &&
              weekKey === currentWeekKey &&
              targetWeekKey !== weekKey;
            const isDraft =
              !isClosed &&
              !isInProgress &&
              review !== undefined &&
              hasReviewContent(review);
            const statusLabel = isClosed
              ? "Wrapped ✓"
              : isInProgress
                ? "In progress"
                : isDraft
                  ? "Draft"
                  : "Ready";
            const statusClass = isClosed
              ? "weekly-status-tag--wrapped"
              : isInProgress
                ? "weekly-status-tag--progress"
                : isDraft
                  ? "weekly-status-tag--draft"
                  : "weekly-status-tag--ready";

            return (
              <article
                key={weekKey}
                className="daily-history-card weekly-history-card"
                role="button"
                tabIndex={0}
                onClick={() => onSelectWeek(weekKey)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectWeek(weekKey);
                  }
                }}
                aria-label={`Open weekly review for ${range.title} ${range.rangeLabel}`}
              >
                <div className="daily-history-card-top">
                  <h3 className="daily-history-date weekly-history-date">
                    {range.title} · {range.rangeLabel}
                  </h3>
                  <span className={`weekly-status-tag ${statusClass}`}>
                    {statusLabel}
                  </span>
                </div>
                <div className="daily-history-meta">
                  <span>{formatCount(stats.days, "day", "days")}</span>
                  <span className="dump-card-divider">•</span>
                  <span>{formatCount(stats.wins, "win", "wins")}</span>
                  <span className="dump-card-divider">•</span>
                  <span>{formatCount(stats.losses, "loss", "losses")}</span>
                </div>
                {preview && (
                  <p className="daily-history-preview">{preview}</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
