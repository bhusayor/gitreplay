import "server-only";
import { z } from "zod";

const environment = z.object({
  GITHUB_TOKEN: z.string().trim().transform((token) => token || undefined)
    .pipe(z.string().regex(/^ghp_[A-Za-z0-9]+$/).optional()).optional(),
  NEXT_PUBLIC_APP_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
  GITREPLAY_CACHE_TTL_SECONDS: z.coerce.number().int().min(1).max(3600).default(300),
});

export function readServerConfig() {
  return environment.safeParse({
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    GITREPLAY_CACHE_TTL_SECONDS: process.env.GITREPLAY_CACHE_TTL_SECONDS,
  });
}
