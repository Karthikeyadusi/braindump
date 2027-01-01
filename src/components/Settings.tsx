import { useState, useRef, useEffect, useCallback } from "react";
import {
  parseBackup,
  type BackupStoreName,
  type ImportMode,
} from "../db/database";
import { useTheme, type ThemePreference } from "../hooks/useTheme";
import { formatBytes } from "../utils/format";

interface SettingsProps {
  onExport: () => Promise<void>;
  onImport: (json: string, mode: ImportMode) => Promise<void>;
  onClearAll: () => Promise<void>;
  existingCount: number;
  existingDailyLogCount: number;
  existingWeeklyReviewCount: number;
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

type PendingReplace = {
  text: string;
  stores: BackupStoreName[];
};

function formatReplaceSummary(
  stores: BackupStoreName[],
  dumpCount: number,
  dailyLogCount: number,
  weeklyReviewCount: number
): string {
  const parts: string[] = [];
  if (stores.includes("dumps")) {
    parts.push(`${dumpCount} ${dumpCount === 1 ? "dump" : "dumps"}`);
  }
  if (stores.includes("dailyLogs")) {
    parts.push(
      `${dailyLogCount} ${dailyLogCount === 1 ? "daily log" : "daily logs"}`
    );
  }
  if (stores.includes("weeklyReviews")) {
    parts.push(
      `${weeklyReviewCount} ${
        weeklyReviewCount === 1 ? "weekly review" : "weekly reviews"
      }`
    );
  }
  const joined =
    parts.length <= 1
      ? (parts[0] ?? "")
      : parts.length === 2
        ? `${parts[0]} and ${parts[1]}`
        : `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
  return `Replace all local data? ${joined} will be replaced.`;
}

export default function Settings({
  onExport,
  onImport,
  onClearAll,
  existingCount,
  existingDailyLogCount,
  existingWeeklyReviewCount,
  cutoffHour,
  onCutoffHourChange,
  isOpen,
  onToggle,
}: SettingsProps) {
  const { theme, setTheme } = useTheme();
  const storageEstimateSupported =
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.estimate === "function";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [pendingReplace, setPendingReplace] =
    useState<PendingReplace | null>(null);
  const [persistentStorage, setPersistentStorage] = useState<boolean | null>(null);
  const [storageStatus, setStorageStatus] = useState<string | null>(null);
  const [storageEstimate, setStorageEstimate] = useState<{
    usage: number;
    quota: number;
  } | null>(null);
  const [storageEstimateStatus, setStorageEstimateStatus] = useState<
    "idle" | "loading" | "available" | "unavailable"
  >(() => (storageEstimateSupported ? "idle" : "unavailable"));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageEstimateReqRef = useRef(0);

  const storageSupported =
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.persisted === "function" &&
    typeof navigator.storage?.persist === "function";

  const refreshStorageEstimate = useCallback(async () => {
    const requestId = ++storageEstimateReqRef.current;
    if (!storageEstimateSupported) {
      setStorageEstimate(null);
      setStorageEstimateStatus("unavailable");
      return;
    }

    setStorageEstimateStatus("loading");
    try {
      const estimate = await navigator.storage.estimate();
      if (requestId !== storageEstimateReqRef.current) return;
      if (
        typeof estimate.usage === "number" &&
        typeof estimate.quota === "number" &&
        Number.isFinite(estimate.usage) &&
        Number.isFinite(estimate.quota) &&
        estimate.quota > 0
      ) {
        setStorageEstimate({
          usage: Math.max(0, estimate.usage),
          quota: estimate.quota,
        });
        setStorageEstimateStatus("available");
      } else {
        setStorageEstimate(null);
        setStorageEstimateStatus("unavailable");
      }
    } catch {
      if (requestId !== storageEstimateReqRef.current) return;
      setStorageEstimate(null);
      setStorageEstimateStatus("unavailable");
    }
  }, [storageEstimateSupported]);

  useEffect(() => {
    if (!isOpen) return;
    const timeoutId = window.setTimeout(() => {
      void refreshStorageEstimate();
    }, 0);
    return () => {
      window.clearTimeout(timeoutId);
      storageEstimateReqRef.current += 1;
    };
  }, [isOpen, refreshStorageEstimate]);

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
      await onExport();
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
      void refreshStorageEstimate();
      setTimeout(() => setImportStatus(null), 3000);
    } catch {
      setImportStatus("Import failed: invalid JSON backup format.");
      setTimeout(() => setImportStatus(null), 4000);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportStatus("Import failed: invalid JSON backup format.");
      setTimeout(() => setImportStatus(null), 4000);
      return;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (importMode === "replace") {
      try {
        const parsed = parseBackup(JSON.parse(text));
        setPendingReplace({ text, stores: parsed.stores });
        setImportStatus(null);
      } catch {
        setPendingReplace(null);
        setImportStatus("Import failed: invalid JSON backup format.");
        setTimeout(() => setImportStatus(null), 4000);
      }
      return;
    }

    await runImport(text, importMode);
  };

  const handleConfirmReplace = async () => {
    if (pendingReplace === null) return;
    const text = pendingReplace.text;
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
    void refreshStorageEstimate();
  };

  const storageUsage = storageEstimate?.usage ?? 0;
  const storageQuota = storageEstimate?.quota ?? 0;
  const rawUsagePercent =
    storageQuota > 0 ? (storageUsage / storageQuota) * 100 : 0;
  const clampedUsagePercent = Math.min(100, Math.max(0, rawUsagePercent));
  const usagePercentLabel =
    storageUsage > 0 && rawUsagePercent < 1
      ? "< 1%"
      : `${Math.min(100, Math.round(rawUsagePercent))}%`;
  const meterWidthPercent =
    storageUsage > 0 ? Math.min(100, Math.max(clampedUsagePercent, 2)) : 0;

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
                  {formatReplaceSummary(
                    pendingReplace.stores,
                    existingCount,
                    existingDailyLogCount,
                    existingWeeklyReviewCount
                  )}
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
              {confirmDelete && (
                <p className="settings-status settings-status--danger">
                  Are you sure? All Daily Logs, Weekly Reviews, and Quick Dumps
                  will be permanently deleted.
                </p>
              )}
              <button
                type="button"
                onClick={handleClearAll}
                className={`settings-btn settings-btn--danger ${
                  confirmDelete ? "settings-btn--confirm" : ""
                }`}
              >
                {confirmDelete ? "Yes, delete all data" : "Delete all local data"}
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

            <div className="storage-meter">
              {storageEstimateStatus === "available" && storageEstimate ? (
                <>
                  <div className="storage-meter-head">
                    <span className="storage-meter-title">Local storage used</span>
                    <span className="storage-meter-percent">
                      {usagePercentLabel}
                    </span>
                  </div>
                  <div
                    className="storage-meter-track"
                    role="progressbar"
                    aria-label="Local storage used"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(clampedUsagePercent)}
                    aria-valuetext={`${usagePercentLabel} used`}
                  >
                    <div
                      className="storage-meter-fill"
                      style={{ width: `${meterWidthPercent}%` }}
                    />
                  </div>
                  <p className="storage-meter-text">
                    {formatBytes(storageUsage)} used of{" "}
                    {formatBytes(storageQuota)} available
                  </p>
                </>
              ) : storageEstimateStatus === "unavailable" ? (
                <p className="settings-note">
                  Storage usage is not available in this browser.
                </p>
              ) : (
                <p className="settings-note">Checking storage usage...</p>
              )}
              <p className="storage-meter-reassurance">
                Everything here stays on this device unless you export a
                backup.
              </p>
            </div>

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
