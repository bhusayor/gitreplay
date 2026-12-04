import { describe, expect, it } from "vitest";
import { unavailable } from "@/lib/analytics/annual";
import { activityRhythm, compareYears, contributionPace } from "@/lib/analytics/replay-story";
import { terrainGeometry } from "@/lib/contribution-terrain";
import { replayFixture } from "./fixtures/replay";

describe("Wrapped story data", () => {
  it("aligns cutoff dates, leaves out the current partial day, and handles leap-day alignment", () => {
    const current = replayFixture(2024);
    current.dataCutoffDate = "2024-03-01";
    current.sourceWindow.through = "2024-03-01T15:00:00.000Z";
    const comparison = compareYears(current, replayFixture(2023));
    expect(comparison).toMatchObject({ currentCutoff: "2024-02-29", priorCutoff: "2023-02-28", total: 2, prior: 0,
      currentActiveDays: 1, priorActiveDays: 0, currentPerActiveDay: 2, priorPerActiveDay: null, percent: null });
  });

  it("requires calendars with verified daily coverage and matching identity", () => {
    const current = replayFixture(2024);
    const prior = replayFixture(2023);
    expect(compareYears(current, { ...prior, dailyContributions: unavailable() })).toBeNull();
    expect(compareYears(current, { ...prior, profile: { ...prior.profile, accountId: 5 } })).toBeNull();
    expect(compareYears({ ...current, visibility: "personal" }, prior)).toBeNull();
  });

  it("reports the earliest tied streak and aggregates Monday through Sunday in UTC", () => {
    const days = [
      { date: "2024-03-03", count: 5 }, { date: "2024-02-29", count: 2 },
      { date: "2024-02-28", count: 1 }, { date: "2024-03-02", count: 3 },
    ];
    expect(activityRhythm(days)).toEqual({
      weekdays: [0, 0, 1, 2, 0, 3, 5],
      latestStreak: { start: "2024-03-02", end: "2024-03-03", length: 2 },
      streak: { start: "2024-02-28", end: "2024-02-29", length: 2 },
    });
  });

  it("only makes a terrain column for an observed day and maps higher counts to taller columns", () => {
    const data = terrainGeometry([{ date: "2024-01-01", count: 0 }, { date: "2024-01-03", count: 20 }], 2024);
    expect(data).toHaveLength(360);
    expect(data[1]).toBeCloseTo(0.024);
    expect(data[181]).toBeGreaterThan(1);
    expect(terrainGeometry([], 2024)).toHaveLength(0);
  });

  it("measures concentration and rolling pace using verified days since account creation", () => {
    const data = replayFixture();
    expect(contributionPace(data)).toMatchObject({
      typical: 2, observedDays: 366, activeDays: 3, busiestDays: 1, busiestShare: 1 / 3,
      bestWeek: { start: "2024-02-25", end: "2024-03-02", count: 6 },
    });
    data.profile = { ...data.profile, createdAt: "2024-02-27T12:00:00Z" };
    data.dataCutoffDate = "2024-03-02";
    data.sourceWindow = { ...data.sourceWindow, through: "2024-03-02T12:00:00.000Z" };
    expect(contributionPace(data)).toMatchObject({
      observedDays: 4, activeDays: 2, busiestShare: 0.5, quietDays: 2, bestWeek: null,
    });
    expect(contributionPace({ ...data, dailyContributions: unavailable() })).toBeNull();
  });
});
