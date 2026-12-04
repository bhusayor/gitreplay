import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGitHubClient } from "@/lib/github/client";
import { classicToken, fixtureCollection, graphResponse, publicEmail, syntheticProfile, syntheticRepo } from "./fixtures/github";

const api = "http://localhost:3000/api";
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GITHUB_TOKEN", classicToken);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url) => {
    throw new Error(`Unexpected mocked fetch: ${String(url)}`);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function lookup(body: object) {
  const { POST } = await import("@/app/api/github/lookup/route");
  return POST(new Request(`${api}/github/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

async function wrapped(year = "2024") {
  const { GET } = await import("@/app/api/wrapped/[username]/route");
  return GET(new Request(`${api}/wrapped/fixture-dev?year=${year}`), {
    params: Promise.resolve({ username: syntheticProfile.login }),
  });
}

const scopeCheck = () => Response.json({}, { headers: { "x-oauth-scopes": "" } });

describe("GitHub lookup route", () => {
  beforeEach(() => { vi.stubEnv("GITHUB_TOKEN", undefined); });
  it("returns only normalized public fields for a personal account", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(syntheticProfile));
    const result = await lookup({ username: "Fixture-Dev" });
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("no-store");
    const body = await result.json();
    expect(body.candidates[0]).toEqual({
      accountId: 123, username: "fixture-dev", displayName: "Fixture Developer",
      avatarUrl: "https://avatars.githubusercontent.com/u/123", profileUrl: "https://github.com/fixture-dev",
      createdAt: syntheticProfile.created_at,
    });
    expect(JSON.stringify(body)).not.toContain(publicEmail);
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has("authorization")).toBe(false);
  });

  it("accepts nullable public profile fields", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...syntheticProfile, name: null, avatar_url: null, created_at: null }));
    const response = await lookup({ username: "fixture-dev" });
    expect((await response.json()).candidates[0]).toMatchObject({ displayName: null, avatarUrl: null, createdAt: null });
  });

  it("returns all verified public email candidates and discards fuzzy or private matches", async () => {
    vi.stubEnv("GITHUB_TOKEN", classicToken);
    fetchMock
      .mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json({
        total_count: 3, incomplete_results: false,
        items: [syntheticProfile, { type: "User", login: "fixture-second" }, { type: "User", login: "fixture-other" }],
      }))
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(Response.json({ ...syntheticProfile, id: 124, login: "fixture-second" }))
      .mockResolvedValueOnce(Response.json({ ...syntheticProfile, id: 125, login: "fixture-other", email: null }));
    const result = await lookup({ email: publicEmail });
    const body = await result.json();
    expect(body.candidates.map((account: { username: string }) => account.username)).toEqual(["fixture-dev", "fixture-second"]);
    expect(JSON.stringify(body)).not.toContain(publicEmail);
    expect(new URL(String(fetchMock.mock.calls[1][0])).searchParams.get("q")).toBe(`"${publicEmail}" in:email type:user`);
  });

  it("returns a neutral username fallback for an undiscoverable email", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ total_count: 0, incomplete_results: false, items: [] }));
    const result = await lookup({ email: publicEmail });
    expect(result.status).toBe(404);
    expect((await result.json()).error).toMatchObject({ code: "email_not_found", message: expect.stringContaining("username") });
  });

  it("rejects invalid input before contacting GitHub", async () => {
    expect((await lookup({ username: "https://github.com/fixture-dev" })).status).toBe(400);
    expect((await lookup({ email: "a".repeat(1500) })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [404, "not_found"], [403, "forbidden"], [200, "invalid_upstream"],
  ])("normalizes a profile response with status %s", async (status, code) => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: "upstream-only details" }, { status }));
    const body = await (await lookup({ username: "fixture-dev" })).json();
    expect(body.error.code).toBe(code);
    expect(JSON.stringify(body)).not.toContain("upstream-only details");
  });

  it("rejects organization accounts", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...syntheticProfile, type: "Organization" }));
    expect((await lookup({ username: "fixture-dev" })).status).toBe(422);
  });

  it("retries one transient error and never retries a rate limit", async () => {
    fetchMock.mockImplementation(async () => Response.json({}, { status: 503 }));
    expect((await lookup({ username: "fixture-dev" })).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fetchMock.mockReset().mockResolvedValueOnce(Response.json({}, { status: 429, headers: { "retry-after": "90" } }));
    const result = await lookup({ username: "fixture-dev" });
    expect(result.status).toBe(429);
    expect(result.headers.get("retry-after")).toBe("90");
    expect((await lookup({ username: "fixture-dev" })).status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Wrapped route", () => {
  it("uses the authenticated GraphQL aggregates, follows repository cursors, and estimates languages", async () => {
    const collection = fixtureCollection();
    fetchMock
      .mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(graphResponse({
        ...collection, totalRepositoryContributions: 2,
        repositoryContributions: { ...collection.repositoryContributions, pageInfo: { hasNextPage: true, endCursor: "next" } },
      }));
    fetchMock.mockImplementation(async (url, options) => {
      if (String(url).endsWith("/languages")) return Response.json({ TypeScript: 800, CSS: 200 });
      expect(JSON.parse(String(options?.body)).variables.cursor).toBe("next");
      return graphResponse({
        repositoryContributions: {
          nodes: [{ isRestricted: false, repository: { ...syntheticRepo, nameWithOwner: "fixture-dev/other", url: "https://github.com/fixture-dev/other" } }],
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      });
    });
    const response = await wrapped();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.commitContributions.value).toBe(5);
    expect(body.totalVisibleContributions.value).toBe(6);
    expect(body.dataCutoffDate).toBe("2024-12-31");
    expect(body.repositoriesCreated.value).toHaveLength(2);
    expect(body.repositoryBreakdown).toMatchObject({ status: "complete", value: [
      { name: syntheticRepo.nameWithOwner, commits: { value: 5 }, issues: { value: 0 }, createdThisYear: { value: true } },
      { name: "fixture-dev/other", commits: { value: 0 }, createdThisYear: { value: true } },
    ] });
    expect(body.estimatedRepositoryLanguages).toMatchObject({ provenance: "estimated", value: { commitsCovered: 5 } });
    expect(body.completeness.status).toBe("complete");
    expect(JSON.stringify(body)).not.toContain(classicToken);
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get("authorization")).toBe(`Bearer ${classicToken}`);
  });

  it("retains verified data during partial GraphQL failures", async () => {
    fetchMock
      .mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(graphResponse({ ...fixtureCollection({ empty: true }), totalIssueContributions: null }, [
        { message: "internal GraphQL failure", path: ["user", "contributionsCollection", "totalIssueContributions"] },
      ]));
    const response = await wrapped();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.completeness.status).toBe("partial");
    expect(body.totalVisibleContributions.value).toBe(0);
    expect(body.issueContributions).toMatchObject({ value: null, status: "unavailable" });
    expect(JSON.stringify(body)).not.toContain("internal GraphQL failure");
  });

  it("recognizes rate limiting inside a successful GraphQL HTTP response", async () => {
    fetchMock.mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(Response.json({ data: null, errors: [{ type: "RATE_LIMITED", message: "API limit" }] }));
    expect((await wrapped()).status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("marks empty language data unavailable while preserving commit counts", async () => {
    fetchMock.mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(graphResponse(fixtureCollection()))
      .mockResolvedValueOnce(Response.json({}));
    const body = await (await wrapped()).json();
    expect(body.commitContributions.value).toBe(5);
    expect(body.estimatedRepositoryLanguages).toMatchObject({ value: null, status: "unavailable" });
    expect(body.completeness.status).toBe("partial");
  });

  it("rejects unexpected non-public repository data without exposing aggregates", async () => {
    const collection = fixtureCollection();
    fetchMock.mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(graphResponse({
        ...collection,
        commitContributionsByRepository: [
          { repository: { ...syntheticRepo, visibility: "INTERNAL" }, contributions: { totalCount: 5 } },
        ],
      }));
    const response = await wrapped();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain(syntheticRepo.nameWithOwner);
  });

  it("reuses a complete public development result after resolving the current account", async () => {
    vi.stubEnv("NODE_ENV", "development");
    fetchMock.mockResolvedValueOnce(scopeCheck())
      .mockResolvedValueOnce(Response.json(syntheticProfile))
      .mockResolvedValueOnce(graphResponse(fixtureCollection({ empty: true })))
      .mockResolvedValueOnce(Response.json({ ...syntheticProfile, name: "Updated Fixture" }));
    expect((await wrapped()).status).toBe(200);
    const body = await (await wrapped()).json();
    expect(body.profile.displayName).toBe("Updated Fixture");
    expect(body.totalVisibleContributions.value).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it.each([401, 200])("rejects credentials or non-public scopes before reading contributions (HTTP %d)", async (status) => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status, headers: { "x-oauth-scopes": "repo" } }));
    const result = await wrapped();
    expect(result.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a future year without an upstream request", async () => {
    expect((await wrapped("9999")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("normalizes an aborted upstream call as a timeout", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new DOMException("aborted", "AbortError"));
    const client = createGitHubClient(undefined, request);
    await expect(client.graphql("query {}", {}, AbortSignal.abort())).resolves.toMatchObject({ code: "configuration_error" });
    const { z } = await import("zod");
    await expect(client.rest("/users/fixture-dev", z.object({}), AbortSignal.abort())).resolves.toMatchObject({ code: "timeout" });
    expect(request).not.toHaveBeenCalled();
  });
});
