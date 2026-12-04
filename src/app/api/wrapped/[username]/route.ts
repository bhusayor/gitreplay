import type { WrappedData } from "@/types/wrapped";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { admitRequest, requestDeadline, resultResponse, serviceConfiguration } from "@/lib/github/api";
import { fail, success } from "@/lib/github/errors";
import { lookupUsername } from "@/lib/github/rest";
import { retrieveWrapped } from "@/lib/github/wrapped-service";
import { usernameSchema, yearSchema } from "@/lib/validation/inputs";

export const runtime = "nodejs";
const cache = new MemoryCache<WrappedData>(64);

export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  const throttled = admitRequest("wrapped");
  if (throttled) return resultResponse(throttled);
  const now = new Date();
  const username = usernameSchema.safeParse((await context.params).username);
  const query = new URL(request.url).searchParams;
  const year = yearSchema(now).safeParse(query.get("year") ?? undefined);
  if (!username.success || !year.success || query.getAll("year").length > 1) {
    return resultResponse(fail("invalid_input"));
  }

  const signal = requestDeadline(request);
  const config = serviceConfiguration();
  if (!config.ok) return resultResponse(config);
  const profile = await lookupUsername(config.client, username.data, signal);
  if (!profile.ok) return resultResponse(profile);

  const dateKey = year.data === now.getUTCFullYear() ? now.toISOString().slice(0, 10) : "closed";
  const key = `v1:public:${profile.value.accountId}:${year.data}:${dateKey}`;
  const development = process.env.NODE_ENV === "development";
  const hit = development ? cache.get(key) : undefined;
  if (hit) return resultResponse(success({ ...hit, profile: profile.value }));

  const result = await retrieveWrapped(config.client, profile.value, year.data, now, signal);
  if (development && result.ok && result.value.completeness.status === "complete"
    && result.value.restrictedContributionCount.value === 0) {
    cache.set(key, result.value, config.cacheTtlMs);
  }
  return resultResponse(result);
}
