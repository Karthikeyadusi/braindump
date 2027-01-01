import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDailyLog } from "../src/db/database.ts";
import {
  clampCutoffHour,
  formatLocalDateKey,
  getISOWeekKey,
  getLogicalDateKey,
  getMonthKey,
  shiftDateKey,
} from "../src/utils/date.ts";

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
  assert.equal(normalized.status, "open");
  assert.equal(normalized.closedAt, null);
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
});

test("normalizeDailyLog rejects invalid dates and records", () => {
  assert.throws(() => normalizeDailyLog(null));
  assert.throws(() => normalizeDailyLog({ date: "01-01-2026" }));
  assert.throws(() => normalizeDailyLog({ date: "2026-02-30" }));
  assert.throws(() => normalizeDailyLog({ date: "2026-13-01" }));
});
