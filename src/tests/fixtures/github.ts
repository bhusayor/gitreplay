import { calendarDates } from "@/lib/analytics/calendar";

export const publicEmail = "owner@example.test";
export const classicToken = "ghp_SYNTHETIC";
export const syntheticProfile = {
  id: 123,
  login: "fixture-dev",
  type: "User",
  name: "Fixture Developer",
  avatar_url: "https://avatars.githubusercontent.com/u/123",
  created_at: "2024-02-28T10:00:00Z",
  email: publicEmail,
};

export const syntheticRepo = {
  nameWithOwner: "fixture-dev/demo",
  url: "https://github.com/fixture-dev/demo",
  visibility: "PUBLIC" as const,
};

export function fixtureCollection({ empty = false } = {}) {
  const days = calendarDates("2024-02-28", "2024-12-31").map((date) => ({
    date, contributionCount: !empty && ["2024-02-29", "2024-03-01", "2024-03-02"].includes(date) ? 2 : 0,
  }));
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push({ contributionDays: days.slice(i, i + 7) });
  return {
    contributionCalendar: { totalContributions: empty ? 0 : 6, weeks },
    totalCommitContributions: empty ? 0 : 5,
    totalPullRequestContributions: 0,
    totalIssueContributions: 0,
    totalPullRequestReviewContributions: 0,
    totalRepositoryContributions: empty ? 0 : 1,
    restrictedContributionsCount: 0,
    totalRepositoriesWithContributedCommits: empty ? 0 : 1,
    totalRepositoriesWithContributedPullRequests: 0,
    totalRepositoriesWithContributedIssues: 0,
    totalRepositoriesWithContributedPullRequestReviews: 0,
    commitContributionsByRepository: empty ? [] : [{ repository: syntheticRepo, contributions: { totalCount: 5 } }],
    pullRequestContributionsByRepository: [],
    issueContributionsByRepository: [],
    pullRequestReviewContributionsByRepository: [],
    repositoryContributions: {
      nodes: empty ? [] : [{ isRestricted: false, repository: syntheticRepo }],
      pageInfo: { hasNextPage: false, endCursor: null },
    },
  };
}

export function graphResponse(collection: object, errors?: object[]) {
  return Response.json({
    data: {
      user: { databaseId: syntheticProfile.id, contributionsCollection: collection },
      rateLimit: { cost: 1, remaining: 900, resetAt: "2024-01-01T01:00:00Z" },
    },
    errors,
  });
}
