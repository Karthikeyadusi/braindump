export type TaskPreference = "next" | "soon" | "later" | "someday";

export type Task = {
  id: string;
  text: string;
  completed: boolean;
  preference: TaskPreference;
  createdAt: number;
  updatedAt: number;
};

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
