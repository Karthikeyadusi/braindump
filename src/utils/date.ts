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
export const LAST_BACKUP_STORAGE_KEY = "braindump-last-backup-at";
export const DISMISSED_REVIEW_WEEK_STORAGE_KEY =
  "braindump-dismissed-review-week";
const MS_PER_DAY = 86_400_000;
const ISO_WEEK_KEY_PATTERN = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/;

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

function formatUTCDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getISOWeekBounds(weekKey: string): {
  startDate: string;
  endDate: string;
} {
  const match = ISO_WEEK_KEY_PATTERN.exec(weekKey);
  if (!match) {
    throw new Error(`Invalid ISO week key: ${weekKey}`);
  }

  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4DayNumber = jan4.getUTCDay() || 7;
  const weekOneMonday = new Date(
    jan4.getTime() - (jan4DayNumber - 1) * MS_PER_DAY
  );
  const monday = new Date(
    weekOneMonday.getTime() + (week - 1) * 7 * MS_PER_DAY
  );
  const sunday = new Date(monday.getTime() + 6 * MS_PER_DAY);
  const startDate = formatUTCDateKey(monday);
  const endDate = formatUTCDateKey(sunday);

  if (
    getISOWeekKey(startDate) !== weekKey ||
    getISOWeekKey(endDate) !== weekKey
  ) {
    throw new Error(`Invalid ISO week key: ${weekKey}`);
  }

  return { startDate, endDate };
}

export function shiftISOWeekKey(weekKey: string, deltaWeeks: number): string {
  if (!Number.isFinite(deltaWeeks)) {
    throw new Error("deltaWeeks must be a finite number.");
  }
  const { startDate } = getISOWeekBounds(weekKey);
  const { year, month, day } = parseDateKey(startDate);
  const shifted = new Date(
    Date.UTC(year, month - 1, day + Math.trunc(deltaWeeks) * 7)
  );
  return getISOWeekKey(formatUTCDateKey(shifted));
}

export function getPreviousISOWeekKey(weekKey: string): string {
  return shiftISOWeekKey(weekKey, -1);
}

export function getTargetReviewWeekKey(
  logicalDateKey: string
): string | null {
  const { year, month, day } = parseDateKey(logicalDateKey);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const dayOfWeek = date.getUTCDay();
  const currentWeekKey = getISOWeekKey(logicalDateKey);
  if (dayOfWeek === 0) return currentWeekKey;
  if (dayOfWeek === 1 || dayOfWeek === 2) {
    return getPreviousISOWeekKey(currentWeekKey);
  }
  return null;
}

export function formatShortDateLabel(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatWeekRange(
  weekKey: string,
  hasPre2027Logs = false
): { title: string; rangeLabel: string; isKickoff: boolean } {
  const bounds = getISOWeekBounds(weekKey);
  const isKickoff = weekKey === "2026-W53" && !hasPre2027Logs;
  const displayStartKey = isKickoff ? "2027-01-01" : bounds.startDate;
  const start = parseDateKey(displayStartKey);
  const end = parseDateKey(bounds.endDate);
  const startMonth = new Date(Date.UTC(start.year, start.month - 1, 1))
    .toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const endMonth = new Date(Date.UTC(end.year, end.month - 1, 1))
    .toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

  let rangeLabel: string;
  if (start.year === end.year && start.month === end.month) {
    rangeLabel = `${startMonth} ${start.day}–${end.day}, ${end.year}`;
  } else if (start.year === end.year) {
    rangeLabel = `${startMonth} ${start.day} – ${endMonth} ${end.day}, ${end.year}`;
  } else {
    rangeLabel = `${startMonth} ${start.day}, ${start.year} – ${endMonth} ${end.day}, ${end.year}`;
  }

  const match = ISO_WEEK_KEY_PATTERN.exec(weekKey);
  const title = isKickoff
    ? "Kickoff Week"
    : `Week ${Number(match?.[2])}, ${match?.[1]}`;

  return { title, rangeLabel, isKickoff };
}

export function isBackupStale(
  lastBackupIso: string | null,
  now: Date = new Date(),
  maxAgeDays: number = 7
): boolean {
  if (!lastBackupIso) return true;
  const timestamp = Date.parse(lastBackupIso);
  if (!Number.isFinite(timestamp)) return true;
  return now.getTime() - timestamp > maxAgeDays * MS_PER_DAY;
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
