import "server-only";
import { z } from "zod";
import { metric, unavailable } from "@/lib/analytics/annual";
import { projectHighlights } from "@/lib/analytics/project-highlights";
import type { ChangeBatch, HistoryTask, FeatureChange } from "@/types/wrapped";
import type { GitHubClient } from "./client";
import { fail, normalizeHttpError, success, type Result } from "./errors";
import { changeHistoryQuery, changeScopeQuery } from "./queries.mjs";

const count = z.number().int().nonnegative();
export const repositoryName = z.string().max(180).regex(/^[a-z\d-]+\/[a-z\d._-]+$/i).refine(name => !/\/(?:\.|\.\.)$/.test(name));
const repository = z.object({ nameWithOwner: repositoryName, visibility: z.enum(["PUBLIC", "PRIVATE", "INTERNAL"]) });
const pull = z.object({
  title: z.string(), body: z.string().optional(),
  repository, labels: z.object({ nodes: z.array(z.object({ name: z.string() })) }).nullable(),
});
const scopeSchema = z.object({
  user: z.object({
    id: z.string(), databaseId: count,
    contributionsCollection: z.object({
      totalRepositoriesWithContributedCommits: count,
      commitContributionsByRepository: z.array(z.object({ repository })),
    }).nullish(),
  }).nullable(),
  opened: z.object({ issueCount: count }).nullish(),
  merged: z.object({ issueCount: count, nodes: z.array(pull.nullable()).nullable() }).nullish(),
});
const oid = z.string().regex(/^[a-f\d]{40,64}$/i);
const commit = z.object({
  oid, additions: count, deletions: count, committedDate: z.iso.datetime({ offset: true }), messageHeadline: z.string().optional(), messageBody: z.string().optional(),
  parents: z.object({ totalCount: count }),
});
const historySchema = z.object({ repository: repository.extend({
  isEmpty: z.boolean(),
  object: z.object({ oid, history: z.object({
    nodes: z.array(commit), pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }),
  }) }).nullable(),
}).nullable() });
const envelope = z.object({ data: z.unknown(), errors: z.array(z.object({ type: z.string().optional(), message: z.string() })).default([]) });
type Window = { from: string; through: string };

async function query<T>(client: GitHubClient, operation: string, variables: object, schema: z.ZodType<T>, signal: AbortSignal): Promise<Result<T>> {
  const response = await client.graphql(operation, variables, signal);
  if (!response.ok) return response;
  const body = envelope.safeParse(response.value.payload);
  if (!body.success) return fail("invalid_upstream");
  if (body.data.errors.some(error => error.type === "RATE_LIMITED" || /rate limit/i.test(error.message))) {
    const failure = normalizeHttpError(429, response.value.headers);
    client.backOffGraphql(failure.retryAfter ?? 60);
    return failure;
  }
  const parsed = schema.safeParse(body.data.data);
  return parsed.success ? success(parsed.data) : fail("invalid_upstream");
}

const featurePrefix = /^feat(?:ure)?(?:\([^)]*\))?!?:\s*(.+)/i;
const featureLabel = /^(?:(?:type|kind)\s*[:/]\s*)?(?:feature|enhancement)(?: request)?$/i;
const featureVerb = /^(?:add(?:ed|s)?|implement(?:ed|s)?|introduce[ds]?|enable[ds]?|support(?:ed|s)?|build|built|launch(?:ed|es)?)\s+(.+)/i;
const upkeepSubject = /^(?:(?:a|an|the) )?(?:unit tests?|tests?|test coverage|dependencies|dependency|lockfiles?|lint(?:ing)?|readme|docs?|documentation|comments?|ci|formatting)\b/i;
const genericTitle = /^(?:initial commit|first commit|wip|test|tests|update|updates|fix|fixes|changes|misc changes|minor changes|merge|bump|release|version|placeholder|untitled|sync|deploy)(?:[.!]+)?$/i;

