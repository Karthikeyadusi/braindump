import { useState, useMemo } from "react";
import { useDumps } from "../hooks/useDumps";
import type { Dump, TaskPreference } from "../types/dump";
import BrainDumpInput from "../components/BrainDumpInput";
import SaveDumpDialog from "../components/SaveDumpDialog";
import DumpList from "../components/DumpList";
import DumpViewer from "../components/DumpViewer";
import DumpEditor from "../components/DumpEditor";
import DeleteConfirmDialog from "../components/DeleteConfirmDialog";
import Settings from "../components/Settings";

type ViewMode = "write" | "archive" | "view" | "edit";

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
    addTaskToDump,
    removeTaskFromDump,
    clearAll,
    exportData,
    importData,
  } = useDumps();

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
            onClick={() => {
              setViewMode("write");
              setActiveDumpId(null);
            }}
            role="button"
            tabIndex={0}
          >
            <h1 className="app-title">brain dump</h1>
            <p className="app-subtitle">clear your head.</p>
          </div>

          <nav className="minimal-nav" aria-label="Main Navigation">
            <button
              type="button"
              onClick={() => {
                setViewMode("write");
                setActiveDumpId(null);
              }}
              className={`nav-btn ${viewMode === "write" ? "nav-btn--active" : ""}`}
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
                viewMode === "archive" || viewMode === "view" || viewMode === "edit"
                  ? "nav-btn--active"
                  : ""
              }`}
            >
              Your Dumps {dumps.length > 0 && `(${dumps.length})`}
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
                            <span>{d.tasks.length} {d.tasks.length === 1 ? "task" : "tasks"}</span>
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

        {/* Settings Area */}
        <Settings
          onExport={exportData}
          onImport={importData}
          onClearAll={clearAll}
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
