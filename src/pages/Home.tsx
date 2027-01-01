import { useState, useMemo, useEffect } from "react";
import { useDumps } from "../hooks/useDumps";
import { useDailyLogs } from "../hooks/useDailyLogs";
import type { Dump, TaskPreference } from "../types/dump";
import {
  clearAllData,
  exportBackup,
  importBackup,
  type ImportMode,
} from "../db/database";
import {
  clampCutoffHour,
  getLogicalDateKey,
  getStoredCutoffHour,
  setStoredCutoffHour,
} from "../utils/date";
import BrainDumpInput from "../components/BrainDumpInput";
import SaveDumpDialog from "../components/SaveDumpDialog";
import DumpList from "../components/DumpList";
import DumpViewer from "../components/DumpViewer";
import DumpEditor from "../components/DumpEditor";
import DeleteConfirmDialog from "../components/DeleteConfirmDialog";
import Settings from "../components/Settings";
import DailyLogView from "../components/DailyLogView";
import DailyHistoryView from "../components/DailyHistoryView";

type ViewMode = "write" | "archive" | "view" | "edit";
type Tab = "today" | "history" | "dump";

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

  const [tab, setTab] = useState<Tab>("today");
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

  const [viewMode, setViewMode] = useState<ViewMode>("write");
  const [activeDumpId, setActiveDumpId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [dumpToDelete, setDumpToDelete] = useState<Dump | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const activeDump = useMemo(() => {
    if (!activeDumpId) return null;
    return dumps.find((d) => d.id === activeDumpId) || null;
  }, [dumps, activeDumpId]);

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

  const handleTabChange = (nextTab: Tab) => {
    if (nextTab === tab) return;
    void daily.flushPending().then(() => setTab(nextTab));
  };

  const handleSelectHistoryDate = (date: string) => {
    void daily.goToDate(date).then(() => setTab("today"));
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

  const handleExport = async (): Promise<string> => {
    await daily.flushPending();
    const backup = await exportBackup();
    return JSON.stringify(backup, null, 2);
  };

  const handleImport = async (json: string, mode: ImportMode) => {
    try {
      await daily.flushPending();
      const parsed = JSON.parse(json);
      await importBackup(parsed, mode);
      if (mode === "replace") {
        setActiveDumpId(null);
        if (viewMode === "view" || viewMode === "edit") {
          setViewMode("archive");
        }
      }
      await Promise.all([reload(), daily.reloadAll()]);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to import data.";
      setError(message);
      console.error(e);
      throw e;
    }
  };

  const handleClearAll = async () => {
    try {
      await daily.flushPending();
      await clearAllData();
      setActiveDumpId(null);
      setDumpToDelete(null);
      await Promise.all([reload(), daily.reloadAll()]);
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

  return (
    <div className="app-container">
      {/* Top Header & Navigation */}
      <header className="app-header">
        <div className="app-header-top">
          <div
            className="brand-area"
            onClick={() => handleTabChange("today")}
            role="button"
            tabIndex={0}
          >
            <h1 className="app-title">brain dump</h1>
            <p className="app-subtitle">clear your head.</p>
          </div>

          <nav className="minimal-nav" aria-label="Main Navigation">
            <button
              type="button"
              onClick={() => handleTabChange("today")}
              className={`nav-btn ${tab === "today" ? "nav-btn--active" : ""}`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleTabChange("history")}
              className={`nav-btn ${tab === "history" ? "nav-btn--active" : ""}`}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => handleTabChange("dump")}
              className={`nav-btn ${tab === "dump" ? "nav-btn--active" : ""}`}
            >
              Quick Dump
            </button>
          </nav>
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
        {tab === "today" && (
          <DailyLogView
            key={daily.activeDate}
            activeDate={daily.activeDate}
            todayKey={todayKey}
            cutoffHour={cutoffHour}
            log={daily.activeLog}
            loading={daily.loading}
            saveState={daily.saveState}
            onNavigateDate={(date) => {
              void daily.goToDate(date);
            }}
            onGoToToday={handleGoToToday}
            onUpdateSummary={daily.updateSummary}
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
            onSelectDate={handleSelectHistoryDate}
          />
        )}

        {tab === "dump" && (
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

        {/* Settings Area */}
        <Settings
          onExport={handleExport}
          onImport={handleImport}
          onClearAll={handleClearAll}
          existingCount={dumps.length}
          existingDailyLogCount={daily.allLogs.length}
          cutoffHour={cutoffHour}
          onCutoffHourChange={handleCutoffHourChange}
          isOpen={settingsOpen}
          onToggle={() => setSettingsOpen((prev) => !prev)}
        />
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
  );
}
