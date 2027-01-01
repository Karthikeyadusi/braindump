import { useState, useMemo, useEffect, useRef } from "react";
import { useDumps } from "../hooks/useDumps";
import { useDailyLogs } from "../hooks/useDailyLogs";
import { useWeeklyReviews } from "../hooks/useWeeklyReviews";
import type { Dump, TaskPreference } from "../types/dump";
import {
  clearAllData,
  exportBackup,
  importBackup,
  type ImportMode,
} from "../db/database";
import {
  clampCutoffHour,
  DISMISSED_REVIEW_WEEK_STORAGE_KEY,
  formatWeekRange,
  getISOWeekKey,
  getLogicalDateKey,
  getPreviousISOWeekKey,
  getStoredCutoffHour,
  getTargetReviewWeekKey,
  LAST_BACKUP_STORAGE_KEY,
  setStoredCutoffHour,
} from "../utils/date";
import {
  hasPre2027Logs as computeHasPre2027Logs,
  isQualifyingDailyLog,
} from "../utils/weekly";
import BrainDumpInput from "../components/BrainDumpInput";
import SaveDumpDialog from "../components/SaveDumpDialog";
import DumpList from "../components/DumpList";
import DumpViewer from "../components/DumpViewer";
import DumpEditor from "../components/DumpEditor";
import DeleteConfirmDialog from "../components/DeleteConfirmDialog";
import Settings from "../components/Settings";
import DailyLogView from "../components/DailyLogView";
import DailyHistoryView, {
  type HistoryMode,
} from "../components/DailyHistoryView";
import WeeklyReviewView from "../components/WeeklyReviewView";
import BottomNav, {
  type PrimaryNavItem,
} from "../components/BottomNav";
import { useKeyboardOpen } from "../hooks/useKeyboardOpen";

type ViewMode = "write" | "archive" | "view" | "edit";
type PrimaryTab = "home" | "history" | "settings";
type HomeView = "log" | "quick-dump";
type WeeklyReturnTab = "home" | "history";

function readStorageValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export default function Home() {
  const {
    dumps,
    loading,
    error,
    setError,
    saveNewDump,
    saveUpdatedDump,
    removeDump,
    toggleTaskCompletion,
    updateTaskPreference,
    addTaskToDump,
    removeTaskFromDump,
    reload,
  } = useDumps();

  const [tab, setTab] = useState<PrimaryTab>("home");
  const [homeView, setHomeView] = useState<HomeView>("log");
  const [historyMode, setHistoryMode] = useState<HistoryMode>("days");
  const [cutoffHour, setCutoffHour] = useState(() => getStoredCutoffHour());
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = useMemo(
    () => getLogicalDateKey(now, cutoffHour),
    [now, cutoffHour]
  );
  const daily = useDailyLogs(todayKey);
  const weekly = useWeeklyReviews();

  const [weeklyWeekKey, setWeeklyWeekKey] = useState<string | null>(null);
  const [weeklyReturnTab, setWeeklyReturnTab] =
    useState<WeeklyReturnTab>("history");
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    readStorageValue(LAST_BACKUP_STORAGE_KEY)
  );
  const [dismissedReviewWeek, setDismissedReviewWeek] = useState<string | null>(
    () => readStorageValue(DISMISSED_REVIEW_WEEK_STORAGE_KEY)
  );

  const [viewMode, setViewMode] = useState<ViewMode>("write");
  const [activeDumpId, setActiveDumpId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [dumpToDelete, setDumpToDelete] = useState<Dump | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [winsFocusToken, setWinsFocusToken] = useState(0);
  const [dumpFocusToken, setDumpFocusToken] = useState(0);
  const startupQueryHandledRef = useRef(false);
  const navRequestRef = useRef(0);
  const keyboardOpen = useKeyboardOpen();

  useEffect(() => {
    if (startupQueryHandledRef.current) return;
    startupQueryHandledRef.current = true;
    if (typeof window === "undefined") return;

    window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const action = params.get("action");
      const sharedParts = ["title", "text", "url"]
        .map((key) => params.get(key)?.trim() ?? "")
        .filter((part) => part.length > 0);
      const isNewWin = action === "new-win";
      const isQuickDump = action === "quick-dump" || sharedParts.length > 0;
      if (!isNewWin && !isQuickDump) return;

      if (isNewWin) {
        setTab("home");
        setHomeView("log");
        setWeeklyWeekKey(null);
        void daily.goToDate(todayKey);
        setWinsFocusToken((count) => count + 1);
      } else {
        setWeeklyWeekKey(null);
        setTab("home");
        setHomeView("quick-dump");
        setViewMode("write");
        setActiveDumpId(null);
        if (sharedParts.length > 0) {
          setDraftContent(sharedParts.join("\n\n"));
        }
        setDumpFocusToken((count) => count + 1);
      }

      if (window.location.search.length > 0) {
        window.history.replaceState(
          {},
          "",
          `${window.location.pathname}${window.location.hash}`
        );
      }
    }, 0);
  }, [daily, todayKey]);

  const activeDump = useMemo(() => {
    if (!activeDumpId) return null;
    return dumps.find((d) => d.id === activeDumpId) || null;
  }, [dumps, activeDumpId]);

  const hasPre2027 = useMemo(
    () => computeHasPre2027Logs(daily.allLogs),
    [daily.allLogs]
  );
  const currentWeekKey = useMemo(() => getISOWeekKey(todayKey), [todayKey]);
  const todayWinTexts = useMemo(() => {
    if (daily.activeDate === todayKey && daily.activeLog) {
      return daily.activeLog.wins.map((entry) => entry.text);
    }
    const todayLog = daily.allLogs.find((log) => log.date === todayKey);
    return (todayLog?.wins ?? []).map((entry) => entry.text);
  }, [daily.activeDate, daily.activeLog, daily.allLogs, todayKey]);

  const previousWeekFocus = useMemo(() => {
    if (!daily.activeLog) return null;
    const previousWeekKey = getPreviousISOWeekKey(daily.activeLog.weekKey);
    const review = weekly.allReviews.find(
      (item) => item.weekKey === previousWeekKey
    );
    const focus = review?.nextWeekFocus.trim();
    return focus ? focus : null;
  }, [daily.activeLog, weekly.allReviews]);

  const reviewNudge = useMemo(() => {
    const targetWeekKey = getTargetReviewWeekKey(todayKey);
    if (targetWeekKey === null) return null;
    if (dismissedReviewWeek === targetWeekKey) return null;
    const hasQualifyingLog = daily.allLogs.some(
      (log) =>
        log.weekKey === targetWeekKey && isQualifyingDailyLog(log)
    );
    if (!hasQualifyingLog) return null;
    const review = weekly.allReviews.find(
      (item) => item.weekKey === targetWeekKey
    );
    if (review?.status === "closed") return null;

    const range = formatWeekRange(targetWeekKey, hasPre2027);
    const message = range.isKickoff
      ? `${range.title} (${range.rangeLabel.replace(
          /, \d{4}$/,
          ""
        )}) is ready to wrap`
      : `${range.title.split(",")[0]} is ready to wrap`;
    return { weekKey: targetWeekKey, message };
  }, [
    todayKey,
    dismissedReviewWeek,
    daily.allLogs,
    weekly.allReviews,
    hasPre2027,
  ]);

  const handleDoneWriting = (content: string) => {
    setDraftContent(content);
    setShowSaveDialog(true);
  };

  const handleSaveDump = async (params: {
    title: string;
    content: string;
    tasks: Array<{ text: string; preference: TaskPreference }>;
  }) => {
    try {
      const saved = await saveNewDump(params);
      setShowSaveDialog(false);
      setDraftContent("");
      setActiveDumpId(saved.id);
      setViewMode("view");
      setSaveToast("Dump saved to your local archive");
      setTimeout(() => setSaveToast(null), 3000);
    } catch {
      // Error handled in useDumps
    }
  };

  const handleSelectDump = (dump: Dump) => {
    setActiveDumpId(dump.id);
    setViewMode("view");
  };

  const handleBackToArchiveOrWrite = () => {
    setActiveDumpId(null);
    setViewMode("archive");
  };

  const handleConfirmDelete = async () => {
    if (!dumpToDelete) return;
    try {
      await removeDump(dumpToDelete.id);
      setDumpToDelete(null);
      if (activeDumpId === dumpToDelete.id) {
        setActiveDumpId(null);
        setViewMode("archive");
      }
    } catch {
      // Error handled in hook
    }
  };

  const flushPendingSafely = async (): Promise<void> => {
    const results = await Promise.allSettled([
      daily.flushPending(),
      weekly.flushPending(),
    ]);
    const failures = results.filter((result) => result.status === "rejected");
    if (failures.length > 0) {
      for (const failure of failures) {
        console.error(failure.reason);
      }
      setError(
        "Could not save all pending changes, but you can keep navigating."
      );
    }
  };

  const handleHomeViewChange = (nextView: HomeView) => {
    if (tab === "home" && homeView === nextView && weeklyWeekKey === null) {
      return;
    }
    const requestId = ++navRequestRef.current;
    void flushPendingSafely().then(() => {
      if (requestId !== navRequestRef.current) return;
      setWeeklyWeekKey(null);
      setTab("home");
      setHomeView(nextView);
      window.scrollTo({ top: 0 });
    });
  };

  const navigatePrimary = (nextTab: PrimaryNavItem) => {
    const requestId = ++navRequestRef.current;
    const onCurrentRoot =
      nextTab === "home"
        ? tab === "home" &&
          homeView === "log" &&
          weeklyWeekKey === null &&
          daily.activeDate === todayKey
        : nextTab === "history"
          ? tab === "history" && weeklyWeekKey === null
          : tab === "settings" && weeklyWeekKey === null;
    if (onCurrentRoot) return;

    void flushPendingSafely().then(() => {
      if (requestId !== navRequestRef.current) return;
      setWeeklyWeekKey(null);
      setTab(nextTab);
      if (nextTab === "home") {
        setHomeView("log");
        if (daily.activeDate !== todayKey) {
          void daily.goToDate(todayKey).catch((error) => console.error(error));
        }
      }
      window.scrollTo({ top: 0 });
    });
  };

  const handleSelectHistoryDate = (date: string) => {
    const requestId = ++navRequestRef.current;
    void daily
      .goToDate(date)
      .then(() => {
        if (requestId !== navRequestRef.current) return;
        setWeeklyWeekKey(null);
        setTab("home");
        setHomeView("log");
        window.scrollTo({ top: 0 });
      })
      .catch((error) => console.error(error));
  };

  const handleLogTaskWin = (text: string) =>
    daily.addWinToDate(todayKey, text);

  const handleSelectHistoryDump = (dumpId: string) => {
    const dump = dumps.find((item) => item.id === dumpId);
    if (!dump) return;
    const requestId = ++navRequestRef.current;
    void flushPendingSafely().then(() => {
      if (requestId !== navRequestRef.current) return;
      setWeeklyWeekKey(null);
      setTab("home");
      setHomeView("quick-dump");
      setActiveDumpId(dump.id);
      setViewMode("view");
      window.scrollTo({ top: 0 });
    });
  };

  const handleGoToToday = () => {
    void daily.goToDate(todayKey);
  };

  const handleCutoffHourChange = (hour: number) => {
    const clamped = clampCutoffHour(hour);
    setCutoffHour(clamped);
    setStoredCutoffHour(clamped);
    setNow(new Date());
  };

  const openWeeklyReview = (weekKey: string, source: WeeklyReturnTab) => {
    navRequestRef.current += 1;
    setWeeklyReturnTab(source);
    if (source === "history") {
      setTab("history");
      setHistoryMode("weeks");
    } else {
      setTab("home");
      setHomeView("log");
    }
    setWeeklyWeekKey(weekKey);
    void daily.flushPending();
    void weekly.openWeek(weekKey);
  };

  const handleNavigateWeek = (weekKey: string) => {
    setWeeklyWeekKey(weekKey);
    void weekly.openWeek(weekKey);
  };

  const handleWeeklyBack = async () => {
    const requestId = ++navRequestRef.current;
    await flushPendingSafely();
    if (requestId !== navRequestRef.current) return;
    setWeeklyWeekKey(null);
    if (weeklyReturnTab === "history") {
      setTab("history");
      setHistoryMode("weeks");
    } else {
      setTab("home");
      setHomeView("log");
    }
    window.scrollTo({ top: 0 });
  };

  const dismissReviewNudge = (weekKey: string) => {
    writeStorageValue(DISMISSED_REVIEW_WEEK_STORAGE_KEY, weekKey);
    setDismissedReviewWeek(weekKey);
  };

  const handleExport = async (): Promise<void> => {
    await Promise.all([daily.flushPending(), weekly.flushPending()]);
    const backup = await exportBackup();
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `braindump-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const exportedAt = new Date().toISOString();
    writeStorageValue(LAST_BACKUP_STORAGE_KEY, exportedAt);
    setLastBackupAt(exportedAt);
  };

  const handleImport = async (json: string, mode: ImportMode) => {
    try {
      await Promise.all([daily.flushPending(), weekly.flushPending()]);
      const parsed = JSON.parse(json);
      await importBackup(parsed, mode);
      if (mode === "replace") {
        setActiveDumpId(null);
        if (viewMode === "view" || viewMode === "edit") {
          setViewMode("archive");
        }
      }
      await Promise.all([reload(), daily.reloadAll(), weekly.reloadAll()]);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to import data.";
      setError(message);
      console.error(e);
      throw e;
    }
  };

  const handleClearAll = async () => {
    try {
      await Promise.all([daily.flushPending(), weekly.flushPending()]);
      await clearAllData();
      setActiveDumpId(null);
      setDumpToDelete(null);
      await Promise.all([reload(), daily.reloadAll(), weekly.reloadAll()]);
    } catch (e) {
      setError("Failed to clear data.");
      console.error(e);
      throw e;
    }
  };

  if (loading) {
    return (
      <div className="app-container">
        <div className="loading-state">Loading your thoughts…</div>
      </div>
    );
  }

  const activeNavItem: PrimaryNavItem =
    weeklyWeekKey !== null
      ? weeklyReturnTab === "history"
        ? "history"
        : "home"
      : tab;

  return (
    <>
    <div className="app-container">
      {/* Top Header */}
      <header className="app-header">
        <div className="app-header-top">
          <div
            className="brand-area"
            onClick={() => navigatePrimary("home")}
            role="button"
            tabIndex={0}
          >
            <h1 className="app-title">brain dump</h1>
            <p className="app-subtitle">clear your head.</p>
          </div>
        </div>
      </header>

      {/* Error and Notification Banners */}
      {error && (
        <div className="error-banner" role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            className="error-dismiss"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {saveToast && (
        <div className="toast-banner" role="status">
          <span>✓ {saveToast}</span>
        </div>
      )}

      {/* Main View Router */}
      <main className="app-main">
        {weeklyWeekKey !== null ? (
          <WeeklyReviewView
            weekKey={weeklyWeekKey}
            review={
              weekly.activeWeekKey === weeklyWeekKey
                ? weekly.activeReview
                : null
            }
            loading={
              weekly.loading || weekly.activeWeekKey !== weeklyWeekKey
            }
            loadError={weekly.loadError}
            saveState={weekly.saveState}
            dailyLogs={daily.allLogs}
            currentWeekKey={currentWeekKey}
            hasPre2027Logs={hasPre2027}
            lastBackupAt={lastBackupAt}
            backLabel={
              weeklyReturnTab === "history"
                ? "← History · Weeks"
                : "← Today"
            }
            onBack={() => {
              void handleWeeklyBack();
            }}
            onNavigateWeek={handleNavigateWeek}
            onUpdateBestThing={weekly.updateBestThing}
            onUpdateReflection={weekly.updateReflection}
            onUpdateNextWeekFocus={weekly.updateNextWeekFocus}
            onCrownWin={weekly.crownWin}
            onClearCrown={weekly.clearCrown}
            onToggleClosed={weekly.toggleClosed}
            onExportBackup={handleExport}
          />
        ) : (
          <>
        {tab === "home" && (
          <div className="home-subnav">
            <div
              className="home-view-toggle"
              role="group"
              aria-label="Home view"
            >
              <button
                type="button"
                onClick={() => handleHomeViewChange("log")}
                className={`home-view-btn ${
                  homeView === "log" ? "home-view-btn--active" : ""
                }`}
                aria-pressed={homeView === "log"}
              >
                Daily Log
              </button>
              <button
                type="button"
                onClick={() => handleHomeViewChange("quick-dump")}
                className={`home-view-btn ${
                  homeView === "quick-dump"
                    ? "home-view-btn--active"
                    : ""
                }`}
                aria-pressed={homeView === "quick-dump"}
              >
                Quick Dump
              </button>
            </div>
          </div>
        )}

        {tab === "home" && homeView === "log" && (
          <DailyLogView
            key={daily.activeDate}
            activeDate={daily.activeDate}
            todayKey={todayKey}
            cutoffHour={cutoffHour}
            log={daily.activeLog}
            loading={daily.loading}
            saveState={daily.saveState}
            reviewNudge={reviewNudge}
            previousWeekFocus={previousWeekFocus}
            winsFocusToken={winsFocusToken}
            onWinsFocusHandled={() => setWinsFocusToken(0)}
            onReviewWeek={(weekKey) => openWeeklyReview(weekKey, "home")}
            onDismissReviewNudge={dismissReviewNudge}
            onNavigateDate={(date) => {
              void daily.goToDate(date);
            }}
            onGoToToday={handleGoToToday}
            onUpdateSummary={daily.updateSummary}
            onUpdateTakeaway={daily.updateTakeaway}
            onAddWin={daily.addWin}
            onDeleteWin={daily.deleteWin}
            onEditWin={daily.editWin}
            onAddLoss={daily.addLoss}
            onDeleteLoss={daily.deleteLoss}
            onEditLoss={daily.editLoss}
            onToggleClosed={daily.toggleClosed}
          />
        )}

        {tab === "history" && (
          <DailyHistoryView
            logs={daily.allLogs}
            weeklyReviews={weekly.allReviews}
            dumps={dumps}
            todayKey={todayKey}
            hasPre2027Logs={hasPre2027}
            mode={historyMode}
            onModeChange={setHistoryMode}
            onSelectDate={handleSelectHistoryDate}
            onSelectWeek={(weekKey) =>
              openWeeklyReview(weekKey, "history")
            }
            onSelectDump={handleSelectHistoryDump}
          />
        )}

        {tab === "home" && homeView === "quick-dump" && (
          <section className="quick-dump-view">
            <div className="quick-dump-nav">
              <div className="minimal-nav" aria-label="Brain dump navigation">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("write");
                    setActiveDumpId(null);
                  }}
                  className={`nav-btn ${
                    viewMode === "write" ? "nav-btn--active" : ""
                  }`}
                >
                  New Dump
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("archive");
                    setActiveDumpId(null);
                  }}
                  className={`nav-btn ${
                    viewMode === "archive" ||
                    viewMode === "view" ||
                    viewMode === "edit"
                      ? "nav-btn--active"
                      : ""
                  }`}
                >
                  Your Dumps {dumps.length > 0 && `(${dumps.length})`}
                </button>
              </div>
            </div>

            {viewMode === "write" && (
              <section className="writing-view">
                <BrainDumpInput
                  initialContent={draftContent}
                  focusToken={dumpFocusToken}
                  onDone={handleDoneWriting}
                />

                {/* Quick glimpse of recent dumps below writing area if desired */}
                {dumps.length > 0 && (
                  <div className="recent-glimpse-section">
                    <div className="recent-glimpse-header">
                      <span className="section-label">Recent Dumps</span>
                      <button
                        type="button"
                        onClick={() => setViewMode("archive")}
                        className="view-all-link"
                      >
                        View all ({dumps.length}) →
                      </button>
                    </div>
                    <div className="dump-cards-list">
                      {dumps.slice(0, 3).map((d) => (
                        <article
                          key={d.id}
                          onClick={() => handleSelectDump(d)}
                          className="dump-card dump-card--compact"
                          tabIndex={0}
                          role="button"
                        >
                          <h4 className="dump-card-title">{d.title}</h4>
                          <div className="dump-card-meta">
                            <span>
                              {new Date(d.createdAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                            {d.tasks.length > 0 && (
                              <>
                                <span className="dump-card-divider">•</span>
                                <span>
                                  {d.tasks.length}{" "}
                                  {d.tasks.length === 1 ? "task" : "tasks"}
                                </span>
                              </>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {viewMode === "archive" && (
              <DumpList
                dumps={dumps}
                onSelectDump={handleSelectDump}
                onNewDumpClick={() => {
                  setViewMode("write");
                  setActiveDumpId(null);
                }}
              />
            )}

            {viewMode === "view" && activeDump && (
              <DumpViewer
                dump={activeDump}
                onBack={handleBackToArchiveOrWrite}
                onEdit={() => setViewMode("edit")}
                onDeleteRequest={() => setDumpToDelete(activeDump)}
                onToggleTask={(taskId) =>
                  toggleTaskCompletion(activeDump.id, taskId)
                }
                onUpdatePreference={(taskId, preference) =>
                  updateTaskPreference(activeDump.id, taskId, preference)
                }
                onAddTask={(taskData) =>
                  addTaskToDump(activeDump.id, taskData)
                }
                onDeleteTask={(taskId) =>
                  removeTaskFromDump(activeDump.id, taskId)
                }
                todayWinTexts={todayWinTexts}
                onLogWin={handleLogTaskWin}
              />
            )}

            {viewMode === "edit" && activeDump && (
              <DumpEditor
                dump={activeDump}
                onSave={async (updated) => {
                  await saveUpdatedDump(updated);
                  setViewMode("view");
                }}
                onCancel={() => setViewMode("view")}
              />
            )}
          </section>
        )}

        {tab === "settings" && (
          <Settings
            onExport={handleExport}
            onImport={handleImport}
            onClearAll={handleClearAll}
            existingCount={dumps.length}
            existingDailyLogCount={daily.allLogs.length}
            existingWeeklyReviewCount={weekly.allReviews.length}
            cutoffHour={cutoffHour}
            onCutoffHourChange={handleCutoffHourChange}
          />
        )}
          </>
        )}
      </main>

      {/* Save / Name Dump Dialog Modal */}
      {showSaveDialog && (
        <SaveDumpDialog
          content={draftContent}
          onSave={handleSaveDump}
          onCancel={() => setShowSaveDialog(false)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {dumpToDelete && (
        <DeleteConfirmDialog
          title={`Delete "${dumpToDelete.title}"?`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDumpToDelete(null)}
        />
      )}

      <footer className="app-footer">
        <p>A blank page that remembers everything. Stored offline on this device.</p>
      </footer>
    </div>

    {!keyboardOpen && (
      <BottomNav activeItem={activeNavItem} onNavigate={navigatePrimary} />
    )}
    </>
  );
}
