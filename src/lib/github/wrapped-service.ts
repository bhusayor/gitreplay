import "server-only";
import type { PublicProfile, RankedRepository, WrappedData } from "@/types/wrapped";
import { estimateLanguages, metric, normalizeCalendar, rankRepositories, unavailable } from "@/lib/analytics/annual";
import { annualWindow } from "@/lib/analytics/calendar";
import { projectBreakdown } from "@/lib/analytics/projects";
import type { GitHubClient } from "./client";
import { fail, success, type Result } from "./errors";
import { annualCollection, listCreatedRepositories } from "./graphql";
import { repositoryLanguages } from "./rest";

const LANGUAGE_REPOSITORY_LIMIT = 8;

async function readLanguages(client: GitHubClient, repos: RankedRepository[], signal: AbortSignal) {
  const samples: { commits: number; bytes: Record<string, number> }[] = [];
  for (const repo of repos.slice(0, LANGUAGE_REPOSITORY_LIMIT)) {
    if (signal.aborted) break;
    const languages = await repositoryLanguages(client, repo.name, signal);
    if (languages.ok) samples.push({ commits: repo.commits, bytes: languages.value });
    else if (!["not_found", "invalid_upstream", "forbidden"].includes(languages.code)) break;
  }
  return estimateLanguages(samples);
}

function measured(value: number | null | undefined) {
  return value == null ? unavailable<number>() : metric(value, "measured");
}

export async function retrieveWrapped(
  client: GitHubClient, profile: PublicProfile, year: number, now: Date, signal: AbortSignal,
): Promise<Result<WrappedData>> {
  const window = annualWindow(year, now);
  const args = [client, profile.username, profile.accountId, window] as const;
  const result = await annualCollection(...args, signal);
  if (!result.ok) return result;
  const { collection, partial } = result.value;
  const calendar = normalizeCalendar(collection.contributionCalendar, window.from, window.through, profile.createdAt);
  const ranked = rankRepositories(collection, client.visibility === "personal");
  const [created, estimate] = await Promise.all([
    listCreatedRepositories(...args, collection, signal),
    readLanguages(client, ranked.value ?? [], signal),
  ]);
  const commits = collection.totalCommitContributions ?? null;
  const languages = estimate.repositoriesCovered
    ? metric({ ...estimate, totalCommitContributions: commits }, "estimated",
      ranked.status !== "complete" || commits !== estimate.commitsCovered)
    : unavailable<NonNullable<WrappedData["estimatedRepositoryLanguages"]["value"]>>();

  const metrics = {
    ...calendar,
    commitContributions: measured(commits),
    commitRepositoryCount: measured(collection.totalRepositoriesWithContributedCommits),
    pullRequestContributions: measured(collection.totalPullRequestContributions),
    issueContributions: measured(collection.totalIssueContributions),
    pullRequestReviewContributions: measured(collection.totalPullRequestReviewContributions),
    repositoryContributions: measured(collection.totalRepositoryContributions),
    restrictedContributionCount: measured(collection.restrictedContributionsCount),
    repositoriesCreated: created.ok
      ? metric(created.value.repositories, "measured", created.value.partial)
      : unavailable<NonNullable<WrappedData["repositoriesCreated"]["value"]>>(),
    mostContributedToRepositories: ranked,
    estimatedRepositoryLanguages: languages,
  };

  if (Object.values(metrics).every(({ status }) => status === "unavailable")) {
    return fail("invalid_upstream");
  }

  const notes: string[] = [];
  if (partial) notes.push("GitHub returned an incomplete contribution response.");
  if (metrics.totalVisibleContributions.status !== "complete") notes.push("The contribution calendar could not be verified for the entire period.");
  if (metrics.repositoriesCreated.status !== "complete") notes.push("Some repository creation details are unavailable.");
  if (ranked.status !== "complete") notes.push("Repository rankings cover the available commit groups.");
  if (languages.status !== "complete" && commits !== 0) notes.push("Language estimates are unavailable or cover only part of the commit activity.");
  const incomplete = Object.entries(metrics).some(([key, { status }]) =>
    status !== "complete" && !(key === "estimatedRepositoryLanguages" && commits === 0));

  return success({
    schemaVersion: 1,
    visibility: client.visibility,
    profile,
    year,
    dataCutoffDate: window.through.slice(0, 10),
    sourceWindow: window,
    observedAt: now.toISOString(),
    ...metrics,
    repositoryBreakdown: projectBreakdown(collection, metrics.repositoriesCreated),
    completeness: { status: partial || incomplete ? "partial" : "complete", notes },
  });
}
