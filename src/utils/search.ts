import type { DailyLog } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import type { Dump } from "../types/dump";
import {
  formatShortDateLabel,
  formatWeekRange,
} from "./date.ts";
import { isQualifyingDailyLog, isQualifyingWeeklyReview } from "./weekly.ts";

export type SearchFilter =
  | "all"
  | "wins"
  | "losses"
  | "summaries"
  | "weeks"
  | "dumps";

export type SearchResult = {
  id: string;
  kind: "day" | "week" | "dump";
  title: string;
  snippet: string;
  matchLabel: string;
  dateKey?: string;
  weekKey?: string;
  dumpId?: string;
};

const MAX_RESULTS = 100;
const MAX_SNIPPET_LENGTH = 140;

function tokenize(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function matchesTokens(text: string, tokens: string[]): boolean {
  const lower = text.toLowerCase();
  return tokens.every((token) => lower.includes(token));
}

function makeSnippet(text: string): string {
  const singleLine = text.trim().replace(/\s+/g, " ");
  if (singleLine.length <= MAX_SNIPPET_LENGTH) return singleLine;
  return `${singleLine.slice(0, MAX_SNIPPET_LENGTH).trimEnd()}…`;
}

function pickPreview(
  texts: string[],
  tokens: string[],
  fallback: string
): string {
  const allMatching = texts.find(
    (text) => text.trim().length > 0 && matchesTokens(text, tokens)
  );
  if (allMatching) return makeSnippet(allMatching);
  const firstNonEmpty = texts.find((text) => text.trim().length > 0);
  return makeSnippet(firstNonEmpty ?? fallback);
}

function dateSortValue(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function searchRecords(
  logs: DailyLog[],
  reviews: WeeklyReview[],
  dumps: Dump[],
  query: string,
  filter: SearchFilter = "all",
  hasPre2027Logs = false
): SearchResult[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const includeDays =
    filter === "all" ||
    filter === "wins" ||
    filter === "losses" ||
    filter === "summaries";
  const includeWeeks = filter === "all" || filter === "weeks";
  const includeDumps = filter === "all" || filter === "dumps";

  const sortable: Array<{ timestamp: number; result: SearchResult }> = [];

  if (includeDays) {
    for (const log of logs) {
      if (!isQualifyingDailyLog(log)) continue;

      const winTexts = log.wins.map((entry) => entry.text);
      const lossTexts = log.losses.map((entry) => entry.text);
      const summaryTexts = [log.summary, log.takeaway];

      let matchLabel: string | null = null;
      let snippetTexts: string[] = [];

      if (filter === "wins") {
        if (matchesTokens(winTexts.join("\n"), tokens)) {
          matchLabel = "Win";
          snippetTexts = winTexts;
        }
      } else if (filter === "losses") {
        if (matchesTokens(lossTexts.join("\n"), tokens)) {
          matchLabel = "Loss";
          snippetTexts = lossTexts;
        }
      } else if (filter === "summaries") {
        if (matchesTokens(summaryTexts.join("\n"), tokens)) {
          matchLabel = "Summary";
          snippetTexts = summaryTexts;
        }
      } else {
        if (matchesTokens(winTexts.join("\n"), tokens)) {
          matchLabel = "Win";
          snippetTexts = winTexts;
        } else if (matchesTokens(lossTexts.join("\n"), tokens)) {
          matchLabel = "Loss";
          snippetTexts = lossTexts;
        } else if (matchesTokens(summaryTexts.join("\n"), tokens)) {
          matchLabel = "Summary";
          snippetTexts = summaryTexts;
        }
      }

      if (!matchLabel) continue;
      sortable.push({
        timestamp: dateSortValue(log.date),
        result: {
          id: log.date,
          kind: "day",
          title: formatShortDateLabel(log.date),
          snippet: pickPreview(snippetTexts, tokens, log.date),
          matchLabel,
          dateKey: log.date,
        },
      });
    }
  }

  if (includeWeeks) {
    for (const review of reviews) {
      if (!isQualifyingWeeklyReview(review)) continue;
      const fields = [
        review.bestThing,
        review.reflection,
        review.nextWeekFocus,
      ];
      if (!matchesTokens(fields.join("\n"), tokens)) continue;
      const range = formatWeekRange(review.weekKey, hasPre2027Logs);
      sortable.push({
        timestamp: dateSortValue(review.endDate),
        result: {
          id: review.weekKey,
          kind: "week",
          title: `${range.title} · ${range.rangeLabel}`,
          snippet: pickPreview(fields, tokens, review.weekKey),
          matchLabel: "Week",
          weekKey: review.weekKey,
        },
      });
    }
  }

  if (includeDumps) {
    for (const dump of dumps) {
      const taskTexts = dump.tasks.map((task) => task.text);
      const fields = [dump.title, dump.content, ...taskTexts];
      if (!matchesTokens(fields.join("\n"), tokens)) continue;
      sortable.push({
        timestamp: dump.createdAt,
        result: {
          id: dump.id,
          kind: "dump",
          title: dump.title,
          snippet: pickPreview(fields, tokens, dump.title),
          matchLabel: "Dump",
          dumpId: dump.id,
        },
      });
    }
  }

  sortable.sort(
    (a, b) =>
      b.timestamp - a.timestamp || b.result.id.localeCompare(a.result.id)
  );

  return sortable.slice(0, MAX_RESULTS).map((item) => item.result);
}
