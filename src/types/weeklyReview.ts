export type WeeklyReviewStatus = "open" | "closed";

export type WeeklyReview = {
  weekKey: string;
  startDate: string;
  endDate: string;
  bestThing: string;
  sourceWinId: string | null;
  sourceWinDate: string | null;
  reflection: string;
  nextWeekFocus: string;
  status: WeeklyReviewStatus;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};
