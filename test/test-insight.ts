import test from "node:test";
import assert from "node:assert/strict";
import type { DailyLog } from "../src/types/dailyLog";
import type { WeeklyReview } from "../src/types/weeklyReview";
import type { Dump } from "../src/types/dump";
import { normalizeDailyLog, normalizeWeeklyReview } from "../src/db/database.ts";
import {
  formatMonthLabel,
  getDailyActivityLevel,
  getMonthGrid,
  shiftMonthKey,
} from "../src/utils/history.ts";
import { pickLookbackMemory } from "../src/utils/lookback.ts";
import { searchRecords } from "../src/utils/search.ts";
import { formatBytes } from "../src/utils/format.ts";
import { formatShortDateLabel, shiftDateKey } from "../src/utils/date.ts";

function makeLog(
  date: string,
  overrides: Record<string, unknown> = {}
): DailyLog {
  return normalizeDailyLog({ date, ...overrides });
}

function makeReview(
  weekKey: string,
  overrides: Record<string, unknown> = {}
): WeeklyReview {
  return normalizeWeeklyReview({ weekKey, ...overrides });
}

function makeDump(
  id: string,
  title: string,
  content: string,
  createdAt: number,
  taskTexts: string[] = []
): Dump {
  return {
    id,
    title,
    content,
    createdAt,
    updatedAt: createdAt,
    tasks: taskTexts.map((text, index) => ({
      id: `${id}-task-${index}`,
      text,
      completed: false,
      preference: "next" as const,
      createdAt,
      updatedAt: createdAt,
    })),
  };
}

test("daily activity level counts wins, losses, summary, and takeaway", () => {
  assert.equal(getDailyActivityLevel(makeLog("2027-01-01")), 0);
  assert.equal(
    getDailyActivityLevel(makeLog("2027-01-01", { takeaway: "  " })),
    0
  );
  assert.equal(
    getDailyActivityLevel(makeLog("2027-01-01", { wins: ["one"] })),
    1
  );
  assert.equal(
    getDailyActivityLevel(
      makeLog("2027-01-01", { wins: ["one"], losses: ["two"] })
    ),
    1
  );
  assert.equal(
    getDailyActivityLevel(
      makeLog("2027-01-01", {
        wins: ["one", "two"],
        losses: ["three"],
      })
    ),
    2
  );
  assert.equal(
    getDailyActivityLevel(
      makeLog("2027-01-01", {
        wins: ["one", "two"],
        losses: ["three"],
        summary: "a day",
      })
    ),
    2
  );
  assert.equal(
    getDailyActivityLevel(
      makeLog("2027-01-01", {
        wins: ["one", "two"],
        losses: ["three", "four"],
        summary: "a day",
      })
    ),
    3
  );
  assert.equal(
    getDailyActivityLevel(
      makeLog("2027-01-01", {
        wins: ["one"],
        summary: "a day",
        takeaway: "a takeaway",
      })
    ),
    2
  );
});