function shippedHighlight(title: string, body: string | undefined, markedFeature = false): FeatureChange | undefined {
  const prefixed = featurePrefix.exec(title)?.[1];
  const name = (prefixed ?? title).replace(/\s*\(#\d+\)$/, "").trim();
  const description = body?.replace(/<!--[\s\S]*?-->/g, "").trim() || null;
  const subject = featureVerb.exec(name)?.[1];
  if (markedFeature || prefixed || (subject && !upkeepSubject.test(subject))) return { title: name, description };
  const significantTitle = name.replace(/^[a-z]+(?:\([^)]*\))?!?:\s*/i, "").trim();
  if (!description && (genericTitle.test(significantTitle) || !/\p{L}.*\s+.*\p{L}/u.test(significantTitle))) return;
  return { title: name, description, kind: "update" };
}

// Each subsequent page reads the same Git revision, even if the branch advances.
async function readHistory(client: GitHubClient, task: HistoryTask, author: string, window: Window,
  record: (node: z.infer<typeof commit>) => void, signal: AbortSignal, claimPage: () => boolean, featureDetails: boolean) {
  const repo = task.repo;
  const [owner, name] = repo.split("/");
  let revision = task.revision ?? "HEAD";
  let cursor: string | null = task.cursor ?? null;
  let read = false;
  const cursors = new Set<string>();
  while (!signal.aborted && claimPage()) {
    const page: Result<z.infer<typeof historySchema>> = await query(client, changeHistoryQuery, { owner, name, author, ...window, revision, cursor, featureDetails }, historySchema, signal);
    if (!page.ok) {
      if (page.code === "rate_limited") return { read, complete: false, failure: page };
      if (["timeout", "upstream_unavailable"].includes(page.code) && !task.retried) {
        return { read, complete: false, next: { repo, ...(cursor && { revision, cursor }), retried: true } };
      }
      return { read, complete: false };
    }
    const result: z.infer<typeof historySchema>["repository"] = page.value.repository;
    if (!result || result.nameWithOwner.toLowerCase() !== repo.toLowerCase()
      || (client.visibility === "public" && result.visibility !== "PUBLIC")) return { read, complete: false };
    if (result.isEmpty) return { read: true, complete: true };
    if (!result.object) return { read, complete: false };
    revision = result.object.oid;
    const nodes = result.object.history.nodes;
    const pageInfo: { hasNextPage: boolean; endCursor: string | null } = result.object.history.pageInfo;
    read = true;
    for (const node of nodes) {
      const day = Date.parse(node.committedDate);
      if (node.parents.totalCount <= 1 && day >= Date.parse(window.from) && day <= Date.parse(window.through)) record(node);
    }
    if (!pageInfo.hasNextPage) return { read, complete: true };
    if (!pageInfo.endCursor || pageInfo.endCursor === cursor || cursors.has(pageInfo.endCursor)) return { read, complete: false };
    cursor = pageInfo.endCursor;
    cursors.add(pageInfo.endCursor);
  }
  return { read, complete: false, next: { repo, ...(cursor && { revision, cursor }) } };
}

export async function getChangeReport(client: GitHubClient, login: string, accountId: number, window: Window,
  project: string | undefined, signal: AbortSignal, pending?: HistoryTask[]): Promise<Result<ChangeBatch>> {
  const scope = [`author:${login}`, "is:pr", client.visibility === "public" && "is:public", project && `repo:${project}`].filter(Boolean).join(" ");
  const range = `${window.from.split(".")[0]}Z..${window.through.split(".")[0]}Z`;
  const result = await query(client, changeScopeQuery, {
    login, ...window, discover: !project && !pending, totals: !pending, opened: `${scope} created:${range}`,
    merged: `${scope} is:merged merged:${range} sort:updated-desc`, featureSample: project ? 50 : 1,
  }, scopeSchema, signal);
  if (!result.ok) return result;
  const { user, opened, merged } = result.value;
  if (!user || user.databaseId !== accountId) return fail("not_found");
  const author = user.id;
  const groups = user.contributionsCollection;
  const repos = project ? [project] : [...new Set(groups?.commitContributionsByRepository
    .filter(({ repository: repo }) => client.visibility === "personal" || repo.visibility === "PUBLIC")
    .map(({ repository: repo }) => repo.nameWithOwner.toLowerCase()))];
  const tasks: HistoryTask[] = pending ?? repos.map(repo => ({ repo }));
  let incomplete = !project && !pending && repos.length !== groups?.totalRepositoriesWithContributedCommits;
  const remaining: HistoryTask[] = [];
  const repositories: string[] = [];
  const diffs: ChangeBatch["diffs"] = [];
  const highlights = projectHighlights();
  for (const pr of merged?.nodes ?? []) {
    if (!pr || !project || pr.repository.nameWithOwner.toLowerCase() !== project.toLowerCase()
      || (client.visibility === "public" && pr.repository.visibility !== "PUBLIC")) continue;
    const highlight = shippedHighlight(pr.title, pr.body, pr.labels?.nodes.some(label => featureLabel.test(label.name.trim())));
    if (highlight) highlights.add(highlight);
  }

  const seen = new Set<string>();
  let added = 0, removed = 0, next = 0, pages = 0;
  let blocked: Extract<Result<never>, {ok: false}> | undefined;
  const finishBy = Date.now() + 6_000;
  const withinBudget = () => pages < 12 && Date.now() < finishBy && !signal.aborted && !blocked;
  const record = (node: z.infer<typeof commit>) => {
    if (seen.has(node.oid)) return;
    seen.add(node.oid);
    diffs.push([node.oid, node.additions, node.deletions]);
    added += node.additions;
    removed += node.deletions;
    if (project && node.messageHeadline) {
      const highlight = shippedHighlight(node.messageHeadline, node.messageBody);
      if (highlight) highlights.add(highlight);
    }
  };
  async function worker() {
    while (next < tasks.length && withinBudget()) {
      const task = tasks[next++];
      const history = await readHistory(client, task, author, window, record, signal, () => {
        if (!withinBudget()) return false;
        pages++;
        return true;
      }, Boolean(project));
      if (history.read) repositories.push(task.repo);
      if (history.failure) blocked = history.failure;
      if (history.next) remaining.push(history.next);
      else if (!history.complete) incomplete = true;
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, tasks.length) }, worker));
  if (blocked) return blocked;
  remaining.push(...tasks.slice(next));
  const complete = !incomplete && remaining.length === 0;
  const lineCount = (n: number) => complete || repositories.length ? metric(n, "derived", !complete) : unavailable<number>();
  return success({
    pending: remaining, incomplete, repositories, diffs,
    linesAdded: lineCount(added), linesRemoved: lineCount(removed),
    opened: opened ? metric(opened.issueCount, "measured") : unavailable(),
    merged: merged ? metric(merged.issueCount, "measured") : unavailable(),
    features: highlights.values(), commitsRead: seen.size, repositoriesRead: repositories.length,
  });
}
