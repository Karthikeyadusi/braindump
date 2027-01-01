import { useState, useRef, useCallback, useEffect } from "react";
import type { DailyLog, DailyLogEntry } from "../types/dailyLog";
import {
  getAllDailyLogs,
  getDailyLog,
  putDailyLog,
} from "../db/database";
import { getISOWeekKey, getMonthKey } from "../utils/date";
import { isQualifyingDailyLog } from "../utils/weekly";

export type DailySaveState = "idle" | "saving" | "saved" | "error";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function createEmptyDailyLog(date: string): DailyLog {
  const now = new Date().toISOString();
  return {
    date,
    monthKey: getMonthKey(date),
    weekKey: getISOWeekKey(date),
    wins: [],
    losses: [],
    summary: "",
    takeaway: "",
    status: "open",
    createdAt: now,
    updatedAt: now,
    closedAt: null,
  };
}

export function useDailyLogs(initialDate: string) {
  const [activeDate, setActiveDateState] = useState(initialDate);
  const [activeLog, setActiveLog] = useState<DailyLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<DailySaveState>("idle");
  const [allLogs, setAllLogs] = useState<DailyLog[]>([]);

  const activeDateRef = useRef(initialDate);
  const requestedDateRef = useRef(initialDate);
  const previousInitialDateRef = useRef(initialDate);
  const activeLogRef = useRef<DailyLog | null>(null);
  const persistedDatesRef = useRef<Set<string>>(new Set());
  const pendingDraftRef = useRef<DailyLog | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const flushQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingWritesRef = useRef(0);
  const navSeqRef = useRef(0);
  const loadSeqRef = useRef(0);
  const initialLoadRef = useRef(false);
  const addWinQueueRef = useRef<Promise<void>>(Promise.resolve());

  const updateAllLogs = useCallback(async () => {
    const logs = await getAllDailyLogs();
    setAllLogs(logs);
  }, []);

  const persistLog = useCallback(
    (log: DailyLog): Promise<void> => {
      const date = log.date;
      if (!persistedDatesRef.current.has(date) && !isQualifyingDailyLog(log)) {
        return Promise.resolve();
      }

      persistedDatesRef.current.add(date);
      pendingWritesRef.current += 1;
      setSaveState("saving");

      const run = writeChainRef.current.then(async () => {
        try {
          await putDailyLog(log);
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          await updateAllLogs();
          if (pendingWritesRef.current === 0) {
            setSaveState("saved");
          }
        } catch (error) {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          console.error(error);
          setSaveState("error");
        }
      });

      writeChainRef.current = run;
      return run;
    },
    [updateAllLogs]
  );

  const flushPending = useCallback(async (): Promise<void> => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }

    const draft = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (draft) {
      flushQueueRef.current = flushQueueRef.current.then(() => persistLog(draft));
    }
    await flushQueueRef.current;
    await writeChainRef.current;
  }, [persistLog]);

  const performLoad = useCallback(async (date: string, navId: number) => {
    const requestId = ++loadSeqRef.current;
    setLoading(true);

    try {
      const stored = await getDailyLog(date);
      if (
        navId !== navSeqRef.current ||
        requestId !== loadSeqRef.current ||
        activeDateRef.current !== date
      ) {
        return;
      }

      if (stored) {
        persistedDatesRef.current.add(date);
      }
      const log = stored ?? createEmptyDailyLog(date);
      activeLogRef.current = log;
      setActiveLog(log);
      setSaveState("idle");
    } catch (error) {
      if (navId !== navSeqRef.current) return;
      console.error(error);
      const fallback = createEmptyDailyLog(date);
      activeLogRef.current = fallback;
      setActiveLog(fallback);
      setSaveState("error");
    } finally {
      if (navId === navSeqRef.current && requestId === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const goToDate = useCallback(
    async (date: string) => {
      if (!DATE_KEY_PATTERN.test(date)) return;
      if (date === requestedDateRef.current) return;

      if (date === activeDateRef.current) {
        requestedDateRef.current = date;
        navSeqRef.current += 1;
        setLoading(false);
        return;
      }

      requestedDateRef.current = date;
      const navId = ++navSeqRef.current;
      await flushPending();
      if (navId !== navSeqRef.current) return;

      activeDateRef.current = date;
      setLoading(true);
      activeLogRef.current = null;
      setActiveLog(null);
      setActiveDateState(date);
      setSaveState("idle");
      await performLoad(date, navId);
    },
    [flushPending, performLoad]
  );

  const reloadAll = useCallback(async () => {
    await flushPending();
    const logs = await getAllDailyLogs();
    persistedDatesRef.current = new Set(logs.map((log) => log.date));
    setAllLogs(logs);

    const navId = ++navSeqRef.current;
    requestedDateRef.current = activeDateRef.current;
    await performLoad(activeDateRef.current, navId);
  }, [flushPending, performLoad]);

  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    const navId = ++navSeqRef.current;
    void performLoad(activeDateRef.current, navId);
    void updateAllLogs().catch((error) => console.error(error));
  }, [performLoad, updateAllLogs]);

  useEffect(() => {
    if (initialDate === previousInitialDateRef.current) return;
    const wasFollowingToday =
      activeDateRef.current === previousInitialDateRef.current;
    previousInitialDateRef.current = initialDate;
    if (wasFollowingToday) {
      void goToDate(initialDate);
    }
  }, [initialDate, goToDate]);

  useEffect(() => {
    const handlePageHide = () => {
      void flushPending();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void flushPending();
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [flushPending]);

  const commitDiscrete = useCallback(
    (updater: (log: DailyLog) => DailyLog) => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingDraftRef.current = null;

      const current = activeLogRef.current;
      if (!current) return;
      const updated = updater(current);
      activeLogRef.current = updated;
      setActiveLog(updated);
      void persistLog(updated);
    },
    [persistLog]
  );

  const updateDebouncedText = useCallback(
    (field: "summary" | "takeaway", text: string) => {
      const current = activeLogRef.current;
      if (!current) return;

      const updated: DailyLog = {
        ...current,
        [field]: text,
        updatedAt: new Date().toISOString(),
      };
      activeLogRef.current = updated;
      setActiveLog(updated);
      pendingDraftRef.current = updated;

      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void flushPending();
      }, 400);
    },
    [flushPending]
  );

  const updateSummary = useCallback(
    (text: string) => {
      updateDebouncedText("summary", text);
    },
    [updateDebouncedText]
  );

  const updateTakeaway = useCallback(
    (text: string) => {
      updateDebouncedText("takeaway", text);
    },
    [updateDebouncedText]
  );

  const updateEntries = useCallback(
    (
      key: "wins" | "losses",
      updater: (entries: DailyLogEntry[]) => DailyLogEntry[]
    ) => {
      const now = new Date().toISOString();
      commitDiscrete((log) => {
        if (key === "wins") {
          return { ...log, wins: updater(log.wins), updatedAt: now };
        }
        return { ...log, losses: updater(log.losses), updatedAt: now };
      });
    },
    [commitDiscrete]
  );

  const addWin = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const entry: DailyLogEntry = {
        id: crypto.randomUUID(),
        text: trimmed,
        createdAt: now,
        updatedAt: now,
      };
      updateEntries("wins", (entries) => [...entries, entry]);
    },
    [updateEntries]
  );

  const addWinToDate = useCallback(
    (targetDate: string, text: string): Promise<boolean> => {
      const trimmed = text.trim();
      if (!trimmed || !DATE_KEY_PATTERN.test(targetDate)) {
        return Promise.resolve(false);
      }
      const normalized = trimmed.toLowerCase();

      const run = addWinQueueRef.current.then(async () => {
        try {
          const isActiveTarget = targetDate === activeDateRef.current;
          let base: DailyLog | null = null;

          if (isActiveTarget) {
            base = activeLogRef.current;
            if (!base) {
              const stored = await getDailyLog(targetDate);
              if (stored) persistedDatesRef.current.add(targetDate);
              base = stored ?? createEmptyDailyLog(targetDate);
              if (targetDate === activeDateRef.current) {
                activeLogRef.current = base;
                setActiveLog(base);
              }
            }
            if (
              base.wins.some(
                (entry) => entry.text.trim().toLowerCase() === normalized
              )
            ) {
              return false;
            }
            if (pendingTimerRef.current !== null) {
              window.clearTimeout(pendingTimerRef.current);
              pendingTimerRef.current = null;
            }
            pendingDraftRef.current = null;
          } else {
            await flushPending();
            const stored = await getDailyLog(targetDate);
            if (stored) persistedDatesRef.current.add(targetDate);
            base = stored ?? createEmptyDailyLog(targetDate);
            if (
              base.wins.some(
                (entry) => entry.text.trim().toLowerCase() === normalized
              )
            ) {
              return false;
            }
          }

          const now = new Date().toISOString();
          const entry: DailyLogEntry = {
            id: crypto.randomUUID(),
            text: trimmed,
            createdAt: now,
            updatedAt: now,
          };
          const updated: DailyLog = {
            ...base,
            wins: [...base.wins, entry],
            updatedAt: now,
          };

          if (isActiveTarget && targetDate === activeDateRef.current) {
            activeLogRef.current = updated;
            setActiveLog(updated);
          }

          await persistLog(updated);
          return true;
        } catch (error) {
          console.error(error);
          setSaveState("error");
          return false;
        }
      });

      addWinQueueRef.current = run.then(
        () => undefined,
        () => undefined
      );
      return run;
    },
    [flushPending, persistLog]
  );

  const deleteWin = useCallback(
    (id: string) => {
      updateEntries("wins", (entries) => entries.filter((entry) => entry.id !== id));
    },
    [updateEntries]
  );

  const editWin = useCallback(
    (id: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      updateEntries("wins", (entries) =>
        entries.map((entry) =>
          entry.id === id
            ? { ...entry, text: trimmed, updatedAt: now }
            : entry
        )
      );
    },
    [updateEntries]
  );

  const addLoss = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const entry: DailyLogEntry = {
        id: crypto.randomUUID(),
        text: trimmed,
        createdAt: now,
        updatedAt: now,
      };
      updateEntries("losses", (entries) => [...entries, entry]);
    },
    [updateEntries]
  );

  const deleteLoss = useCallback(
    (id: string) => {
      updateEntries("losses", (entries) =>
        entries.filter((entry) => entry.id !== id)
      );
    },
    [updateEntries]
  );

  const editLoss = useCallback(
    (id: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      updateEntries("losses", (entries) =>
        entries.map((entry) =>
          entry.id === id
            ? { ...entry, text: trimmed, updatedAt: now }
            : entry
        )
      );
    },
    [updateEntries]
  );

  const toggleClosed = useCallback(() => {
    const now = new Date().toISOString();
    commitDiscrete((log) =>
      log.status === "closed"
        ? { ...log, status: "open", closedAt: null, updatedAt: now }
        : { ...log, status: "closed", closedAt: now, updatedAt: now }
    );
  }, [commitDiscrete]);

  return {
    activeDate,
    activeLog,
    loading,
    saveState,
    allLogs,
    goToDate,
    flushPending,
    reloadAll,
    updateSummary,
    updateTakeaway,
    addWin,
    addWinToDate,
    deleteWin,
    editWin,
    addLoss,
    deleteLoss,
    editLoss,
    toggleClosed,
  };
}
