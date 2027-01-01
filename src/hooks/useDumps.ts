import { useState, useEffect, useCallback } from "react";
import type { Dump, Task, TaskPreference } from "../types/dump";
import {
  getAllDumps,
  addDump as dbAddDump,
  updateDump as dbUpdateDump,
  deleteDump as dbDeleteDump,
  clearAllDumps as dbClearAllDumps,
  importDumps as dbImportDumps,
  type ImportMode,
} from "../db/database";

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export function getDefaultTitle(date: Date = new Date()): string {
  const monthName = date.toLocaleDateString("en-US", { month: "long" });
  const day = date.getDate();
  return `${monthName} ${day} — Brain Dump`;
}

export function useDumps() {
  const [dumps, setDumps] = useState<Dump[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDumps = useCallback(async () => {
    try {
      setError(null);
      const all = await getAllDumps();
      setDumps(all);
    } catch (e) {
      setError("Failed to load dumps from local storage.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDumps();
  }, [loadDumps]);

  const saveNewDump = useCallback(
    async (params: {
      title: string;
      content: string;
      tasks: Array<{ text: string; preference: TaskPreference }>;
    }): Promise<Dump> => {
      const now = Date.now();
      const validTasks: Task[] = params.tasks
        .filter((t) => t.text.trim().length > 0)
        .map((t) => ({
          id: generateId(),
          text: t.text.trim(),
          completed: false,
          preference: t.preference,
          createdAt: now,
          updatedAt: now,
        }));

      const newDump: Dump = {
        id: generateId(),
        title: params.title.trim() || getDefaultTitle(new Date(now)),
        content: params.content.trim(),
        tasks: validTasks,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await dbAddDump(newDump);
        setDumps((prev) => [newDump, ...prev.filter((d) => d.id !== newDump.id)]);
        return newDump;
      } catch (e) {
        setError("Failed to save brain dump.");
        console.error(e);
        throw e;
      }
    },
    []
  );

  const saveUpdatedDump = useCallback(
    async (updatedDump: Dump): Promise<void> => {
      const stamp = Date.now();
      const finalDump: Dump = {
        ...updatedDump,
        title: updatedDump.title.trim() || getDefaultTitle(new Date(updatedDump.createdAt)),
        content: updatedDump.content,
        updatedAt: stamp,
      };

      try {
        await dbUpdateDump(finalDump);
        setDumps((prev) =>
          prev.map((d) => (d.id === finalDump.id ? finalDump : d))
        );
      } catch (e) {
        setError("Failed to update brain dump.");
        console.error(e);
        throw e;
      }
    },
    []
  );

  const removeDump = useCallback(
    async (id: string): Promise<void> => {
      try {
        await dbDeleteDump(id);
        setDumps((prev) => prev.filter((d) => d.id !== id));
      } catch (e) {
        setError("Failed to delete dump.");
        console.error(e);
        throw e;
      }
    },
    []
  );

  const toggleTaskCompletion = useCallback(
    async (dumpId: string, taskId: string): Promise<void> => {
      const dump = dumps.find((d) => d.id === dumpId);
      if (!dump) return;

      const now = Date.now();
      const updatedTasks = dump.tasks.map((task) =>
        task.id === taskId
          ? { ...task, completed: !task.completed, updatedAt: now }
          : task
      );

      const updatedDump: Dump = {
        ...dump,
        tasks: updatedTasks,
        updatedAt: now,
      };

      await saveUpdatedDump(updatedDump);
    },
    [dumps, saveUpdatedDump]
  );

  const updateTaskPreference = useCallback(
    async (
      dumpId: string,
      taskId: string,
      preference: TaskPreference
    ): Promise<void> => {
      const dump = dumps.find((d) => d.id === dumpId);
      if (!dump) return;

      const now = Date.now();
      const updatedTasks = dump.tasks.map((task) =>
        task.id === taskId
          ? { ...task, preference, updatedAt: now }
          : task
      );

      const updatedDump: Dump = {
        ...dump,
        tasks: updatedTasks,
        updatedAt: now,
      };

      await saveUpdatedDump(updatedDump);
    },
    [dumps, saveUpdatedDump]
  );

  const addTaskToDump = useCallback(
    async (
      dumpId: string,
      taskData: { text: string; preference: TaskPreference }
    ): Promise<void> => {
      if (!taskData.text.trim()) return;
      const dump = dumps.find((d) => d.id === dumpId);
      if (!dump) return;

      const now = Date.now();
      const newTask: Task = {
        id: generateId(),
        text: taskData.text.trim(),
        completed: false,
        preference: taskData.preference,
        createdAt: now,
        updatedAt: now,
      };

      const updatedDump: Dump = {
        ...dump,
        tasks: [...dump.tasks, newTask],
        updatedAt: now,
      };

      await saveUpdatedDump(updatedDump);
    },
    [dumps, saveUpdatedDump]
  );

  const removeTaskFromDump = useCallback(
    async (dumpId: string, taskId: string): Promise<void> => {
      const dump = dumps.find((d) => d.id === dumpId);
      if (!dump) return;

      const now = Date.now();
      const updatedTasks = dump.tasks.filter((t) => t.id !== taskId);
      const updatedDump: Dump = {
        ...dump,
        tasks: updatedTasks,
        updatedAt: now,
      };

      await saveUpdatedDump(updatedDump);
    },
    [dumps, saveUpdatedDump]
  );

  const clearAll = useCallback(async (): Promise<void> => {
    try {
      await dbClearAllDumps();
      setDumps([]);
    } catch (e) {
      setError("Failed to clear data.");
      console.error(e);
      throw e;
    }
  }, []);

  const exportData = useCallback((): string => {
    return JSON.stringify(dumps, null, 2);
  }, [dumps]);

  const importData = useCallback(
    async (json: string, mode: ImportMode = "merge"): Promise<void> => {
      try {
        const parsed = JSON.parse(json);
        if (!Array.isArray(parsed)) {
          throw new Error("Invalid format: JSON backup must be an array of dumps.");
        }
        await dbImportDumps(parsed, mode);
        await loadDumps();
      } catch (e) {
        const message =
          e instanceof Error ? e.message : "Failed to import data.";
        setError(message);
        console.error(e);
        throw e;
      }
    },
    [loadDumps]
  );

  return {
    dumps,
    loading,
    error,
    setError,
    saveNewDump,
    saveUpdatedDump,
    removeDump,
    toggleTaskCompletion,
    updateTaskPreference,
    addTaskToDump,
    removeTaskFromDump,
    clearAll,
    exportData,
    importData,
    reload: loadDumps,
  };
}
