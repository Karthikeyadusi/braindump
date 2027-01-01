import type { DailyLog } from "../types/dailyLog";
import {
  formatShortDateLabel,
  shiftDateKey,
} from "./date.ts";
import { isQualifyingDailyLog } from "./weekly.ts";

export type LookbackMemoryKind = "win" | "takeaway";

export type LookbackMemory = {
  kind: LookbackMemoryKind;
  text: string;
  dateKey: string;
  label: string;
};

function getLogMemory(log: DailyLog): {
  kind: LookbackMemoryKind;
  text: string;
} | null {
  const win = log.wins.find((entry) => entry.text.trim().length > 0);
  if (win) {
    return { kind: "win", text: win.text.trim() };
  }
  const takeaway = log.takeaway.trim();
  if (takeaway) {
    return { kind: "takeaway", text: takeaway };
  }
  return null;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickExactLookback(
  byDate: Map<string, DailyLog>,
  dateKey: string,
  label: string
): LookbackMemory | null {
  const log = byDate.get(dateKey);
  if (!log || !isQualifyingDailyLog(log)) return null;
  const memory = getLogMemory(log);
  if (!memory) return null;
  return { ...memory, dateKey, label };
}

export function pickLookbackMemory(
  logs: DailyLog[],
  todayDateKey: string
): LookbackMemory | null {
  const byDate = new Map(logs.map((log) => [log.date, log]));

  const thirtyDaysAgo = shiftDateKey(todayDateKey, -30);
  const thirtyDayMemory = pickExactLookback(
    byDate,
    thirtyDaysAgo,
    "30 days ago"
  );
  if (thirtyDayMemory) return thirtyDayMemory;

  const sevenDaysAgo = shiftDateKey(todayDateKey, -7);
  const sevenDayMemory = pickExactLookback(
    byDate,
    sevenDaysAgo,
    "7 days ago"
  );
  if (sevenDayMemory) return sevenDayMemory;

  const olderLogs = logs
    .filter(
      (log) => log.date < todayDateKey && isQualifyingDailyLog(log)
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const olderWinLogs = olderLogs.filter((log) =>
    log.wins.some((entry) => entry.text.trim().length > 0)
  );
  const olderCandidates =
    olderWinLogs.length > 0
      ? olderWinLogs
      : olderLogs.filter((log) => log.takeaway.trim().length > 0);

  if (olderCandidates.length === 0) return null;

  const selected =
    olderCandidates[hashString(todayDateKey) % olderCandidates.length];
  const memory = getLogMemory(selected);
  if (!memory) return null;

  return {
    ...memory,
    dateKey: selected.date,
    label: `From ${formatShortDateLabel(selected.date)}`,
  };
}
