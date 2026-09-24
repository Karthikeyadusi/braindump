import { useState, useRef } from "react";

interface SettingsProps {
  onExport: () => string;
  onImport: (json: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  isOpen: boolean;
  onToggle: () => void;
}

export default function Settings({
  onExport,
  onImport,
  onClearAll,
  isOpen,
  onToggle,
}: SettingsProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const data = onExport();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `braindump-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      await onImport(text);
      setImportStatus("✓ Data restored successfully");
      setTimeout(() => setImportStatus(null), 3000);
    } catch {
      setImportStatus("Import failed: invalid JSON backup format.");
      setTimeout(() => setImportStatus(null), 4000);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClearAll = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await onClearAll();
    setConfirmDelete(false);
  };

  return (
    <section className="settings-section">
      <button
        type="button"
        onClick={onToggle}
        className="settings-toggle"
        aria-expanded={isOpen}
      >
        <span className="section-heading">
          Settings
          <span className="history-toggle-icon">{isOpen ? "−" : "+"}</span>
        </span>
      </button>

      {isOpen && (
        <div className="settings-content">
          <div className="settings-group">
            <h3 className="settings-label">Data & Backup</h3>

            <button
              type="button"
              onClick={handleExport}
              className="settings-btn"
            >
              Export all data as JSON
            </button>

            <label className="settings-btn settings-btn--file">
              Import JSON backup
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImport}
                className="sr-only"
              />
            </label>

            {importStatus && (
              <p className="settings-status">{importStatus}</p>
            )}

            <div className="settings-danger-zone">
              <button
                type="button"
                onClick={handleClearAll}
                className={`settings-btn settings-btn--danger ${
                  confirmDelete ? "settings-btn--confirm" : ""
                }`}
              >
                {confirmDelete
                  ? "Are you sure? This deletes everything."
                  : "Delete all local data"}
              </button>
              {confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="settings-btn settings-btn--cancel"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
