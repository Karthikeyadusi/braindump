import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";

export function hasDailyLogContent(log: DailyLog): boolean {
  return (
    log.wins.length > 0 ||
    log.losses.length > 0 ||
    log.summary.trim().length > 0 ||
    log.takeaway.trim().length > 0
  );
}

export function isQualifyingDailyLog(log: DailyLog): boolean {
  return log.status === "closed" || hasDailyLogContent(log);
}

export function isQualifyingWeeklyReview(review: WeeklyReview): boolean {
  return (
    review.status === "closed" ||
    review.bestThing.trim().length > 0 ||
    review.reflection.trim().length > 0 ||
    review.nextWeekFocus.trim().length > 0 ||
    review.sourceWinId !== null ||
    review.sourceWinDate !== null
  );
}

export function getWeekLogs(
  logs: DailyLog[],
  weekKey: string
): DailyLog[] {
  return logs
    .filter(
      (log) => log.weekKey === weekKey && isQualifyingDailyLog(log)
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function getWeekStats(
  logs: DailyLog[],
  weekKey: string
): { days: number; wins: number; losses: number } {
  const weekLogs = getWeekLogs(logs, weekKey);
  return {
    days: weekLogs.length,
    wins: weekLogs.reduce((total, log) => total + log.wins.length, 0),
    losses: weekLogs.reduce((total, log) => total + log.losses.length, 0),
  };
}

export function hasPre2027Logs(logs: DailyLog[]): boolean {
  return logs.some(
    (log) => log.date < "2027-01-01" && isQualifyingDailyLog(log)
  );
}
