import { metric, normalizeCalendar, unavailable } from "@/lib/analytics/annual";
import { annualWindow } from "@/lib/analytics/calendar";
import type { PublicProfile, WrappedData } from "@/types/wrapped";
import { fixtureCollection } from "./github";

export const replayProfile: PublicProfile = {
  accountId: 123,
  username: "fixture-dev",
  displayName: "Fixture Developer",
  avatarUrl: "https://avatars.githubusercontent.com/u/123",
  profileUrl: "https://github.com/fixture-dev",
  createdAt: "2022-01-01T00:00:00Z",
};

export function replayFixture(year = 2024, empty = false): WrappedData {
  const observedAt = "2026-12-04T00:00:00Z";
  const sourceWindow = annualWindow(year, new Date(observedAt));
  const activity = fixtureCollection().contributionCalendar.weeks.flatMap((week) => week.contributionDays)
    .filter((day) => day.contributionCount > 0);
  const activeDays = new Map(activity.map(({ date, contributionCount }) => [date.slice(5), contributionCount]));
  const dates = [];
  const cutoff = Date.parse(sourceWindow.through);
  for (let time = Date.parse(sourceWindow.from); time <= cutoff; time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    dates.push({ date, contributionCount: empty ? 0 : activeDays.get(date.slice(5)) ?? 0 });
  }
  const totalContributions = dates.reduce((total, day) => total + day.contributionCount, 0);
  const calendar = { totalContributions, weeks: [{ contributionDays: dates }] };
  return {
    schemaVersion: 1, visibility: "public", profile: replayProfile, year, dataCutoffDate: sourceWindow.through.slice(0, 10), sourceWindow, observedAt,
    ...normalizeCalendar(calendar, sourceWindow.from, sourceWindow.through, replayProfile.createdAt),
    commitContributions: metric(empty ? 0 : 5, "measured"), pullRequestContributions: metric(empty ? 0 : 1, "measured"),
    issueContributions: metric(0, "measured"), pullRequestReviewContributions: metric(0, "measured"),
    repositoryContributions: metric(0, "measured"), restrictedContributionCount: metric(0, "measured"),
    repositoriesCreated: metric([], "measured"), mostContributedToRepositories: metric([], "derived"),
    estimatedRepositoryLanguages: unavailable(), completeness: { status: "partial", notes: [] },
  };
}

export function fullReplayFixture() {
  const data = replayFixture(2024);
  const repo = { name: "fixture-dev/git-lab", url: "https://github.com/fixture-dev/git-lab" };
  const collaboration = { name: "example-org/issue-desk", url: "https://github.com/example-org/issue-desk" };
  return {
    ...data,
    commitContributions: metric(2, "measured"),
    issueContributions: metric(1, "measured"),
    pullRequestReviewContributions: metric(1, "measured"),
    repositoryContributions: metric(1, "measured"),
    repositoriesCreated: metric([repo], "measured"),
    mostContributedToRepositories: metric([{ ...repo, commits: 2 }], "derived"),
    repositoryBreakdown: metric([
      { ...repo, commits: metric(2, "measured"), pullRequests: metric(0, "derived"),
        issues: metric(0, "derived"), reviewedPullRequests: metric(1, "measured"), createdThisYear: metric(true, "measured") },
      { ...collaboration, commits: metric(0, "derived"), pullRequests: metric(1, "measured"),
        issues: metric(1, "measured"), reviewedPullRequests: metric(0, "derived"), createdThisYear: metric(false, "derived") },
    ], "derived"),
    estimatedRepositoryLanguages: metric({
      distribution: [{ language: "TypeScript", percentage: 70 }, { language: "CSS", percentage: 30 }],
      repositoriesCovered: 1, commitsCovered: 2, totalCommitContributions: 2,
    }, "estimated"),
  } satisfies WrappedData;
}
