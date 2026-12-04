import "server-only";
import { z } from "zod";
import type { Repository } from "@/types/wrapped";
import type { annualWindow } from "@/lib/analytics/calendar";
import type { GitHubClient } from "./client";
import { fail, normalizeHttpError, success, type Result } from "./errors";
import { annualQuery, createdRepositoriesQuery } from "./queries.mjs";

const count = z.number().int().nonnegative();
const optionalCount = count.nullish().catch(undefined);
const repositorySchema = z.object({
  nameWithOwner: z.string().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/).refine((name) => !/\/(?:\.|\.\.)$/.test(name)),
  url: z.url({ protocol: /^https$/, hostname: /^github\.com$/ }),
  visibility: z.enum(["PUBLIC", "PRIVATE", "INTERNAL"]),
});
const groupedContributions = z.array(z.object({
  repository: repositorySchema,
  contributions: z.object({ totalCount: count }),
})).nullish().catch(undefined);

const repositoryGroupFields = [
  "commitContributionsByRepository",
  "pullRequestContributionsByRepository",
  "issueContributionsByRepository",
  "pullRequestReviewContributionsByRepository",
] as const;
const createdPage = z.object({
  nodes: z.array(z.object({ isRestricted: z.boolean(), repository: repositorySchema }).nullable()),
  pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }),
});
const calendarSchema = z.object({
  totalContributions: count,
  weeks: z.array(z.object({
    contributionDays: z.array(z.object({ date: z.iso.date(), contributionCount: count })),
  })),
});
const collectionSchema = z.object({
  contributionCalendar: calendarSchema.nullish().catch(undefined),
  totalCommitContributions: optionalCount,
  totalPullRequestContributions: optionalCount,
  totalIssueContributions: optionalCount,
  totalPullRequestReviewContributions: optionalCount,
  totalRepositoryContributions: optionalCount,
  restrictedContributionsCount: optionalCount,
  totalRepositoriesWithContributedCommits: optionalCount,
  totalRepositoriesWithContributedPullRequests: optionalCount,
  totalRepositoriesWithContributedIssues: optionalCount,
  totalRepositoriesWithContributedPullRequestReviews: optionalCount,
  commitContributionsByRepository: groupedContributions,
  pullRequestContributionsByRepository: groupedContributions,
  issueContributionsByRepository: groupedContributions,
  pullRequestReviewContributionsByRepository: groupedContributions,
  repositoryContributions: createdPage.nullish().catch(undefined),
});

const envelopeSchema = z.object({
  data: z.object({
    user: z.object({
      databaseId: count.nullable(),
      contributionsCollection: collectionSchema.nullish(),
    }).nullish(),
    rateLimit: z.object({ cost: count, remaining: count, resetAt: z.iso.datetime() }).nullish().catch(undefined),
  }).nullish(),
  errors: z.array(z.object({
    message: z.string(),
    type: z.string().optional(),
    extensions: z.object({ type: z.string().optional(), code: z.string().optional() }).nullish(),
  })).default([]),
});

export type AnnualCollection = z.infer<typeof collectionSchema>;
type Window = ReturnType<typeof annualWindow>;

async function queryCollection(
  client: GitHubClient, query: string, username: string, accountId: number,
  window: Window, cursor: string | null, signal: AbortSignal,
) {
  const response = await client.graphql(query, { login: username, ...window, cursor }, signal);
  if (!response.ok) return response;
  const parsed = envelopeSchema.safeParse(response.value.payload);
  if (!parsed.success) return fail("invalid_upstream");
  const { data, errors } = parsed.data;
  const types = errors.flatMap((error) => [error.type, error.extensions?.type, error.extensions?.code]);
  if (types.includes("RATE_LIMITED") || errors.some(({ message }) => /rate limit/i.test(message))) {
    const failure = normalizeHttpError(429, response.value.headers);
    if (failure.retryAfter !== undefined) client.backOffGraphql(failure.retryAfter);
    return failure;
  }
  if (!data?.user?.contributionsCollection) {
    if (types.includes("FORBIDDEN")) return fail("forbidden");
    if (types.includes("NOT_FOUND") || (!errors.length && data?.user === null)) return fail("not_found");
    return fail(errors.length ? "upstream_unavailable" : "invalid_upstream");
  }
  if (data.user.databaseId !== accountId) return fail("invalid_upstream");
  const collection = data.user.contributionsCollection;
  if (client.visibility === "public" && (
    repositoryGroupFields.some((field) => collection[field]?.some(({ repository }) => repository.visibility !== "PUBLIC"))
    || collection.repositoryContributions?.nodes.some((node) => node && node.repository.visibility !== "PUBLIC"))) {
    return fail("invalid_upstream");
  }
  return success({
    collection,
    partial: errors.length > 0,
    rateLimit: data.rateLimit,
  });
}

export function annualCollection(client: GitHubClient, username: string, accountId: number, window: Window, signal: AbortSignal) {
  return queryCollection(client, annualQuery, username, accountId, window, null, signal);
}

export async function listCreatedRepositories(
  client: GitHubClient, username: string, accountId: number, window: Window,
  collection: AnnualCollection, signal: AbortSignal,
): Promise<Result<{ repositories: Repository[]; partial: boolean }>> {
  let page = collection.repositoryContributions;
  if (!page) return fail("invalid_upstream");
  const repos = new Map<string, Repository>();
  const cursors = new Set<string>();
  let partial = false;
  for (let index = 0; index < 4; index++) {
    for (const node of page.nodes) {
      if (!node || node.isRestricted || (client.visibility === "public" && node.repository.visibility !== "PUBLIC")) {
        partial = true;
        continue;
      }
      const { nameWithOwner: name, url } = node.repository;
      repos.set(name.toLowerCase(), { name, url, ...(node.repository.visibility !== "PUBLIC" && { private: true }) });
    }
    if (!page.pageInfo.hasNextPage) break;
    const cursor = page.pageInfo.endCursor;
    if (!cursor || cursors.has(cursor) || index === 3) {
      partial = true;
      break;
    }
    cursors.add(cursor);
    const next = await queryCollection(client, createdRepositoriesQuery, username, accountId, window, cursor, signal);
    if (!next.ok || !next.value.collection.repositoryContributions) {
      partial = true;
      break;
    }
    partial ||= next.value.partial;
    page = next.value.collection.repositoryContributions;
  }
  if (collection.totalRepositoryContributions !== repos.size) partial = true;
  if (partial && repos.size === 0) return fail("invalid_upstream");
  return success({ repositories: [...repos.values()], partial });
}
