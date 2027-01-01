import { useState, useRef, useCallback, useEffect } from "react";
import type { WeeklyReview } from "../types/weeklyReview";
import {
  getAllWeeklyReviews,
  getWeeklyReview,
  putWeeklyReview,
} from "../db/database";
import { getISOWeekBounds } from "../utils/date";

export type WeeklySaveState = "idle" | "saving" | "saved" | "error";

export type CrownWinInput = {
  id: string;
  text: string;
  date: string;
};

const WEEK_KEY_PATTERN = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const WRITE_DEBOUNCE_MS = 400;

function isValidWeekKey(weekKey: string): boolean {
  if (!WEEK_KEY_PATTERN.test(weekKey)) return false;
  try {
    getISOWeekBounds(weekKey);
    return true;
  } catch {
    return false;
  }
}

function createEmptyWeeklyReview(weekKey: string): WeeklyReview {
  const now = new Date().toISOString();
  const { startDate, endDate } = getISOWeekBounds(weekKey);
  return {
    weekKey,
    startDate,
    endDate,
    bestThing: "",
    sourceWinId: null,
    sourceWinDate: null,
    reflection: "",
    nextWeekFocus: "",
    status: "open",
    createdAt: now,
    updatedAt: now,
    closedAt: null,
  };
}

function isBlankWeeklyReview(review: WeeklyReview): boolean {
  return (
    review.bestThing.trim() === "" &&
    review.reflection.trim() === "" &&
    review.nextWeekFocus.trim() === "" &&
    review.sourceWinId === null &&
    review.sourceWinDate === null &&
    review.status === "open"
  );
}

