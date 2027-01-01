import type { DailyLog } from "../types/dailyLog";
import { formatDisplayDate } from "../utils/date";

interface DailyHistoryViewProps {
  logs: DailyLog[];
  onSelectDate: (date: string) => void;
}

function getSummaryPreview(summary: string): string {
  const singleLine = summary.trim().replace(/\s+/g, " ");
  if (singleLine.length <= 120) return singleLine;
  return `${singleLine.slice(0, 120).trimEnd()}…`;
}

export default function DailyHistoryView({
  logs,
  onSelectDate,
}: DailyHistoryViewProps) {
  const visibleLogs = logs.filter(
    (log) =>
      log.status === "closed" ||
      log.wins.length > 0 ||
      log.losses.length > 0 ||
      log.summary.trim().length > 0
  );

  return (
    <section className="daily-history-view">
      <div className="daily-history-header">
        <h2 className="archive-title">DAILY HISTORY</h2>
        {visibleLogs.length > 0 && (
          <span className="archive-count">{visibleLogs.length}</span>
        )}
      </div>

      {visibleLogs.length === 0 ? (
        <div className="empty-archive-state">
          <p className="empty-title">No days logged yet.</p>
          <p className="empty-subtitle">Start with a small win or loss today.</p>
        </div>
      ) : (
        <div className="daily-history-list">
          {visibleLogs.map((log) => {
            const preview = getSummaryPreview(log.summary);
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
                {preview && <p className="daily-history-preview">{preview}</p>}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
