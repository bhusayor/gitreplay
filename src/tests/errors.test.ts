import { describe, expect, it } from "vitest";
import { normalizeHttpError } from "@/lib/github/errors";
import { MemoryCache } from "@/lib/cache/memory-cache";

describe("GitHub error normalization", () => {
  it.each([
    [401, "invalid_credentials"], [403, "forbidden"], [404, "not_found"], [410, "not_found"],
    [503, "upstream_unavailable"], [504, "timeout"],
  ])("maps HTTP %s to %s", (status, code) => {
    expect(normalizeHttpError(status, new Headers())).toMatchObject({ ok: false, code });
  });
  it("honors GitHub's primary reset and secondary retry timing", () => {
    expect(normalizeHttpError(403, new Headers({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "30" }), "", 20_000))
      .toEqual({ ok: false, code: "rate_limited", retryAfter: 10 });
    expect(normalizeHttpError(403, new Headers({ "retry-after": "90" }), "secondary rate limit"))
      .toEqual({ ok: false, code: "rate_limited", retryAfter: 90 });
  });
});

it("expires cache entries and evicts the least recently used entry", () => {
  const cache = new MemoryCache<number>(2);
  cache.set("a", 1, 100, 0);
  cache.set("b", 2, 100, 0);
  expect(cache.get("a", 10)).toBe(1);
  cache.set("c", 3, 100, 20);
  expect(cache.get("b", 30)).toBeUndefined();
  expect(cache.get("a", 100)).toBeUndefined();
  expect(cache.get("c", 100)).toBe(3);
});