export function useWeeklyReviews() {
  const [allReviews, setAllReviews] = useState<WeeklyReview[]>([]);
  const [activeWeekKey, setActiveWeekKeyState] = useState<string | null>(null);
  const [activeReview, setActiveReview] = useState<WeeklyReview | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<WeeklySaveState>("idle");

  const activeWeekRef = useRef<string | null>(null);
  const requestedWeekRef = useRef<string | null>(null);
  const activeReviewRef = useRef<WeeklyReview | null>(null);
  const persistedWeeksRef = useRef<Set<string>>(new Set());
  const pendingDraftRef = useRef<WeeklyReview | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const flushQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingWritesRef = useRef(0);
  const navSeqRef = useRef(0);
  const loadSeqRef = useRef(0);
  const initialLoadRef = useRef(false);

  const updateAllReviews = useCallback(async () => {
    const reviews = await getAllWeeklyReviews();
    setAllReviews(reviews);
  }, []);

  const persistReview = useCallback(
    (review: WeeklyReview): Promise<void> => {
      const weekKey = review.weekKey;
      if (
        !persistedWeeksRef.current.has(weekKey) &&
        isBlankWeeklyReview(review)
      ) {
        return Promise.resolve();
      }

      persistedWeeksRef.current.add(weekKey);
      pendingWritesRef.current += 1;
      setSaveState("saving");

      const run = writeChainRef.current.then(async () => {
        try {
          await putWeeklyReview(review);
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          await updateAllReviews();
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
    [updateAllReviews]
  );

  const flushPending = useCallback(async (): Promise<void> => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }

    const draft = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (draft) {
      flushQueueRef.current = flushQueueRef.current.then(() =>
        persistReview(draft)
      );
    }
    await flushQueueRef.current;
    await writeChainRef.current;
  }, [persistReview]);

  const performLoad = useCallback(async (weekKey: string, navId: number) => {
    const requestId = ++loadSeqRef.current;
    setLoading(true);
    setLoadError(null);

    try {
      const stored = await getWeeklyReview(weekKey);
      if (
        navId !== navSeqRef.current ||
        requestId !== loadSeqRef.current ||
        activeWeekRef.current !== weekKey
      ) {
        return;
      }

      if (stored) {
        persistedWeeksRef.current.add(weekKey);
      }
      const review = stored ?? createEmptyWeeklyReview(weekKey);
      activeReviewRef.current = review;
      setActiveReview(review);
      setLoadError(null);
      setSaveState("idle");
    } catch (error) {
      if (
        navId !== navSeqRef.current ||
        requestId !== loadSeqRef.current ||
        activeWeekRef.current !== weekKey
      ) {
        return;
      }
      console.error(error);
      activeReviewRef.current = null;
      activeWeekRef.current = null;
      requestedWeekRef.current = null;
      setActiveReview(null);
      setLoadError("Could not open this week's review. Please try again.");
      setSaveState("error");
    } finally {
      if (navId === navSeqRef.current && requestId === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const openWeek = useCallback(
    async (weekKey: string) => {
      if (!isValidWeekKey(weekKey)) return;
      if (weekKey === requestedWeekRef.current) return;

      if (weekKey === activeWeekRef.current) {
        requestedWeekRef.current = weekKey;
        navSeqRef.current += 1;
        setLoading(false);
        return;
      }

      requestedWeekRef.current = weekKey;
      const navId = ++navSeqRef.current;
      await flushPending();
      if (navId !== navSeqRef.current) return;

      activeWeekRef.current = weekKey;
      setLoading(true);
      setLoadError(null);
      activeReviewRef.current = null;
      setActiveReview(null);
      setActiveWeekKeyState(weekKey);
      setSaveState("idle");
      await performLoad(weekKey, navId);
    },
    [flushPending, performLoad]
  );

  const reloadAll = useCallback(async () => {
    await flushPending();
    const reviews = await getAllWeeklyReviews();
    persistedWeeksRef.current = new Set(reviews.map((review) => review.weekKey));
    setAllReviews(reviews);

    const weekKey = activeWeekRef.current;
    if (weekKey !== null) {
      const navId = ++navSeqRef.current;
      requestedWeekRef.current = weekKey;
      await performLoad(weekKey, navId);
    }
  }, [flushPending, performLoad]);

  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    void updateAllReviews().catch((error) => console.error(error));
  }, [updateAllReviews]);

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
      void flushPending();
    };
  }, [flushPending]);

  const scheduleDebouncedUpdate = useCallback(
    (updater: (review: WeeklyReview) => WeeklyReview) => {
      const current = activeReviewRef.current;
      if (!current) return;

      const updated = updater(current);
      activeReviewRef.current = updated;
      setActiveReview(updated);
      pendingDraftRef.current = updated;

      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void flushPending();
      }, WRITE_DEBOUNCE_MS);
    },
    [flushPending]
  );

  const commitDiscrete = useCallback(
    (updater: (review: WeeklyReview) => WeeklyReview) => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingDraftRef.current = null;

      const current = activeReviewRef.current;
      if (!current) return;

      const updated = updater(current);
      activeReviewRef.current = updated;
      setActiveReview(updated);
      void persistReview(updated);
    },
    [persistReview]
  );

  const updateBestThing = useCallback(
    (text: string) => {
      const now = new Date().toISOString();
      scheduleDebouncedUpdate((review) => ({
        ...review,
        bestThing: text,
        sourceWinId: null,
        sourceWinDate: null,
        updatedAt: now,
      }));
    },
    [scheduleDebouncedUpdate]
  );

  const updateReflection = useCallback(
    (text: string) => {
      const now = new Date().toISOString();
      scheduleDebouncedUpdate((review) => ({
        ...review,
        reflection: text,
        updatedAt: now,
      }));
    },
    [scheduleDebouncedUpdate]
  );

  const updateNextWeekFocus = useCallback(
    (text: string) => {
      const now = new Date().toISOString();
      scheduleDebouncedUpdate((review) => ({
        ...review,
        nextWeekFocus: text,
        updatedAt: now,
      }));
    },
    [scheduleDebouncedUpdate]
  );

  const crownWin = useCallback(
    (win: CrownWinInput) => {
      const now = new Date().toISOString();
      commitDiscrete((review) => ({
        ...review,
        bestThing: win.text,
        sourceWinId: win.id,
        sourceWinDate: win.date,
        updatedAt: now,
      }));
    },
    [commitDiscrete]
  );

  const clearCrown = useCallback(() => {
    const now = new Date().toISOString();
    commitDiscrete((review) => ({
      ...review,
      sourceWinId: null,
      sourceWinDate: null,
      updatedAt: now,
    }));
  }, [commitDiscrete]);

  const toggleClosed = useCallback(() => {
    const now = new Date().toISOString();
    commitDiscrete((review) =>
      review.status === "closed"
        ? {
            ...review,
            status: "open",
            closedAt: null,
            updatedAt: now,
          }
        : {
            ...review,
            status: "closed",
            closedAt: now,
            updatedAt: now,
          }
    );
  }, [commitDiscrete]);

  return {
    allReviews,
    activeWeekKey,
    activeReview,
    loading,
    loadError,
    saveState,
    openWeek,
    flushPending,
    reloadAll,
    updateBestThing,
    updateReflection,
    updateNextWeekFocus,
    crownWin,
    clearCrown,
    toggleClosed,
  };
}
