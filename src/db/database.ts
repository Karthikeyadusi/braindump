import { openDB, type IDBPDatabase } from "idb";
import type { Dump, Task, LegacyDump } from "../types/dump";
import type { DailyLog, DailyLogEntry } from "../types/dailyLog";
import type { WeeklyReview } from "../types/weeklyReview";
import {
  getISOWeekBounds,
  getISOWeekKey,
  getMonthKey,
} from "../utils/date.ts";

const DB_NAME = "braindump-db";
const DB_VERSION = 3;
const STORE_NAME = "dumps";
const DAILY_LOGS_STORE = "dailyLogs";
const WEEKLY_REVIEWS_STORE = "weeklyReviews";
const ISO_WEEK_KEY_PATTERN = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1 && !db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
        if (oldVersion < 2 && !db.objectStoreNames.contains(DAILY_LOGS_STORE)) {
          const store = db.createObjectStore(DAILY_LOGS_STORE, {
            keyPath: "date",
          });
          store.createIndex("monthKey", "monthKey");
          store.createIndex("weekKey", "weekKey");
          store.createIndex("updatedAt", "updatedAt");
        }
        if (
          oldVersion < 3 &&
          !db.objectStoreNames.contains(WEEKLY_REVIEWS_STORE)
        ) {
          const store = db.createObjectStore(WEEKLY_REVIEWS_STORE, {
            keyPath: "weekKey",
          });
          store.createIndex("endDate", "endDate");
          store.createIndex("updatedAt", "updatedAt");
        }
      },
    });
  }
  return dbPromise;
}

export function migrateRecord(raw: LegacyDump | any): Dump {
  const createdAt = typeof raw.createdAt === "number" ? raw.createdAt : Date.now();
  const updatedAt = typeof raw.updatedAt === "number" ? raw.updatedAt : createdAt;
  const d = new Date(createdAt);
  const dateStr = d.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  let title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "";
  if (!title) {
    title = `${dateStr} — Brain Dump`;
  }

  const tasks: Task[] = [];
  if (Array.isArray(raw.tasks)) {
    for (let i = 0; i < raw.tasks.length; i++) {
      const t = raw.tasks[i];
      if (t && typeof t === "object") {
        const pref = ["next", "soon", "later", "someday"].includes(t.preference)
          ? t.preference
          : "next";
        tasks.push({
          id: t.id ? String(t.id) : `${raw.id}-task-${i}-${Date.now()}`,
          text: String(t.text || ""),
          completed: Boolean(t.completed),
          preference: pref,
          createdAt: typeof t.createdAt === "number" ? t.createdAt : createdAt,
          updatedAt: typeof t.updatedAt === "number" ? t.updatedAt : updatedAt,
        });
      }
    }
  }

  return {
    id: String(raw.id),
    title,
    content: String(raw.content || ""),
    tasks,
    createdAt,
    updatedAt,
  };
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function normalizeDailyLogEntry(
  raw: unknown,
  fallbackTimestamp: string
): DailyLogEntry | null {
  let text = "";
  let id: string | null = null;
  let createdAt: string | null = null;
  let updatedAt: string | null = null;

  if (typeof raw === "string") {
    text = raw.trim();
  } else if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    text = typeof record.text === "string" ? record.text.trim() : "";
    id = asNonEmptyString(record.id);
    createdAt = asNonEmptyString(record.createdAt);
    updatedAt = asNonEmptyString(record.updatedAt);
  } else {
    return null;
  }

  if (!text) return null;

  return {
    id: id ?? crypto.randomUUID(),
    text,
    createdAt: createdAt ?? fallbackTimestamp,
    updatedAt: updatedAt ?? createdAt ?? fallbackTimestamp,
  };
}

function normalizeDailyLogEntries(
  raw: unknown,
  fallbackTimestamp: string
): DailyLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: DailyLogEntry[] = [];
  for (const item of raw) {
    const entry = normalizeDailyLogEntry(item, fallbackTimestamp);
    if (entry) entries.push(entry);
  }
  return entries;
}

function coerceText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}

export function normalizeWeeklyReview(raw: unknown): WeeklyReview {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid weekly review record.");
  }

  const record = raw as Record<string, unknown>;
  const weekKey = record.weekKey;
  if (typeof weekKey !== "string" || !ISO_WEEK_KEY_PATTERN.test(weekKey)) {
    throw new Error(
      "Invalid weekly review: weekKey must be a valid ISO week (YYYY-Www)."
    );
  }

  const { startDate, endDate } = getISOWeekBounds(weekKey);
  const now = new Date().toISOString();
  const createdAt = asNonEmptyString(record.createdAt) ?? now;
  const updatedAt = asNonEmptyString(record.updatedAt) ?? createdAt;
  const rawSourceWinId = asNonEmptyString(record.sourceWinId);
  const rawSourceWinDate = asNonEmptyString(record.sourceWinDate);
  const sourceWinDate =
    rawSourceWinDate !== null && DATE_KEY_PATTERN.test(rawSourceWinDate)
      ? rawSourceWinDate
      : null;
  const hasLinkedSource = rawSourceWinId !== null && sourceWinDate !== null;
  const status = record.status === "closed" ? "closed" : "open";

  return {
    weekKey,
    startDate,
    endDate,
    bestThing: coerceText(record.bestThing),
    sourceWinId: hasLinkedSource ? rawSourceWinId : null,
    sourceWinDate: hasLinkedSource ? sourceWinDate : null,
    reflection: coerceText(record.reflection),
    nextWeekFocus: coerceText(record.nextWeekFocus),
    status,
    createdAt,
    updatedAt,
    closedAt:
      status === "closed" ? asNonEmptyString(record.closedAt) : null,
  };
}

