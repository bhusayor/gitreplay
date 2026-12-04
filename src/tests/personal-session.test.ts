import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET as begin } from "@/app/api/github/connect/route";
import { GET as callback } from "@/app/api/github/callback/route";
import { GET as personal, POST as end } from "@/app/api/github/personal/route";
import { graphResponse, fixtureCollection, syntheticProfile, syntheticRepo } from "./fixtures/github";

const origin = "http://localhost:3000";
const userToken = "gho_TESTONLY";
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("GITHUB_OAUTH_CLIENT_ID", "test-only-client");
  vi.stubEnv("GITHUB_OAUTH_CLIENT_SECRET", "test-only-secret");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", origin);
  request.mockReset();
  request.mockRejectedValue(new Error("Unexpected GitHub request"));
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function cookie(response: Response, name: string) {
  const value = response.headers.get("set-cookie")?.match(new RegExp(`(?:^|,\\s*)${name}=([A-Za-z0-9_-]+)`))?.[1];
  expect(value).toBeTruthy();
  return `${name}=${value}`;
}

it("connects with PKCE, binds the personal report to the viewer, and keeps private data out of public/share URLs", async () => {
  const start = begin(new NextRequest(`${origin}/api/github/connect?year=2024`));
  const authorize = new URL(start.headers.get("location") ?? "");
  expect(authorize.origin).toBe("https://github.com");
  expect(authorize.searchParams.get("scope")).toBe("read:user offline_access");
  const state = authorize.searchParams.get("state");
  const flow = cookie(start, "gitreplay_connect");
  const callbackRequest = new NextRequest(`${origin}/api/github/callback?code=TEST&state=${state}`, { headers: { cookie: flow } });
  request.mockImplementationOnce(async (url, options) => {
    expect(String(url)).toBe("https://github.com/login/oauth/access_token");
    const form = new URLSearchParams(String(options?.body));
    expect(createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url"))
      .toBe(authorize.searchParams.get("code_challenge"));
    return Response.json({ access_token: userToken, scope: "read:user", token_type: "bearer", expires_in: 1200 });
  })
    .mockResolvedValueOnce(Response.json({}, { headers: { "x-oauth-scopes": "read:user" } }))
    .mockResolvedValueOnce(Response.json(syntheticProfile, { headers: { "x-oauth-scopes": "read:user" } }));

  const signedIn = await callback(callbackRequest);
  expect(signedIn.headers.get("location")).toBe(`${origin}/?personal=1&year=2024`);
  const session = cookie(signedIn, "gitreplay_session");
  expect(session).not.toContain(userToken);
  expect(signedIn.headers.get("set-cookie")).toContain("HttpOnly");

  const collection = fixtureCollection();
  const confidential = { ...syntheticRepo, visibility: "PRIVATE" };
  request.mockResolvedValueOnce(graphResponse({
    ...collection,
    commitContributionsByRepository: [{ repository: confidential, contributions: { totalCount: 5 } }],
    repositoryContributions: {
      nodes: [{ isRestricted: false, repository: confidential }],
      pageInfo: { hasNextPage: false, endCursor: null },
    },
  })).mockResolvedValueOnce(Response.json({ TypeScript: 30 }));
  const owned = await personal(new NextRequest(`${origin}/api/github/personal?year=2024&username=other`, { headers: { cookie: session } }));
  expect(owned.status).toBe(200);
  expect(owned.headers.get("cache-control")).toBe("private, no-store");
  const json = await owned.json();
  expect(json).toMatchObject({
    visibility: "personal",
    profile: { username: syntheticProfile.login },
    mostContributedToRepositories: { value: [{ name: confidential.nameWithOwner, private: true, commits: 5 }] },
    repositoryBreakdown: { value: [{ name: confidential.nameWithOwner, private: true, commits: { value: 5 } }] },
  });
  expect(JSON.stringify(json)).not.toContain(userToken);

  const crossSite = end(new NextRequest(`${origin}/api/github/personal`, { method: "POST",
    headers: { cookie: session, Origin: "https://unrelated.example" } }));
  expect(crossSite.status).toBe(403);
  const ended = end(new NextRequest(`${origin}/api/github/personal`, { method: "POST", headers: { cookie: session, Origin: origin } }));
  expect(ended.status).toBe(200);
  expect((await personal(new NextRequest(`${origin}/api/github/personal?year=2024`, { headers: { cookie: session } }))).status).toBe(401);
  expect((await callback(callbackRequest)).headers.get("location")).toContain("connection=failed");
  expect(request).toHaveBeenCalledTimes(5);
});

it("rejects callback state mismatches before sending a code to GitHub", async () => {
  const start = begin(new NextRequest(`${origin}/api/github/connect?year=2024`));
  const result = await callback(new NextRequest(`${origin}/api/github/callback?code=TEST&state=invalid`, {
    headers: { cookie: cookie(start, "gitreplay_connect") },
  }));
  expect(result.headers.get("location")).toContain("connection=failed");
  expect(request).not.toHaveBeenCalled();
});

it("rejects tokens with unexpected repo permissions", async () => {
  const start = begin(new NextRequest(`${origin}/api/github/connect?year=2024`));
  const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
  request.mockResolvedValueOnce(Response.json({
    access_token: userToken, scope: "read:user,repo", token_type: "bearer", expires_in: 1200,
  }));
  const result = await callback(new NextRequest(`${origin}/api/github/callback?code=TEST&state=${state}`, {
    headers: { cookie: cookie(start, "gitreplay_connect") },
  }));
  expect(result.headers.get("location")).toContain("connection=failed");
  expect(request).toHaveBeenCalledTimes(1);
});
