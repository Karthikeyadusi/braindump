export type TaskPreference = "next" | "soon" | "later" | "someday";

export const PREFERENCE_ORDER: Record<TaskPreference, number> = {
  next: 0,
  soon: 1,
  later: 2,
  someday: 3,
};

export type Task = {
  id: string;
  text: string;
  completed: boolean;
  preference: TaskPreference;
  createdAt: number;
  updatedAt: number;
};

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) ||
      PREFERENCE_ORDER[a.preference] - PREFERENCE_ORDER[b.preference]
  );
}

export type Dump = {
  id: string;
  title: string;
  content: string;
  tasks: Task[];
  createdAt: number;
  updatedAt: number;
};

// Legacy schema type for backward compatibility during migration and JSON import
export type LegacyDump = {
  id: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  status?: string;
  title?: string;
  tasks?: Task[];
};