export function normalizeDailyLog(raw: unknown): DailyLog {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid daily log record.");
  }

  const record = raw as Record<string, unknown>;
  const date = record.date;
  if (typeof date !== "string" || !DATE_KEY_PATTERN.test(date)) {
    throw new Error("Invalid daily log: date must match YYYY-MM-DD.");
  }
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new Error("Invalid daily log: date is not a real calendar day.");
  }

  const now = new Date().toISOString();
  const createdAt = asNonEmptyString(record.createdAt) ?? now;
  const updatedAt = asNonEmptyString(record.updatedAt) ?? createdAt;
  const summary =
    typeof record.summary === "string"
      ? record.summary
      : record.summary == null
        ? ""
        : String(record.summary);
  const takeaway =
    typeof record.takeaway === "string" ? record.takeaway.trim() : "";
  const status = record.status === "closed" ? "closed" : "open";

  return {
    date,
    monthKey: getMonthKey(date),
    weekKey: getISOWeekKey(date),
    wins: normalizeDailyLogEntries(record.wins, createdAt),
    losses: normalizeDailyLogEntries(record.losses, createdAt),
    summary,
    takeaway,
    status,
    createdAt,
    updatedAt,
    closedAt:
      status === "closed" ? asNonEmptyString(record.closedAt) : null,
  };
}

export async function getDailyLog(date: string): Promise<DailyLog | undefined> {
  const db = await getDB();
  const raw = await db.get(DAILY_LOGS_STORE, date);
  if (!raw) return undefined;
  return normalizeDailyLog(raw);
}

export async function putDailyLog(log: DailyLog): Promise<void> {
  const db = await getDB();
  await db.put(DAILY_LOGS_STORE, normalizeDailyLog(log));
}

export async function getAllDailyLogs(): Promise<DailyLog[]> {
  const db = await getDB();
  const rawLogs = await db.getAll(DAILY_LOGS_STORE);
  return rawLogs
    .map((raw) => normalizeDailyLog(raw))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getWeeklyReview(
  weekKey: string
): Promise<WeeklyReview | undefined> {
  const db = await getDB();
  const raw = await db.get(WEEKLY_REVIEWS_STORE, weekKey);
  if (!raw) return undefined;
  return normalizeWeeklyReview(raw);
}

export async function putWeeklyReview(review: WeeklyReview): Promise<void> {
  const db = await getDB();
  await db.put(WEEKLY_REVIEWS_STORE, normalizeWeeklyReview(review));
}

export async function getAllWeeklyReviews(): Promise<WeeklyReview[]> {
  const db = await getDB();
  const rawReviews = await db.getAll(WEEKLY_REVIEWS_STORE);
  return rawReviews
    .map((raw) => normalizeWeeklyReview(raw))
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

export async function getAllDumps(): Promise<Dump[]> {
  const db = await getDB();
  const allRaw = await db.getAll(STORE_NAME);

  let needsSave = false;
  const migrated: Dump[] = [];

  for (const item of allRaw) {
    const isOld = !item.title || !Array.isArray(item.tasks) || "status" in item;
    const clean = migrateRecord(item);
    migrated.push(clean);
    if (isOld) {
      needsSave = true;
    }
  }

  // If any old records were found, persist the migrated versions back safely
  if (needsSave) {
    const tx = db.transaction(STORE_NAME, "readwrite");
    for (const dump of migrated) {
      await tx.store.put(dump);
    }
    await tx.done;
  }

  return migrated.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getDumpById(id: string): Promise<Dump | undefined> {
  const db = await getDB();
  const raw = await db.get(STORE_NAME, id);
  if (!raw) return undefined;
  return migrateRecord(raw);
}

export async function addDump(dump: Dump): Promise<void> {
  const db = await getDB();
  await db.add(STORE_NAME, dump);
}

export async function updateDump(dump: Dump): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, dump);
}

export async function deleteDump(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE_NAME, id);
}

export async function clearAllDumps(): Promise<void> {
  const db = await getDB();
  await db.clear(STORE_NAME);
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    [STORE_NAME, DAILY_LOGS_STORE, WEEKLY_REVIEWS_STORE],
    "readwrite"
  );
  await tx.objectStore(STORE_NAME).clear();
  await tx.objectStore(DAILY_LOGS_STORE).clear();
  await tx.objectStore(WEEKLY_REVIEWS_STORE).clear();
  await tx.done;
}

export type ImportMode = "merge" | "replace";

export type BackupStoreName = "dumps" | "dailyLogs" | "weeklyReviews";

