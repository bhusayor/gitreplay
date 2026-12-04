import "server-only";
import { z } from "zod";
import type { PublicProfile } from "@/types/wrapped";
import { usernameSchema } from "@/lib/validation/inputs";
import type { GitHubClient } from "./client";
import { fail, success, type Result } from "./errors";

const profileSchema = z.object({
  id: z.number().int().positive(),
  login: usernameSchema,
  type: z.string(),
  name: z.string().nullish(),
  avatar_url: z.url({ protocol: /^https$/, hostname: /^avatars\.githubusercontent\.com$/ }).nullish().catch(null),
  created_at: z.iso.datetime().nullish(),
  email: z.string().nullish(),
});

const searchSchema = z.object({
  incomplete_results: z.boolean(),
  total_count: z.number().int().nonnegative(),
  items: z.array(z.object({ login: usernameSchema, type: z.string() })).max(10),
});

const languageSchema = z.record(z.string().min(1), z.number().int().nonnegative());

function publicProfile(account: z.infer<typeof profileSchema>): PublicProfile {
  return {
    accountId: account.id,
    username: account.login,
    displayName: account.name || null,
    avatarUrl: account.avatar_url ?? null,
    profileUrl: `https://github.com/${account.login}`,
    createdAt: account.created_at ?? null,
  };
}

export async function lookupUsername(client: GitHubClient, username: string, signal: AbortSignal) {
  const account = await client.rest(`/users/${encodeURIComponent(username)}`, profileSchema, signal, client.hasToken);
  if (!account.ok) return account;
  return account.value.type === "User" ? success(publicProfile(account.value)) : fail("unsupported_account");
}

export async function lookupViewer(client: GitHubClient, signal: AbortSignal) {
  if (client.visibility !== "personal") return fail("forbidden");
  const account = await client.rest("/user", profileSchema, signal, true);
  if (!account.ok) return account;
  return account.value.type === "User" ? success(publicProfile(account.value)) : fail("unsupported_account");
}

export async function lookupPublicEmail(
  client: GitHubClient, email: string, signal: AbortSignal,
): Promise<Result<{ candidates: PublicProfile[]; partial: boolean }>> {
  const candidates = new Map<number, PublicProfile>();
  const seen = new Set<string>();
  let partial = false;
  const pageSize = 10;

  for (let page = 1; page <= 3; page++) {
    const query = new URLSearchParams({ q: `"${email}" in:email type:user`, per_page: String(pageSize), page: String(page) });
    const search = await client.rest(`/search/users?${query}`, searchSchema, signal, client.hasToken);
    if (!search.ok) return search;
    partial ||= search.value.incomplete_results;

    for (const item of search.value.items) {
      if (item.type !== "User" || seen.has(item.login)) continue;
      seen.add(item.login);
      const profile = await client.rest(`/users/${encodeURIComponent(item.login)}`, profileSchema, signal, true);
      if (!profile.ok) {
        if (profile.code !== "not_found") return profile;
        partial = true;
        continue;
      }
      if (profile.value.type === "User" && profile.value.email?.toLowerCase() === email) {
        candidates.set(profile.value.id, publicProfile(profile.value));
      }
    }

    if (search.value.total_count <= page * pageSize) break;
    if (page === 3) partial = true;
  }

  return candidates.size ? success({ candidates: [...candidates.values()], partial }) : fail("email_not_found");
}

export function repositoryLanguages(client: GitHubClient, name: string, signal: AbortSignal) {
  const path = name.split("/").map(encodeURIComponent).join("/");
  return client.rest(`/repos/${path}/languages`, languageSchema, signal, true);
}
