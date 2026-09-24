import { openDB, type IDBPDatabase } from "idb";
import type { Dump, Task, LegacyDump } from "../types/dump";

const DB_NAME = "braindump-db";
const DB_VERSION = 1;
const STORE_NAME = "dumps";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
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

export async function importDumps(rawDumps: any[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  for (const raw of rawDumps) {
    if (raw && typeof raw === "object" && raw.id) {
      const clean = migrateRecord(raw);
      await tx.store.put(clean);
    }
  }
  await tx.done;
}
