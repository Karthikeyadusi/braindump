import { useState, useRef, useEffect } from "react";
import type { ImportMode } from "../db/database";
import { useTheme, type ThemePreference } from "../hooks/useTheme";

interface SettingsProps {
  onExport: () => Promise<string>;
  onImport: (json: string, mode: ImportMode) => Promise<void>;
  onClearAll: () => Promise<void>;
  existingCount: number;
  existingDailyLogCount: number;
  cutoffHour: number;
  onCutoffHourChange: (hour: number) => void;
  isOpen: boolean;
  onToggle: () => void;
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const IMPORT_MODES: Array<{ value: ImportMode; label: string }> = [
  { value: "merge", label: "Merge" },
  { value: "replace", label: "Replace" },
];

const CUTOFF_OPTIONS = [0, 1, 2, 3, 4, 5, 6];

function formatCutoffHour(hour: number): string {
  return hour === 0 ? "12 AM (midnight)" : `${hour} AM`;
}

export default function Settings({
  onExport,
  onImport,
  onClearAll,
  existingCount,
  existingDailyLogCount,
  cutoffHour,
  onCutoffHourChange,
  isOpen,
  onToggle,
}: SettingsProps) {
  const { theme, setTheme } = useTheme();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [pendingReplace, setPendingReplace] = useState<string | null>(null);
  const [persistentStorage, setPersistentStorage] = useState<boolean | null>(null);
  const [storageStatus, setStorageStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storageSupported =
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.persisted === "function" &&
    typeof navigator.storage?.persist === "function";

  useEffect(() => {
    let cancelled = false;
    if (storageSupported) {
      navigator.storage
        .persisted()
        .then(
          (persisted) => {
            if (!cancelled) setPersistentStorage(persisted);
          },
          () => {
            if (!cancelled) setPersistentStorage(false);
          }
        );
    }
    return () => {
      cancelled = true;
    };
  }, [storageSupported]);

  const handleExport = async () => {
    try {
      const data = await onExport();
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `braindump-backup-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportStatus("Export failed.");
      setTimeout(() => setExportStatus(null), 4000);
    }
  };

  const handleRequestStorage = async () => {
    try {
      if (!navigator.storage?.persist) {
        setStorageStatus("Persistent storage is not supported.");
        return;
      }
      const granted = await navigator.storage.persist();
      setPersistentStorage(granted);
      setStorageStatus(
        granted
          ? "Persistent storage granted."
          : "Browser declined persistent storage."
      );
    } catch {
      setStorageStatus("Could not request persistent storage.");
    }
  };

  const runImport = async (text: string, mode: ImportMode) => {
    try {
      await onImport(text, mode);
      setImportStatus("✓ Data restored successfully");
      setTimeout(() => setImportStatus(null), 3000);
    } catch {
      setImportStatus("Import failed: invalid JSON backup format.");
      setTimeout(() => setImportStatus(null), 4000);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (importMode === "replace") {
      setPendingReplace(text);
      return;
    }

    await runImport(text, importMode);
  };

  const handleConfirmReplace = async () => {
    if (pendingReplace === null) return;
    const text = pendingReplace;
    setPendingReplace(null);
    await runImport(text, "replace");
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
            <h3 className="settings-label">Appearance</h3>

            <div className="settings-row">
              <span className="pref-label">Theme:</span>
              <div className="pref-options" role="group" aria-label="Theme">
                {THEME_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    className={`pref-btn ${
                      theme === option.value ? "pref-btn--active" : ""
                    }`}
                    aria-pressed={theme === option.value}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <label className="pref-label" htmlFor="day-cutoff-hour">
                Day cutoff:
              </label>
              <select
                id="day-cutoff-hour"
                className="settings-select"
                value={cutoffHour}
                onChange={(e) => onCutoffHourChange(Number(e.target.value))}
              >
                {CUTOFF_OPTIONS.map((hour) => (
                  <option key={hour} value={hour}>
                    {formatCutoffHour(hour)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="settings-group">
            <h3 className="settings-label">Data & Backup</h3>

            <div className="settings-row">
              <span className="pref-label">Import mode:</span>
              <div className="pref-options" role="group" aria-label="Import mode">
                {IMPORT_MODES.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => {
                      setImportMode(mode.value);
                      setPendingReplace(null);
                    }}
                    className={`pref-btn ${
                      importMode === mode.value ? "pref-btn--active" : ""
                    }`}
                    aria-pressed={importMode === mode.value}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="settings-btn"
            >
              Export all data as JSON
            </button>

            {exportStatus && (
              <p className="settings-status settings-status--danger">
                {exportStatus}
              </p>
            )}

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

            {pendingReplace !== null && (
              <div className="settings-danger-zone">
                <p className="settings-status settings-status--danger">
                  Replace all local data? {existingCount}{" "}
                  {existingCount === 1 ? "dump" : "dumps"} and{" "}
                  {existingDailyLogCount}{" "}
                  {existingDailyLogCount === 1 ? "daily log" : "daily logs"}{" "}
                  will be replaced.
                </p>
                <button
                  type="button"
                  onClick={handleConfirmReplace}
                  className="settings-btn settings-btn--danger settings-btn--confirm"
                >
                  Replace all data
                </button>
                <button
                  type="button"
                  onClick={() => setPendingReplace(null)}
                  className="settings-btn settings-btn--cancel"
                >
                  Cancel
                </button>
              </div>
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

          <div className="settings-group">
            <h3 className="settings-label">Storage</h3>
            {storageSupported ? (
              <>
                <p className="settings-note">
                  Persistent storage asks the browser not to evict your local
                  data automatically.
                </p>
                <p className="settings-status settings-status--muted">
                  Persistent storage:{" "}
                  {persistentStorage === null
                    ? "Checking..."
                    : persistentStorage
                      ? "On"
                      : "Off"}
                </p>
                {persistentStorage !== true && (
                  <button
                    type="button"
                    onClick={handleRequestStorage}
                    className="settings-btn"
                  >
                    Request persistent storage
                  </button>
                )}
                {storageStatus && (
                  <p className="settings-status">{storageStatus}</p>
                )}
              </>
            ) : (
              <p className="settings-note">
                This browser does not support persistent storage. Export
                backups regularly.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