test("month grid is Monday-first with complete week padding", () => {
  const february = getMonthGrid("2026-02");
  assert.equal(february.length, 35);
  assert.deepEqual(february.slice(0, 6), [
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  assert.equal(february[6], "2026-02-01");
  assert.equal(february[33], "2026-02-28");
  assert.equal(february[34], null);

  const march = getMonthGrid("2027-03");
  assert.equal(march.length, 35);
  assert.equal(march[0], "2027-03-01");
  assert.equal(march[30], "2027-03-31");
  assert.deepEqual(march.slice(31), [null, null, null, null]);

  assert.equal(shiftMonthKey("2027-01", -1), "2026-12");
  assert.equal(shiftMonthKey("2027-12", 1), "2028-01");
  assert.equal(shiftMonthKey("2027-03", -14), "2026-01");
  assert.equal(formatMonthLabel("2027-03"), "March 2027");
  assert.equal(formatMonthLabel("2026-12"), "December 2026");
});

test("lookback returns null during week one and when only empty logs exist", () => {
  const today = "2027-01-05";
  assert.equal(pickLookbackMemory([], today), null);
  assert.equal(
    pickLookbackMemory(
      [makeLog(today, { summary: "today only" })],
      today
    ),
    null
  );
  assert.equal(
    pickLookbackMemory([makeLog("2027-01-04")], today),
    null
  );
  assert.equal(
    pickLookbackMemory(
      [makeLog("2027-01-04", { summary: "no memory here" })],
      today
    ),
    null
  );
});

test("lookback prioritizes exact 30 days ago, then 7 days ago", () => {
  const today = "2027-03-01";
  const day30 = shiftDateKey(today, -30);
  const day7 = shiftDateKey(today, -7);

  const logs = [
    makeLog(today, { wins: ["today win"] }),
    makeLog(day30, { wins: ["thirty win", "second"], takeaway: "thirty takeaway" }),
    makeLog(day7, { wins: ["seven win"] }),
    makeLog("2027-01-01", { wins: ["older win"] }),
  ];

  assert.deepEqual(pickLookbackMemory(logs, today), {
    kind: "win",
    text: "thirty win",
    dateKey: day30,
    label: "30 days ago",
  });

  assert.deepEqual(pickLookbackMemory(logs.slice(0, 1).concat(logs.slice(2)), today), {
    kind: "win",
    text: "seven win",
    dateKey: day7,
    label: "7 days ago",
  });
});

test("lookback prefers a win, falls back to takeaway, and skips empty exact days", () => {
  const today = "2027-03-01";
  const day30 = shiftDateKey(today, -30);
  const day7 = shiftDateKey(today, -7);

  assert.deepEqual(
    pickLookbackMemory(
      [makeLog(day30, { takeaway: "just a takeaway" })],
      today
    ),
    {
      kind: "takeaway",
      text: "just a takeaway",
      dateKey: day30,
      label: "30 days ago",
    }
  );

  assert.deepEqual(
    pickLookbackMemory(
      [
        makeLog(day30, { summary: "only summary" }),
        makeLog(day7, { takeaway: "seven takeaway" }),
      ],
      today
    ),
    {
      kind: "takeaway",
      text: "seven takeaway",
      dateKey: day7,
      label: "7 days ago",
    }
  );

  const older = shiftDateKey(today, -45);
  const memory = pickLookbackMemory(
    [
      makeLog(day30, { losses: ["a loss only"], status: "closed" }),
      makeLog(older, { wins: ["  an older win  "] }),
      makeLog(shiftDateKey(today, -60), { takeaway: "another older" }),
    ],
    today
  );
  assert.ok(memory);
  assert.equal(memory.kind, "win");
  assert.equal(memory.text, "an older win");
  assert.equal(memory.dateKey, older);
  assert.equal(
    memory.label,
    `From ${formatShortDateLabel(memory.dateKey)}`
  );
  assert.equal(
    pickLookbackMemory(
      [
        makeLog(older, { wins: ["  an older win  "] }),
        makeLog(shiftDateKey(today, -60), { takeaway: "another older" }),
      ],
      today
    )?.text,
    memory.text
  );

  const takeawayOnly = pickLookbackMemory(
    [makeLog(shiftDateKey(today, -60), { takeaway: "another older" })],
    today
  );
  assert.equal(takeawayOnly?.kind, "takeaway");
  assert.equal(takeawayOnly?.text, "another older");
});

test("search returns no results for blank queries and applies AND matching", () => {
  const logs = [
    makeLog("2027-03-02", {
      wins: ["Walked the dog"],
      summary: "Calm evening",
    }),
    makeLog("2027-03-01", { wins: ["Walked alone"] }),
  ];
  const reviews: WeeklyReview[] = [];
  const dumps: Dump[] = [];

  assert.deepEqual(searchRecords(logs, reviews, dumps, ""), []);
  assert.deepEqual(searchRecords(logs, reviews, dumps, "   "), []);
  const results = searchRecords(logs, reviews, dumps, "  WALKED   DOG ");
  assert.equal(results.length, 1);
  assert.equal(results[0].kind, "day");
  assert.equal(results[0].dateKey, "2027-03-02");
  assert.equal(results[0].snippet, "Walked the dog");
  assert.equal(results[0].matchLabel, "Win");
  assert.equal(searchRecords(logs, reviews, dumps, "walked cat").length, 0);
});

test("search filters isolate wins, losses, summaries, weeks, and dumps", () => {
  const logs = [
    makeLog("2027-03-02", {
      wins: ["finished the needle task"],
      losses: ["missed lunch"],
      summary: "needle in summary",
      takeaway: "needle takeaway",
    }),
    makeLog("2027-03-01", {
      wins: ["ordinary win"],
      losses: ["dropped the needle"],
      summary: "ordinary summary",
    }),
  ];
  const reviews = [
    makeReview("2027-W09", {
      bestThing: "needle best",
      reflection: "reflection needle",
      nextWeekFocus: "focus needle",
    }),
    makeReview("2027-W08", {
      bestThing: "no match",
      reflection: "nothing",
      nextWeekFocus: "nothing",
    }),
  ];
  const dumpBase = Date.UTC(2027, 2, 10);
  const dumps = [
    makeDump("d1", "Needle title", "content here", dumpBase + 1000),
    makeDump("d2", "Other", "content with needle", dumpBase + 2000),
    makeDump("d3", "Tasks", "plain content", dumpBase + 3000, ["task needle"]),
    makeDump("d4", "Unrelated", "plain content", dumpBase + 4000, ["nothing"]),
  ];

  const wins = searchRecords(logs, reviews, dumps, "needle", "wins");
  assert.deepEqual(wins.map((r) => r.dateKey), ["2027-03-02"]);
  assert.equal(wins[0].matchLabel, "Win");

  const losses = searchRecords(logs, reviews, dumps, "needle", "losses");
  assert.deepEqual(losses.map((r) => r.dateKey), ["2027-03-01"]);
  assert.equal(losses[0].matchLabel, "Loss");
  assert.equal(losses[0].snippet, "dropped the needle");

  const summaries = searchRecords(logs, reviews, dumps, "needle", "summaries");
  assert.deepEqual(summaries.map((r) => r.dateKey), ["2027-03-02"]);
  assert.equal(summaries[0].matchLabel, "Summary");
  assert.equal(
    searchRecords(logs, reviews, dumps, "takeaway", "summaries")
      .map((r) => r.dateKey)
      .join(","),
    "2027-03-02"
  );

  const weeks = searchRecords(logs, reviews, dumps, "needle", "weeks");
  assert.deepEqual(weeks.map((r) => r.weekKey), ["2027-W09"]);
  assert.equal(weeks[0].kind, "week");
  assert.ok(weeks[0].title.includes("Week 9, 2027"));
  assert.equal(
    searchRecords(logs, reviews, dumps, "reflection", "weeks").length,
    1
  );
  assert.equal(
    searchRecords(logs, reviews, dumps, "focus", "weeks").length,
    1
  );
  assert.equal(
    searchRecords(logs, reviews, dumps, "ordinary", "weeks").length,
    0
  );

  const dumpResults = searchRecords(logs, reviews, dumps, "needle", "dumps");
  assert.deepEqual(dumpResults.map((r) => r.dumpId), ["d3", "d2", "d1"]);
  assert.ok(dumpResults.every((r) => r.kind === "dump"));

  const all = searchRecords(logs, reviews, dumps, "needle", "all");
  assert.ok(all.some((r) => r.kind === "day"));
  assert.ok(all.some((r) => r.kind === "week"));
  assert.ok(all.some((r) => r.kind === "dump"));
  assert.equal(all[0].kind, "dump");
});

test("search sorts newest first and caps results at 100", () => {
  const logs: DailyLog[] = [];
  for (let i = 0; i < 105; i += 1) {
    const date = shiftDateKey("2027-04-15", -i);
    logs.push(makeLog(date, { wins: [`needle ${i}`] }));
  }
  const results = searchRecords(logs, [], [], "needle");
  assert.equal(results.length, 100);
  assert.equal(results[0].dateKey, "2027-04-15");
  assert.equal(results[99].dateKey, shiftDateKey("2027-04-15", -99));

  const dumps = [
    makeDump("old", "needle old", "", 1000),
    makeDump("new", "needle new", "", 5000),
    makeDump("mid", "needle mid", "", 3000),
  ];
  assert.deepEqual(
    searchRecords([], [], dumps, "needle").map((r) => r.dumpId),
    ["new", "mid", "old"]
  );
});

test("formatBytes handles units, rounding, and invalid input", () => {
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(-10), "0 B");
  assert.equal(formatBytes(Number.NaN), "0 B");
  assert.equal(formatBytes(Number.POSITIVE_INFINITY), "0 B");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1023), "1023 B");
  assert.equal(formatBytes(1024), "1 KB");
  assert.equal(formatBytes(1536), "1.5 KB");
  assert.equal(formatBytes(1024 * 1024), "1 MB");
  assert.equal(formatBytes(1024 * 1024 * 1.5), "1.5 MB");
  assert.equal(formatBytes(1024 * 1024 * 1024), "1 GB");
  assert.equal(formatBytes(1024 * 1024 * 1024 * 1.5), "1.5 GB");
});
