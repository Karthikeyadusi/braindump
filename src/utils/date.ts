export function formatDumpTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  if (isToday) {
    return `Today · ${timeStr}`;
  }

  if (isYesterday) {
    return `Yesterday · ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });

  return `${dateStr} · ${timeStr}`;
}

export function formatFullDumpDate(timestamp: number): { date: string; time: string } {
  const date = new Date(timestamp);
  const dateStr = date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return { date: dateStr, time: timeStr };
}

export const DAY_CUTOFF_STORAGE_KEY = "braindump-day-cutoff-hour";
export const DEFAULT_DAY_CUTOFF_HOUR = 4;
export const MAX_DAY_CUTOFF_HOUR = 12;

function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day };
}

export function clampCutoffHour(hour: number): number {
  if (!Number.isFinite(hour)) return DEFAULT_DAY_CUTOFF_HOUR;
  return Math.min(MAX_DAY_CUTOFF_HOUR, Math.max(0, Math.trunc(hour)));
}

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  return formatLocalDateKey(new Date(year, month - 1, day + deltaDays));
}

export function getLogicalDateKey(
  now: Date = new Date(),
  cutoffHour: number = DEFAULT_DAY_CUTOFF_HOUR
): string {
  const cutoff = clampCutoffHour(cutoffHour);
  const calendarKey = formatLocalDateKey(now);
  if (now.getHours() < cutoff) {
    return shiftDateKey(calendarKey, -1);
  }
  return calendarKey;
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getISOWeekKey(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayNumber = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNumber);
  const isoYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7
  );
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

export function formatDisplayDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getStoredCutoffHour(): number {
  try {
    const stored = localStorage.getItem(DAY_CUTOFF_STORAGE_KEY);
    if (stored !== null) {
      const parsed = Number(stored);
      if (Number.isFinite(parsed)) return clampCutoffHour(parsed);
    }
  } catch {
    return DEFAULT_DAY_CUTOFF_HOUR;
  }
  return DEFAULT_DAY_CUTOFF_HOUR;
}

export function setStoredCutoffHour(hour: number): void {
  try {
    localStorage.setItem(DAY_CUTOFF_STORAGE_KEY, String(clampCutoffHour(hour)));
  } catch {
    return;
  }
}
