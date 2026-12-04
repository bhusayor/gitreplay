import type { AnnualCollection } from "@/lib/github/graphql";
import type { Metric, ProjectReplay, Repository } from "@/types/wrapped";
import { metric, unavailable } from "./annual";

type Groups = AnnualCollection["commitContributionsByRepository"];

function indexGroups(groups: Groups, expectedCount: number | null | undefined, expectedTotal: number | null | undefined) {
  const counts = new Map<string, number>();
  const ambiguous = new Set<string>();
  for (const { repository, contributions } of groups ?? []) {
    const key = repository.nameWithOwner.toLowerCase();
    if (counts.has(key) || ambiguous.has(key)) {
      counts.delete(key);
      ambiguous.add(key);
    } else {
      counts.set(key, contributions.totalCount);
    }
  }
  // GitHub caps the repository groups. Absence only proves zero when the grouping reconciles.
  const complete = Boolean(groups) && !ambiguous.size && counts.size === expectedCount
    && [...counts.values()].reduce((sum, count) => sum + count, 0) === expectedTotal;

  return {
    complete,
    forRepository(key: string): Metric<number> {
      const count = counts.get(key);
      if (count !== undefined) return metric(count, "measured");
      return complete ? metric(0, "derived") : unavailable();
    },
  };
}

export function projectBreakdown(collection: AnnualCollection, created: Metric<Repository[]>): Metric<ProjectReplay[]> {
  const commits = indexGroups(collection.commitContributionsByRepository,
    collection.totalRepositoriesWithContributedCommits, collection.totalCommitContributions);
  const pulls = indexGroups(collection.pullRequestContributionsByRepository,
    collection.totalRepositoriesWithContributedPullRequests, collection.totalPullRequestContributions);
  const issues = indexGroups(collection.issueContributionsByRepository,
    collection.totalRepositoriesWithContributedIssues, collection.totalIssueContributions);
  const reviews = indexGroups(collection.pullRequestReviewContributionsByRepository,
    collection.totalRepositoriesWithContributedPullRequestReviews, collection.totalPullRequestReviewContributions);
  const repositories = new Map<string, Repository>();
  const createdNames = new Set<string>();
  for (const repo of created.value ?? []) {
    createdNames.add(repo.name.toLowerCase());
    repositories.set(repo.name.toLowerCase(), repo);
  }
  for (const groups of [collection.commitContributionsByRepository, collection.pullRequestContributionsByRepository,
    collection.issueContributionsByRepository, collection.pullRequestReviewContributionsByRepository]) {
    for (const { repository } of groups ?? []) {
      const name = repository.nameWithOwner;
      repositories.set(name.toLowerCase(), {
        name, url: repository.url, ...(repository.visibility !== "PUBLIC" && { private: true }),
      });
    }
  }
  const complete = [commits, pulls, issues, reviews].every((group) => group.complete) && created.status === "complete";
  if (!repositories.size && !complete) return unavailable();
  const projects = [...repositories].map(([key, repo]): ProjectReplay => ({
    ...repo,
    commits: commits.forRepository(key),
    pullRequests: pulls.forRepository(key),
    issues: issues.forRepository(key),
    reviewedPullRequests: reviews.forRepository(key),
    createdThisYear: createdNames.has(key) ? metric(true, "measured")
      : created.status === "complete" ? metric(false, "derived") : unavailable(),
  }));
  return metric(projects.sort((a, b) => (b.commits.value ?? 0) - (a.commits.value ?? 0)
    || a.name.localeCompare(b.name, "en")), "derived", !complete);
}
