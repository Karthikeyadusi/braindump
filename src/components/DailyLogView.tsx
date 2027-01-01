import { useEffect, useRef, useState } from "react";
import type { DailyLog, DailyLogEntry } from "../types/dailyLog";
import type { DailySaveState } from "../hooks/useDailyLogs";
import {
  formatDisplayDate,
  formatLocalDateKey,
  shiftDateKey,
} from "../utils/date";

interface DailyLogViewProps {
  activeDate: string;
  todayKey: string;
  cutoffHour: number;
  log: DailyLog | null;
  loading: boolean;
  saveState: DailySaveState;
  reviewNudge: { weekKey: string; message: string } | null;
  previousWeekFocus: string | null;
  winsFocusToken?: number;
  onWinsFocusHandled?: () => void;
  onReviewWeek: (weekKey: string) => void;
  onDismissReviewNudge: (weekKey: string) => void;
  onNavigateDate: (date: string) => void;
  onGoToToday: () => void;
  onUpdateSummary: (text: string) => void;
  onUpdateTakeaway: (text: string) => void;
  onAddWin: (text: string) => void;
  onDeleteWin: (id: string) => void;
  onEditWin: (id: string, text: string) => void;
  onAddLoss: (text: string) => void;
  onDeleteLoss: (id: string) => void;
  onEditLoss: (id: string, text: string) => void;
  onToggleClosed: () => void;
}

