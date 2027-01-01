import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDailyLog,
  normalizeWeeklyReview,
  parseBackup,
} from "../src/db/database.ts";
import {
  clampCutoffHour,
  formatLocalDateKey,
  formatShortDateLabel,
  formatWeekRange,
  getISOWeekBounds,
  getISOWeekKey,
  getLogicalDateKey,
  getMonthKey,
  getPreviousISOWeekKey,
  getTargetReviewWeekKey,
  isBackupStale,
  shiftDateKey,
  shiftISOWeekKey,
} from "../src/utils/date.ts";
import {
  hasDailyLogContent,
  isQualifyingDailyLog,
} from "../src/utils/weekly.ts";

test("date keys shift across month, year, and leap boundaries", () => {
  assert.equal(shiftDateKey("2026-03-01", -1), "2026-02-28");
  assert.equal(shiftDateKey("2028-03-01", -1), "2028-02-29");
  assert.equal(shiftDateKey("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(getMonthKey("2026-03-09"), "2026-03");
});

test("ISO week keys handle year boundaries", () => {
  assert.equal(getISOWeekKey("2027-01-01"), "2026-W53");
  assert.equal(getISOWeekKey("2027-01-04"), "2027-W01");
  assert.equal(getISOWeekKey("2026-12-31"), "2026-W53");
  assert.equal(getISOWeekKey("2028-01-01"), "2027-W52");
});

test("logical date respects the day cutoff", () => {
  assert.equal(
    getLogicalDateKey(new Date(2026, 2, 1, 2, 0), 4),
    "2026-02-28"
  );
  assert.equal(
    getLogicalDateKey(new Date(2026, 2, 1, 4, 0), 4),
    "2026-03-01"
  );
  assert.equal(
    getLogicalDateKey(new Date(2026, 2, 1, 2, 0), 0),
    "2026-03-01"
  );
  assert.equal(
    getLogicalDateKey(new Date(2026, 0, 1, 1, 0), 4),
    "2025-12-31"
  );
  assert.equal(getLogicalDateKey(new Date(2026, 0, 1, 12, 0), 6), "2026-01-01");
  assert.equal(formatLocalDateKey(new Date(2026, 0, 5)), "2026-01-05");
});

test("cutoff hours clamp safely", () => {
  assert.equal(clampCutoffHour(-3), 0);
  assert.equal(clampCutoffHour(99), 12);
  assert.equal(clampCutoffHour(Number.NaN), 4);
  assert.equal(clampCutoffHour(4.9), 4);
});

test("normalizeDailyLog rebuilds keys and normalizes entries", () => {
  const normalized = normalizeDailyLog({
    date: "2027-01-01",
    monthKey: "wrong",
    weekKey: "wrong",
    wins: ["  finished draft  ", "", null, { text: "  walked  ", id: "w-1" }, 42],
    losses: "not-an-array",
    summary: "  A calm day.  ",
    takeaway: "  Remember the walk  ",
    status: "unexpected",
    createdAt: "2027-01-01T10:00:00.000Z",
    updatedAt: "2027-01-01T11:00:00.000Z",
    closedAt: "2027-01-01T12:00:00.000Z",
  });

  assert.equal(normalized.monthKey, "2027-01");
  assert.equal(normalized.weekKey, "2026-W53");
  assert.equal(normalized.wins.length, 2);
  assert.equal(normalized.wins[0].text, "finished draft");
  assert.equal(normalized.wins[1].id, "w-1");
  assert.equal(normalized.wins[1].createdAt, "2027-01-01T10:00:00.000Z");
  assert.deepEqual(normalized.losses, []);
  assert.equal(normalized.summary, "  A calm day.  ");
  assert.equal(normalized.takeaway, "Remember the walk");
  assert.equal(normalized.status, "open");
  assert.equal(normalized.closedAt, null);
});

test("normalizeDailyLog defaults missing or non-string takeaways", () => {
  const missing = normalizeDailyLog({ date: "2027-01-01" });
  assert.equal(missing.takeaway, "");

  const numeric = normalizeDailyLog({ date: "2027-01-01", takeaway: 42 });
  assert.equal(numeric.takeaway, "");

  const objectValue = normalizeDailyLog({
    date: "2027-01-01",
    takeaway: { text: "nope" },
  });
  assert.equal(objectValue.takeaway, "");

  const whitespace = normalizeDailyLog({
    date: "2027-01-01",
    takeaway: "   ",
  });
  assert.equal(whitespace.takeaway, "");
});

test("daily content and qualifying checks count a takeaway-only log", () => {
  const takeawayOnly = normalizeDailyLog({
    date: "2027-01-01",
    takeaway: "  Worth remembering  ",
  });
  assert.equal(takeawayOnly.summary, "");
  assert.equal(takeawayOnly.wins.length, 0);
  assert.equal(takeawayOnly.losses.length, 0);
  assert.equal(hasDailyLogContent(takeawayOnly), true);
  assert.equal(isQualifyingDailyLog(takeawayOnly), true);

  const empty = normalizeDailyLog({ date: "2027-01-01" });
  assert.equal(hasDailyLogContent(empty), false);
  assert.equal(isQualifyingDailyLog(empty), false);
});

test("normalizeDailyLog preserves a valid closed state", () => {
  const normalized = normalizeDailyLog({
    date: "2026-12-31",
    wins: [],
    losses: [],
    summary: "",
    status: "closed",
    closedAt: "2027-01-01T02:30:00.000Z",
  });

  assert.equal(normalized.status, "closed");
  assert.equal(normalized.closedAt, "2027-01-01T02:30:00.000Z");
  assert.equal(normalized.monthKey, "2026-12");
  assert.equal(normalized.weekKey, "2026-W53");
  assert.equal(normalized.takeaway, "");
});

test("normalizeDailyLog rejects invalid dates and records", () => {
  assert.throws(() => normalizeDailyLog(null));
  assert.throws(() => normalizeDailyLog({ date: "01-01-2026" }));
  assert.throws(() => normalizeDailyLog({ date: "2026-02-30" }));
  assert.throws(() => normalizeDailyLog({ date: "2026-13-01" }));
});

test("ISO week bounds resolve Mondays and Sundays and reject invalid weeks", () => {
  assert.deepEqual(getISOWeekBounds("2026-W53"), {
    startDate: "2026-12-28",
    endDate: "2027-01-03",
  });
  assert.deepEqual(getISOWeekBounds("2027-W01"), {
    startDate: "2027-01-04",
    endDate: "2027-01-10",
  });
  assert.throws(() => getISOWeekBounds("2027-W53"));
  assert.throws(() => getISOWeekBounds("2027-W00"));
  assert.throws(() => getISOWeekBounds("2027-01"));
});

test("ISO week shifting crosses year boundaries", () => {
  assert.equal(shiftISOWeekKey("2026-W53", 1), "2027-W01");
  assert.equal(getPreviousISOWeekKey("2027-W01"), "2026-W53");
  assert.equal(getPreviousISOWeekKey("2026-W53"), "2026-W52");
});

test("target review week follows Sunday and Monday/Tuesday rules", () => {
  assert.equal(getTargetReviewWeekKey("2027-01-03"), "2026-W53");
  assert.equal(getTargetReviewWeekKey("2027-01-04"), "2026-W53");
  assert.equal(getTargetReviewWeekKey("2027-01-05"), "2026-W53");
  assert.equal(getTargetReviewWeekKey("2027-01-06"), null);
  assert.equal(getTargetReviewWeekKey("2027-01-02"), null);
  assert.equal(
    getLogicalDateKey(new Date(2027, 0, 4, 1, 0), 4),
    "2027-01-03"
  );
  assert.equal(
    getTargetReviewWeekKey(getLogicalDateKey(new Date(2027, 0, 4, 1, 0), 4)),
    "2026-W53"
  );
});

test("week display formatting handles kickoff and normal weeks", () => {
  assert.deepEqual(formatWeekRange("2026-W53", false), {
    title: "Kickoff Week",
    rangeLabel: "Jan 1–3, 2027",
    isKickoff: true,
  });
  assert.deepEqual(formatWeekRange("2026-W53", true), {
    title: "Week 53, 2026",
    rangeLabel: "Dec 28, 2026 – Jan 3, 2027",
    isKickoff: false,
  });
  assert.deepEqual(formatWeekRange("2027-W01"), {
    title: "Week 1, 2027",
    rangeLabel: "Jan 4–10, 2027",
    isKickoff: false,
  });
  assert.equal(formatShortDateLabel("2027-01-01"), "Fri, Jan 1");
});

test("isBackupStale handles missing, old, and recent backups", () => {
  const now = new Date("2027-01-10T12:00:00.000Z");
  assert.equal(isBackupStale(null, now), true);
  assert.equal(isBackupStale("not-a-date", now), true);
  assert.equal(isBackupStale("2027-01-04T12:00:00.000Z", now), false);
  assert.equal(isBackupStale("2027-01-02T12:00:00.000Z", now), true);
});

test("normalizeWeeklyReview preserves valid fields and recomputes bounds", () => {
  const review = normalizeWeeklyReview({
    weekKey: "2026-W53",
    startDate: "2020-01-01",
    endDate: "2020-01-02",
    bestThing: "Finished the draft",
    sourceWinId: "win-1",
    sourceWinDate: "2027-01-01",
    reflection: "Steady week",
    nextWeekFocus: "Keep mornings clear",
    status: "closed",
    createdAt: "2027-01-03T10:00:00.000Z",
    updatedAt: "2027-01-03T11:00:00.000Z",
    closedAt: "2027-01-03T12:00:00.000Z",
  });

  assert.equal(review.startDate, "2026-12-28");
  assert.equal(review.endDate, "2027-01-03");
  assert.equal(review.bestThing, "Finished the draft");
  assert.equal(review.sourceWinId, "win-1");
  assert.equal(review.sourceWinDate, "2027-01-01");
  assert.equal(review.status, "closed");
  assert.equal(review.closedAt, "2027-01-03T12:00:00.000Z");
});

test("normalizeWeeklyReview defaults missing optional fields", () => {
  const review = normalizeWeeklyReview({ weekKey: "2027-W01" });

  assert.equal(review.startDate, "2027-01-04");
  assert.equal(review.endDate, "2027-01-10");
  assert.equal(review.bestThing, "");
  assert.equal(review.reflection, "");
  assert.equal(review.nextWeekFocus, "");
  assert.equal(review.sourceWinId, null);
  assert.equal(review.sourceWinDate, null);
  assert.equal(review.status, "open");
  assert.equal(review.closedAt, null);
  assert.equal(typeof review.createdAt, "string");
  assert.equal(typeof review.updatedAt, "string");
});

test("normalizeWeeklyReview coerces text and status fields", () => {
  const review = normalizeWeeklyReview({
    weekKey: "2027-W01",
    bestThing: 123,
    reflection: null,
    nextWeekFocus: "  focus  ",
    status: "CLOSED",
    closedAt: "2027-01-10T12:00:00.000Z",
  });

  assert.equal(review.bestThing, "123");
  assert.equal(review.reflection, "");
  assert.equal(review.nextWeekFocus, "  focus  ");
  assert.equal(review.status, "open");
  assert.equal(review.closedAt, null);
});

test("normalizeWeeklyReview nulls unpaired or invalid source links", () => {
  const cases = [
    { sourceWinId: "w-1" },
    { sourceWinDate: "2027-01-01" },
    { sourceWinId: "w-1", sourceWinDate: "2027/01/01" },
    { sourceWinId: "", sourceWinDate: "2027-01-01" },
    { sourceWinId: "w-1", sourceWinDate: "2027-1-1" },
  ];
  for (const fields of cases) {
    const review = normalizeWeeklyReview({
      weekKey: "2027-W01",
      ...fields,
    });
    assert.equal(review.sourceWinId, null);
    assert.equal(review.sourceWinDate, null);
  }

  const valid = normalizeWeeklyReview({
    weekKey: "2027-W01",
    sourceWinId: "w-1",
    sourceWinDate: "2027-01-05",
  });
  assert.equal(valid.sourceWinId, "w-1");
  assert.equal(valid.sourceWinDate, "2027-01-05");
});

test("normalizeWeeklyReview rejects malformed or invalid ISO week keys", () => {
  assert.throws(() => normalizeWeeklyReview(null));
  assert.throws(() => normalizeWeeklyReview({}));
  assert.throws(() => normalizeWeeklyReview({ weekKey: "2027-W53" }));
  assert.throws(() => normalizeWeeklyReview({ weekKey: "2027-W54" }));
  assert.throws(() => normalizeWeeklyReview({ weekKey: "2027-W00" }));
  assert.throws(() => normalizeWeeklyReview({ weekKey: "2027-01" }));
});

const sampleDump = {
  id: "d-1",
  title: "Test Dump",
  content: "Thought",
  tasks: [],
  createdAt: 1727184000000,
  updatedAt: 1727184000000,
};

const sampleDailyLog = {
  date: "2027-01-01",
  wins: ["First win"],
  losses: [],
  summary: "Good day",
};

const sampleWeeklyReview = {
  weekKey: "2026-W53",
  bestThing: "First win",
  status: "open",
};

test("backup parser accepts v3, v2, and legacy v1 backups with scoped stores", () => {
  const v3 = parseBackup({
    app: "braindump",
    schemaVersion: 3,
    exportedAt: "2027-01-04T00:00:00.000Z",
    dumps: [sampleDump],
    dailyLogs: [sampleDailyLog],
    weeklyReviews: [sampleWeeklyReview],
  });
  assert.equal(v3.version, 3);
  assert.deepEqual(v3.stores, ["dumps", "dailyLogs", "weeklyReviews"]);
  assert.equal(v3.dumps.length, 1);
  assert.equal(v3.dailyLogs.length, 1);
  assert.equal(v3.dailyLogs[0].takeaway, "");
  assert.equal(v3.weeklyReviews.length, 1);
  assert.equal(v3.weeklyReviews[0].startDate, "2026-12-28");
  assert.equal(v3.weeklyReviews[0].endDate, "2027-01-03");

  const v3WithTakeaway = parseBackup({
    app: "braindump",
    schemaVersion: 3,
    exportedAt: "2027-01-04T00:00:00.000Z",
    dumps: [sampleDump],
    dailyLogs: [{ ...sampleDailyLog, takeaway: "  Keep this close  " }],
    weeklyReviews: [sampleWeeklyReview],
  });
  assert.equal(v3WithTakeaway.version, 3);
  assert.equal(v3WithTakeaway.dailyLogs[0].takeaway, "Keep this close");

  const v2 = parseBackup({
    app: "braindump",
    schemaVersion: 2,
    exportedAt: "2027-01-04T00:00:00.000Z",
    dumps: [sampleDump],
    dailyLogs: [sampleDailyLog],
  });
  assert.equal(v2.version, 2);
  assert.deepEqual(v2.stores, ["dumps", "dailyLogs"]);
  assert.equal(v2.dumps.length, 1);
  assert.equal(v2.dailyLogs.length, 1);
  assert.equal(v2.dailyLogs[0].takeaway, "");
  assert.deepEqual(v2.weeklyReviews, []);

  const v1 = parseBackup([sampleDump]);
  assert.equal(v1.version, 1);
  assert.deepEqual(v1.stores, ["dumps"]);
  assert.equal(v1.dumps.length, 1);
  assert.deepEqual(v1.dailyLogs, []);
  assert.deepEqual(v1.weeklyReviews, []);
});

test("backup parser rejects malformed shapes and unsupported versions", () => {
  assert.throws(() => parseBackup(null));
  assert.throws(() => parseBackup("backup"));
  assert.throws(() => parseBackup({}));
  assert.throws(() => parseBackup({ app: "other", schemaVersion: 3 }));
  assert.throws(() =>
    parseBackup({
      app: "braindump",
      schemaVersion: 4,
      dumps: [],
      dailyLogs: [],
      weeklyReviews: [],
    })
  );
  assert.throws(() =>
    parseBackup({ app: "braindump", schemaVersion: 2, dumps: [] })
  );
  assert.throws(() =>
    parseBackup({
      app: "braindump",
      schemaVersion: 3,
      dumps: [],
      dailyLogs: [],
    })
  );
  assert.throws(() => parseBackup([null]));
  assert.throws(() => parseBackup([{ title: "missing id" }]));
  assert.throws(() =>
    parseBackup({
      app: "braindump",
      schemaVersion: 3,
      dumps: [sampleDump],
      dailyLogs: [sampleDailyLog],
      weeklyReviews: [{ weekKey: "2027-W53" }],
    })
  );
  assert.throws(() =>
    parseBackup({
      app: "braindump",
      schemaVersion: 2,
      dumps: [sampleDump],
      dailyLogs: [{ date: "2026-02-30" }],
    })
  );
});
