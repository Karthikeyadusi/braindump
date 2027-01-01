export type DailyLogEntry = {
  id: string;
  text: string;
  createdAt: string;
  updatedAt: string;
};

export type DailyLogStatus = "open" | "closed";

export type DailyLog = {
  date: string;
  monthKey: string;
  weekKey: string;
  wins: DailyLogEntry[];
  losses: DailyLogEntry[];
  summary: string;
  takeaway: string;
  status: DailyLogStatus;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};
