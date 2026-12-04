import { describe, expect, it } from "vitest";
import { estimateLanguages, normalizeCalendar, rankRepositories } from "@/lib/analytics/annual";
import { annualWindow, calendarDates, summarizeCalendar } from "@/lib/analytics/calendar";
import { fixtureCollection, syntheticProfile } from "./fixtures/github";

const window = annualWindow(2024, new Date("2026-12-04T08:15:00Z"));

describe("annual aggregation", () => {
  it("includes the entire leap year and ends at the current instant for the current year", () => {
    expect(calendarDates(window.from, window.through)).toHaveLength(366);
    expect(window.through).toBe("2024-12-31T23:59:59.999Z");
    expect(annualWindow(2026, new Date("2026-02-15T08:15:00Z"))).toEqual({
      from: "2026-01-01T00:00:00.000Z", through: "2026-02-15T08:15:00.000Z",
    });
  });

  it("aggregates months, leap-day streaks, active days, calendar peaks and weekend contributions", () => {
    const { contributionCalendar } = fixtureCollection();
    const data = normalizeCalendar(contributionCalendar, window.from, window.through, syntheticProfile.created_at);
    expect(data.dailyContributions.value).toHaveLength(366);
    expect(data.monthlyContributions.value?.slice(0, 3)).toEqual([
      { month: "2024-01", count: 0 }, { month: "2024-02", count: 2 }, { month: "2024-03", count: 4 },
    ]);
    expect(data.mostActiveMonth.value).toEqual({ month: "2024-03", count: 4 });
    expect(data.mostActiveDay.value).toEqual({ date: "2024-02-29", count: 2 });
    expect(data.longestStreak.value).toBe(3);
    expect(data.activeCodingDays.value).toBe(3);
    expect(data.weekendContributionPercentage.value).toBeCloseTo(100 / 3);
    expect(data.totalVisibleContributions.value).toBe(6);
  });

  it("does not extend a streak across missing or inactive dates and breaks month ties chronologically", () => {
    const data = summarizeCalendar([
      { date: "2024-03-02", count: 1 }, { date: "2024-02-29", count: 2 },
      { date: "2024-03-05", count: 1 }, { date: "2024-03-01", count: 0 },
    ]);
    expect(data.longestStreak).toBe(1);
    expect(data.mostActiveMonth?.month).toBe("2024-02");
  });

  it("distinguishes known zero activity from undefined peaks and ratios", () => {
    const { contributionCalendar } = fixtureCollection({ empty: true });
    const data = normalizeCalendar(contributionCalendar, window.from, window.through, syntheticProfile.created_at);
    expect(data.totalVisibleContributions).toMatchObject({ value: 0, status: "complete" });
    expect(data.longestStreak.value).toBe(0);
    expect(data.activeCodingDays.value).toBe(0);
    expect(data.mostActiveDay).toMatchObject({ value: null, status: "complete" });
    expect(data.weekendContributionPercentage).toMatchObject({ value: null, status: "complete" });
  });

  it("preserves observed days and withholds aggregates when dates are missing", () => {
    const { contributionCalendar } = fixtureCollection();
    contributionCalendar.weeks.pop();
    const data = normalizeCalendar(contributionCalendar, window.from, window.through, syntheticProfile.created_at);
    expect(data.dailyContributions.status).toBe("partial");
    expect(data.totalVisibleContributions.status).toBe("unavailable");
    expect(data.longestStreak.value).toBeNull();
  });

  it("labels a capped repository ranking partial", () => {
    const data = rankRepositories({ ...fixtureCollection(), totalRepositoriesWithContributedCommits: 30 });
    expect(data).toMatchObject({ status: "partial", value: [{ commits: 5 }] });
  });

  it("weights normalized repository language bytes by commits and reports coverage", () => {
    expect(estimateLanguages([
      { commits: 3, bytes: { TypeScript: 100 } },
      { commits: 1, bytes: { CSS: 1000 } },
      { commits: 9, bytes: {} },
    ])).toEqual({
      distribution: [{ language: "TypeScript", percentage: 75 }, { language: "CSS", percentage: 25 }],
      repositoriesCovered: 2, commitsCovered: 4,
    });
  });
});