export type BackupV3 = {
  app: "braindump";
  schemaVersion: 3;
  exportedAt: string;
  dumps: Dump[];
  dailyLogs: DailyLog[];
  weeklyReviews: WeeklyReview[];
};

export type ParsedBackup = {
  version: 1 | 2 | 3;
  dumps: Dump[];
  dailyLogs: DailyLog[];
  weeklyReviews: WeeklyReview[];
  stores: BackupStoreName[];
};

function validateAndMigrateDumps(rawDumps: unknown[]): Dump[] {
  const migrated: Dump[] = [];
  for (const raw of rawDumps) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("Invalid backup: every entry must be an object.");
    }
    const id = (raw as { id?: unknown }).id;
    if (
      (typeof id !== "string" && typeof id !== "number") ||
      String(id).trim() === ""
    ) {
      throw new Error("Invalid backup: every dump must have a valid id.");
    }
    migrated.push(migrateRecord(raw as LegacyDump));
  }
  return migrated;
}

function validateAndNormalizeDailyLogs(rawLogs: unknown[]): DailyLog[] {
  return rawLogs.map((raw) => normalizeDailyLog(raw));
}

function validateAndNormalizeWeeklyReviews(
  rawReviews: unknown[]
): WeeklyReview[] {
  return rawReviews.map((raw) => normalizeWeeklyReview(raw));
}

export async function importDumps(
  rawDumps: unknown,
  mode: ImportMode
): Promise<void> {
  if (!Array.isArray(rawDumps)) {
    throw new Error("Invalid format: JSON backup must be an array of dumps.");
  }

  const migrated = validateAndMigrateDumps(rawDumps);

  const db = await getDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  if (mode === "replace") {
    await tx.store.clear();
  }
  for (const dump of migrated) {
    await tx.store.put(dump);
  }
  await tx.done;
}

export function parseBackup(raw: unknown): ParsedBackup {
  if (Array.isArray(raw)) {
    return {
      version: 1,
      dumps: validateAndMigrateDumps(raw),
      dailyLogs: [],
      weeklyReviews: [],
      stores: ["dumps"],
    };
  }

  if (raw === null || typeof raw !== "object") {
    throw new Error("Invalid backup format.");
  }

  const envelope = raw as Record<string, unknown>;
  if (envelope.app !== "braindump") {
    throw new Error("Unsupported backup format.");
  }

  if (envelope.schemaVersion === 2) {
    if (!Array.isArray(envelope.dumps) || !Array.isArray(envelope.dailyLogs)) {
      throw new Error("Invalid backup: dumps and dailyLogs must be arrays.");
    }
    return {
      version: 2,
      dumps: validateAndMigrateDumps(envelope.dumps),
      dailyLogs: validateAndNormalizeDailyLogs(envelope.dailyLogs),
      weeklyReviews: [],
      stores: ["dumps", "dailyLogs"],
    };
  }

  if (envelope.schemaVersion === 3) {
    if (
      !Array.isArray(envelope.dumps) ||
      !Array.isArray(envelope.dailyLogs) ||
      !Array.isArray(envelope.weeklyReviews)
    ) {
      throw new Error(
        "Invalid backup: dumps, dailyLogs, and weeklyReviews must be arrays."
      );
    }
    return {
      version: 3,
      dumps: validateAndMigrateDumps(envelope.dumps),
      dailyLogs: validateAndNormalizeDailyLogs(envelope.dailyLogs),
      weeklyReviews: validateAndNormalizeWeeklyReviews(
        envelope.weeklyReviews
      ),
      stores: ["dumps", "dailyLogs", "weeklyReviews"],
    };
  }

  throw new Error("Unsupported backup format.");
}

export async function exportBackup(): Promise<BackupV3> {
  const [dumps, dailyLogs, weeklyReviews] = await Promise.all([
    getAllDumps(),
    getAllDailyLogs(),
    getAllWeeklyReviews(),
  ]);
  return {
    app: "braindump",
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    dumps,
    dailyLogs,
    weeklyReviews,
  };
}

export async function importBackup(
  raw: unknown,
  mode: ImportMode
): Promise<void> {
  const parsed = parseBackup(raw);
  const db = await getDB();
  const tx = db.transaction(parsed.stores, "readwrite");

  if (mode === "replace") {
    for (const storeName of parsed.stores) {
      await tx.objectStore(storeName).clear();
    }
  }

  if (parsed.stores.includes("dumps")) {
    const dumpsStore = tx.objectStore(STORE_NAME);
    for (const dump of parsed.dumps) {
      await dumpsStore.put(dump);
    }
  }

  if (parsed.stores.includes("dailyLogs")) {
    const logsStore = tx.objectStore(DAILY_LOGS_STORE);
    for (const log of parsed.dailyLogs) {
      await logsStore.put(log);
    }
  }

  if (parsed.stores.includes("weeklyReviews")) {
    const reviewsStore = tx.objectStore(WEEKLY_REVIEWS_STORE);
    for (const review of parsed.weeklyReviews) {
      await reviewsStore.put(review);
    }
  }

  await tx.done;
}
