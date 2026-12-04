import { describe, expect, it } from "vitest";
import { metric, unavailable } from "@/lib/analytics/annual";
import { projectBreakdown } from "@/lib/analytics/projects";
import { fixtureCollection, syntheticRepo } from "./fixtures/github";

const repo = { name: syntheticRepo.nameWithOwner, url: syntheticRepo.url };
const collaborations = { nameWithOwner: "sample-org/review", url: "https://github.com/sample-org/review", visibility: "PUBLIC" as const };
const review = { repository: collaborations, contributions: { totalCount: 3 } };

describe("project breakdown", () => {
  it("includes collaboration-only repositories and verifies zeros for complete groups", () => {
    const collection = { ...fixtureCollection(), totalPullRequestReviewContributions: 3,
      totalRepositoriesWithContributedPullRequestReviews: 1, pullRequestReviewContributionsByRepository: [review] };
    expect(projectBreakdown(collection, metric([repo], "measured"))).toMatchObject({
      status: "complete",
      value: [
        { name: repo.name, commits: { value: 5 }, reviewedPullRequests: { value: 0, provenance: "derived" }, createdThisYear: { value: true } },
        { name: collaborations.nameWithOwner, commits: { value: 0, provenance: "derived" }, reviewedPullRequests: { value: 3 }, createdThisYear: { value: false } },
      ],
    });
  });

  it("does not infer zeros when the groups omit repositories or fail to reconcile to the totals", () => {
    const collection = { ...fixtureCollection(), totalIssueContributions: 40, totalRepositoriesWithContributedIssues: 26,
      totalRepositoriesWithContributedCommits: 1, totalCommitContributions: 6,
      totalPullRequestReviewContributions: 3, totalRepositoriesWithContributedPullRequestReviews: 1,
      pullRequestReviewContributionsByRepository: [review] };
    const result = projectBreakdown(collection, unavailable());
    expect(result).toMatchObject({
      status: "partial",
      value: [
        { commits: { value: 5 }, issues: { status: "unavailable" }, createdThisYear: { status: "unavailable" } },
        { commits: { status: "unavailable" }, reviewedPullRequests: { value: 3 } },
      ],
    });
  });
});
