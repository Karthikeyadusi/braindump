import { useMemo, useState } from "react";
import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import type { Dump } from "../types/dump";
import { formatDisplayDate } from "../utils/date";
import { isQualifyingDailyLog } from "../utils/weekly";
import { pickLookbackMemory } from "../utils/lookback";
import {
  searchRecords,
  type SearchFilter,
  type SearchResult,
} from "../utils/search";
import MonthHeatmap from "./MonthHeatmap";
import WeeklyHistoryView from "./WeeklyHistoryView";

export type HistoryMode = "days" | "weeks";

interface DailyHistoryViewProps {
  logs: DailyLog[];
  weeklyReviews: WeeklyReview[];
  dumps: Dump[];
  todayKey: string;
  hasPre2027Logs: boolean;
  mode?: HistoryMode;
  onModeChange?: (mode: HistoryMode) => void;
  onSelectDate: (date: string) => void;
  onSelectWeek: (weekKey: string) => void;
  onSelectDump: (dumpId: string) => void;
}

const SEARCH_FILTERS: Array<{ value: SearchFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "wins", label: "Wins" },
  { value: "losses", label: "Losses" },
  { value: "summaries", label: "Summaries" },
  { value: "weeks", label: "Weeks" },
  { value: "dumps", label: "Dumps" },
];

function getPreviewText(text: string): string {
  const singleLine = text.trim().replace(/\s+/g, " ");
  if (singleLine.length <= 120) return singleLine;
  return `${singleLine.slice(0, 120).trimEnd()}…`;
}

export default function DailyHistoryView({
  logs,
  weeklyReviews,
  dumps,
  todayKey,
  hasPre2027Logs,
  mode,
  onModeChange,
  onSelectDate,
  onSelectWeek,
  onSelectDump,
}: DailyHistoryViewProps) {
  const [localMode, setLocalMode] = useState<HistoryMode>("days");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const activeMode = mode ?? localMode;
  const setMode = (nextMode: HistoryMode) => {
    if (onModeChange) {
      onModeChange(nextMode);
    } else {
      setLocalMode(nextMode);
    }
  };

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const visibleLogs = logs.filter(isQualifyingDailyLog);
  const lookback = useMemo(
    () => pickLookbackMemory(logs, todayKey),
    [logs, todayKey]
  );
  const results = useMemo(
    () =>
      isSearching
        ? searchRecords(
            logs,
            weeklyReviews,
            dumps,
            trimmedQuery,
            filter,
            hasPre2027Logs
          )
        : [],
    [
      isSearching,
      logs,
      weeklyReviews,
      dumps,
      trimmedQuery,
      filter,
      hasPre2027Logs,
    ]
  );

  const handleSelectResult = (result: SearchResult) => {
    if (result.kind === "day" && result.dateKey) {
      onSelectDate(result.dateKey);
    } else if (result.kind === "week" && result.weekKey) {
      onSelectWeek(result.weekKey);
    } else if (result.kind === "dump" && result.dumpId) {
      onSelectDump(result.dumpId);
    }
  };

  const clearSearch = () => {
    setQuery("");
    setFilter("all");
  };

  return (
    <section className="daily-history-view">
      <div className="history-search-bar" role="search">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const nextQuery = e.target.value;
            setQuery(nextQuery);
            if (!nextQuery.trim()) setFilter("all");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query.length > 0) {
              e.preventDefault();
              clearSearch();
            }
          }}
          placeholder="Search days, weeks, dumps..."
          className="history-search-input"
          aria-label="Search history"
        />
        {query.length > 0 && (
          <button
            type="button"
            className="history-search-clear"
            onClick={clearSearch}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      {isSearching ? (
        <div className="history-search-results">
          <div
            className="search-filter-row"
            role="group"
            aria-label="Filter search results"
          >
            {SEARCH_FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                className={`search-filter-pill ${
                  filter === option.value ? "search-filter-pill--active" : ""
                }`}
                aria-pressed={filter === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>

          <p className="search-results-count" role="status">
            {results.length === 1
              ? "1 result"
              : `${results.length} results`}
          </p>

          {results.length === 0 ? (
            <div className="empty-archive-state">
              <p className="empty-title">No matches found.</p>
              <p className="empty-subtitle">
                Try another word or choose a different filter.
              </p>
            </div>
          ) : (
            <div className="daily-history-list">
              {results.map((result) => (
                <article
                  key={`${result.kind}-${result.id}`}
                  className="daily-history-card search-result-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectResult(result)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectResult(result);
                    }
                  }}
                  aria-label={`Open ${result.matchLabel} result for ${result.title}`}
                >
                  <div className="search-result-top">
                    <span
                      className={`search-result-kind search-result-kind--${result.matchLabel.toLowerCase()}`}
                    >
                      {result.matchLabel}
                    </span>
                    <span className="search-result-arrow" aria-hidden="true">
                      →
                    </span>
                  </div>
                  <h3 className="search-result-title">{result.title}</h3>
                  <p className="search-result-snippet">{result.snippet}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="history-view-toggle-row">
            <div
              className="minimal-nav history-view-toggle"
              role="group"
              aria-label="History view"
            >
              <button
                type="button"
                onClick={() => setMode("days")}
                className={`nav-btn ${
                  activeMode === "days" ? "nav-btn--active" : ""
                }`}
                aria-pressed={activeMode === "days"}
              >
                Days
              </button>
              <button
                type="button"
                onClick={() => setMode("weeks")}
                className={`nav-btn ${
                  activeMode === "weeks" ? "nav-btn--active" : ""
                }`}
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
              {lookback && (
                <aside className="lookback-card" aria-label="Lookback memory">
                  <div className="lookback-card-head">
                    <span className="lookback-eyebrow">Lookback</span>
                    <span className="lookback-when">{lookback.label}</span>
                  </div>
                  <p className="lookback-text">{lookback.text}</p>
                  <span className="lookback-kind">
                    {lookback.kind === "win" ? "A win" : "A takeaway"}
                  </span>
                </aside>
              )}

              <MonthHeatmap
                logs={logs}
                todayKey={todayKey}
                onSelectDate={onSelectDate}
              />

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
                            <span className="daily-history-closed">
                              ✓ Closed
                            </span>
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
        </>
      )}
    </section>
  );
}
