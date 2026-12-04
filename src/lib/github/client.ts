import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { fail, normalizeHttpError, success, type Result } from "./errors";

const API = "https://api.github.com";
const requestTimeoutMs = 4_000;
const errorBody = z.object({ message: z.string() });
type RateBucket = "anonymous-core" | "authenticated-core" | "search" | "graphql";

export function createGitHubClient(token?: string, request: typeof fetch = fetch, visibility: "public" | "personal" = "public") {
  let verified = false;
  let verification: Promise<Result<true>> | undefined;
  const blockedUntil = new Map<RateBucket, number>();
  function validScopes(header: string) {
    const scopes = header.split(",").map((scope) => scope.trim()).filter(Boolean);
    return visibility === "public" ? scopes.length === 0
      : scopes.includes("read:user") && scopes.every((scope) => scope === "read:user" || scope === "offline_access");
  }

  function backOff(bucket: RateBucket, seconds: number) {
    const until = Date.now() + seconds * 1000;
    blockedUntil.set(bucket, Math.max(blockedUntil.get(bucket) ?? 0, until));
  }

  async function send(path: string, signal: AbortSignal, body?: object, useToken = false) {
    const bucket = body ? "graphql" : path.startsWith("/search/") ? "search"
      : useToken ? "authenticated-core" : "anonymous-core";
    for (let attempt = 0; ; attempt++) {
      if (signal.aborted) return fail("timeout");
      const remaining = (blockedUntil.get(bucket) ?? 0) - Date.now();
      if (remaining > 0) return fail("rate_limited", Math.ceil(remaining / 1000));
      const timeout = AbortSignal.timeout(requestTimeoutMs);
      const combined = AbortSignal.any([signal, timeout]);
      const headers = new Headers({
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2026-03-10",
        "User-Agent": "GitReplay",
      });
      if (useToken && token) headers.set("Authorization", `Bearer ${token}`);
      if (body) headers.set("Content-Type", "application/json");

      try {
        const response = await request(API + path, {
          method: body ? "POST" : "GET",
          body: body && JSON.stringify(body),
          headers,
          signal: combined,
          cache: "no-store",
          redirect: "error",
        });
        const payload: unknown = await response.json().catch(() => undefined);
        if (combined.aborted) return fail("timeout");
        if (response.ok) {
          const scopes = response.headers.get("x-oauth-scopes");
          if (useToken && scopes !== null && !validScopes(scopes)) {
            verified = false;
            return fail("configuration_error");
          }
          return success({ payload, headers: response.headers });
        }
        const error = errorBody.safeParse(payload);
        const failure = normalizeHttpError(response.status, response.headers, error.data?.message);
        if (failure.retryAfter !== undefined) backOff(bucket, failure.retryAfter);
        if (attempt || response.status < 500 || failure.code === "rate_limited") return failure;
      } catch {
        if (combined.aborted) return fail("timeout");
        if (attempt) return fail("upstream_unavailable");
      }

      try {
        await delay(120 + Math.random() * 130, undefined, { signal });
      } catch {
        return fail("timeout");
      }
    }
  }

  async function verifyToken(signal: AbortSignal): Promise<Result<true>> {
    if (!token) return fail("configuration_error");
    if (verified) return success(true);
    const pending = verification ??= (async () => {
      const response = await send("/rate_limit", signal, undefined, true);
      if (!response.ok) return response;
      const scopes = response.value.headers.get("x-oauth-scopes");
      if (scopes === null || !validScopes(scopes)) {
        return fail("configuration_error");
      }
      verified = true;
      return success<true>(true);
    })();
    const result = await pending;
    if (verification === pending) verification = undefined;
    return result;
  }

  async function rest<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal, authenticated = false) {
    if (authenticated) {
      const checked = await verifyToken(signal);
      if (!checked.ok) return checked;
    }
    const response = await send(path, signal, undefined, authenticated);
    if (!response.ok) return response;
    const data = schema.safeParse(response.value.payload);
    return data.success ? success(data.data) : fail("invalid_upstream");
  }

  async function graphql(query: string, variables: object, signal: AbortSignal) {
    const checked = await verifyToken(signal);
    if (!checked.ok) return checked;
    return send("/graphql", signal, { query, variables }, true);
  }

  return { rest, graphql, visibility, hasToken: Boolean(token), backOffGraphql: (seconds: number) => backOff("graphql", seconds) };
}

export type GitHubClient = ReturnType<typeof createGitHubClient>;
