import "server-only";
import { randomUUID } from "node:crypto";
import { readServerConfig } from "@/config/server";
import { createGitHubClient, type GitHubClient } from "./client";
import { errorDetails, fail, type Failure, type Result } from "./errors";

type Bucket = "lookup" | "wrapped" | "personal" | "connect" | "changes";
const requests = new Map<Bucket, { until: number; count: number }>();
let activeClient: { token: string | undefined; client: GitHubClient } | undefined;

export function admitRequest(bucket: Bucket): Failure | undefined {
  const now = Date.now();
  const window = requests.get(bucket);
  if (!window || window.until <= now) {
    requests.set(bucket, { until: now + 60_000, count: 1 });
    return;
  }
  const limit = { wrapped: 6, lookup: 15, connect: 15, personal: 12, changes: 28 }[bucket];
  if (window.count >= limit) return fail("rate_limited", Math.ceil((window.until - now) / 1000));
  window.count++;
}

export function serviceConfiguration() {
  const parsed = readServerConfig();
  if (!parsed.success) return fail("configuration_error");
  const token = parsed.data.GITHUB_TOKEN;
  if (!activeClient || activeClient.token !== token) {
    activeClient = { token, client: createGitHubClient(token, (...args) => fetch(...args)) };
  }
  return {
    ok: true as const,
    client: activeClient.client,
    cacheTtlMs: parsed.data.GITREPLAY_CACHE_TTL_SECONDS * 1000,
  };
}

export function requestDeadline(request: Request) {
  return AbortSignal.any([request.signal, AbortSignal.timeout(22_000)]);
}

export function resultResponse<T>(result: Result<T>) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (result.ok) return Response.json(result.value, { headers });
  const [status, message] = errorDetails[result.code];
  if (result.retryAfter !== undefined) headers.set("Retry-After", String(result.retryAfter));
  return Response.json({
    error: { code: result.code, message, requestId: randomUUID() },
  }, { status, headers });
}

export async function readJsonBody(request: Request, signal: AbortSignal, limit = 1024): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
    || Number(request.headers.get("content-length")) > limit || !request.body) return;
  const reader = request.body.getReader();
  const onAbort = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", onAbort, { once: true });
  if (signal.aborted) onAbort();

  try {
    let bytes = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        onAbort();
        return;
      }
      text += decoder.decode(value, { stream: true });
    }
    if (!signal.aborted) {
      const body: unknown = JSON.parse(text + decoder.decode());
      return body;
    }
  } catch {
    return;
  } finally {
    signal.removeEventListener("abort", onAbort);
    reader.releaseLock();
  }
}