interface EntrySectionProps {
  title: string;
  entries: DailyLogEntry[];
  placeholder: string;
  accentClass: string;
  listId: string;
  expanded: boolean;
  onToggle: () => void;
  onExpand: () => void;
  onAdd: (text: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  focusToken?: number;
  onFocusHandled?: () => void;
}

function EntrySection({
  title,
  entries,
  placeholder,
  accentClass,
  listId,
  expanded,
  onToggle,
  onExpand,
  onAdd,
  onEdit,
  onDelete,
  focusToken = 0,
  onFocusHandled,
}: EntrySectionProps) {
  const [input, setInput] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusToken > 0) {
      inputRef.current?.focus();
      onFocusHandled?.();
    }
  }, [focusToken, onFocusHandled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    if (!expanded) onExpand();
    onAdd(trimmed);
    setInput("");
    inputRef.current?.focus();
  };

  const startEdit = (entry: DailyLogEntry) => {
    setEditingId(entry.id);
    setEditingText(entry.text);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingText("");
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId === null) return;
    const trimmed = editingText.trim();
    if (trimmed) {
      onEdit(editingId, trimmed);
    }
    cancelEdit();
  };

  return (
    <section className={`daily-section ${accentClass}`}>
      <button
        type="button"
        className="daily-section-toggle"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={onToggle}
      >
        <span className="daily-section-title">{title}</span>
        <span className="daily-section-count">{entries.length}</span>
        <svg
          className="daily-section-chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <form className="daily-entry-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          className="daily-entry-input"
          aria-label={`Add ${title.toLowerCase()} entry`}
        />
        <button
          type="submit"
          className="daily-entry-add-btn"
          disabled={!input.trim()}
        >
          Add
        </button>
      </form>

      <div id={listId} hidden={!expanded}>
        {expanded && entries.length > 0 && (
          <ul className="daily-entries-list daily-entries-list--expanded">
            {entries.map((entry) => (
              <li key={entry.id} className="daily-entry">
                {editingId === entry.id ? (
                  <form
                    className="daily-entry-edit-form"
                    onSubmit={handleSaveEdit}
                  >
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="daily-entry-edit-input"
                      aria-label="Edit entry"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelEdit();
                        }
                      }}
                    />
                    <button type="submit" className="daily-entry-action">
                      Save
                    </button>
                    <button
                      type="button"
                      className="daily-entry-action"
                      onClick={cancelEdit}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="daily-entry-text">{entry.text}</span>
                    <div className="daily-entry-actions">
                      <button
                        type="button"
                        className="daily-entry-action"
                        onClick={() => startEdit(entry)}
                        aria-label={`Edit ${entry.text}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="daily-entry-action daily-entry-action--delete"
                        onClick={() => onDelete(entry.id)}
                        aria-label={`Delete ${entry.text}`}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function DailyLogView({
  activeDate,
  todayKey,
  cutoffHour,
  log,
  loading,
  saveState,
  reviewNudge,
  previousWeekFocus,
  winsFocusToken = 0,
  onWinsFocusHandled,
  onReviewWeek,
  onDismissReviewNudge,
  onNavigateDate,
  onGoToToday,
  onUpdateSummary,
  onUpdateTakeaway,
  onAddWin,
  onDeleteWin,
  onEditWin,
  onAddLoss,
  onDeleteLoss,
  onEditLoss,
  onToggleClosed,
}: DailyLogViewProps) {
  const [winsExpanded, setWinsExpanded] = useState(false);
  const [lossesExpanded, setLossesExpanded] = useState(false);
  const [expandedDate, setExpandedDate] = useState(activeDate);

  if (expandedDate !== activeDate) {
    setExpandedDate(activeDate);
    setWinsExpanded(false);
    setLossesExpanded(false);
  }

  if (!log) {
    return (
      <article className="daily-log-view">
        <div className="loading-state">
          {loading ? "Loading this day…" : "Could not open this day."}
        </div>
      </article>
    );
  }

  const prevDate = shiftDateKey(activeDate, -1);
  const nextDate = shiftDateKey(activeDate, 1);
  const canGoNext = nextDate <= todayKey;

  const now = new Date();
  const rawTodayKey = formatLocalDateKey(now);
  const isLateWindow =
    activeDate === todayKey &&
    todayKey !== rawTodayKey &&
    now.getHours() < cutoffHour;

  return (
    <article className="daily-log-view">
      {activeDate === todayKey && reviewNudge && (
        <div className="review-nudge" role="status">
          <p className="review-nudge-text">{reviewNudge.message}</p>
          <div className="review-nudge-actions">
            <button
              type="button"
              className="review-nudge-btn"
              onClick={() => onReviewWeek(reviewNudge.weekKey)}
            >
              Review week
            </button>
            <button
              type="button"
              className="review-nudge-dismiss"
              aria-label="Dismiss weekly review reminder"
              onClick={() => onDismissReviewNudge(reviewNudge.weekKey)}
            >
              ×
            </button>
          </div>
        </div>
      )}

      <header className="daily-header">
        <div className="daily-date-nav">
          <button
            type="button"
            className="daily-nav-btn"
            onClick={() => onNavigateDate(prevDate)}
            aria-label="Previous day"
          >
            {"<"}
          </button>
          <div className="daily-date-title-wrap">
            <h2 className="daily-date-title">{formatDisplayDate(activeDate)}</h2>
            {isLateWindow && (
              <p className="daily-late-caption">
                Late-night window · logging for yesterday
              </p>
            )}
          </div>
          <button
            type="button"
            className="daily-nav-btn"
            onClick={() => onNavigateDate(nextDate)}
            aria-label="Next day"
            disabled={!canGoNext}
          >
            {">"}
          </button>
        </div>

        <div className="daily-header-sub">
          <span
            className={`daily-status-pill ${
              log.status === "closed" ? "daily-status-pill--closed" : ""
            }`}
          >
            {log.status === "closed" ? "✓ Closed" : "Open"}
          </span>
          {activeDate !== todayKey && (
            <button type="button" className="daily-today-btn" onClick={onGoToToday}>
              Today
            </button>
          )}
        </div>
      </header>

      {previousWeekFocus && (
        <p className="continuity-whisper">
          Focus this week: {previousWeekFocus}
        </p>
      )}

      <EntrySection
        title="Small Wins"
        entries={log.wins}
        placeholder="Something that went well..."
        accentClass="daily-section--wins"
        listId="daily-wins-entries"
        expanded={winsExpanded}
        onToggle={() => setWinsExpanded((open) => !open)}
        onExpand={() => setWinsExpanded(true)}
        onAdd={onAddWin}
        onEdit={onEditWin}
        onDelete={onDeleteWin}
        focusToken={winsFocusToken}
        onFocusHandled={onWinsFocusHandled}
      />

      <EntrySection
        title="Small Losses"
        entries={log.losses}
        placeholder="Something that did not go well..."
        accentClass="daily-section--losses"
        listId="daily-losses-entries"
        expanded={lossesExpanded}
        onToggle={() => setLossesExpanded((open) => !open)}
        onExpand={() => setLossesExpanded(true)}
        onAdd={onAddLoss}
        onEdit={onEditLoss}
        onDelete={onDeleteLoss}
      />

      <section className="daily-section daily-summary-section">
        <div className="daily-section-header">
          <h3 className="daily-section-title">Today in a few lines</h3>
        </div>
        <textarea
          value={log.summary}
          onChange={(e) => onUpdateSummary(e.target.value)}
          placeholder="A few lines about how the day went..."
          rows={4}
          className="daily-summary-textarea"
          aria-label="Daily summary"
        />
      </section>

      <section className="daily-section daily-takeaway-section">
        <div className="daily-section-header">
          <h3 className="daily-section-title">One takeaway</h3>
          <span className="daily-section-optional">Optional</span>
        </div>
        <input
          type="text"
          value={log.takeaway}
          onChange={(e) => onUpdateTakeaway(e.target.value)}
          placeholder="One thing worth remembering from today..."
          className="daily-takeaway-input"
          aria-label="One takeaway"
        />
      </section>

      <footer className="daily-footer">
        <div className="daily-footer-status" role="status" aria-live="polite">
          {saveState === "saving" && "Saving..."}
          {saveState === "saved" && "Saved"}
          {saveState === "error" && "Could not save — changes may not persist"}
        </div>
        <button
          type="button"
          className={`daily-close-btn ${
            log.status === "closed" ? "daily-close-btn--closed" : ""
          }`}
          onClick={onToggleClosed}
        >
          {log.status === "closed" ? "Closed ✓ — Reopen" : "Close day"}
        </button>
      </footer>
    </article>
  );
}
