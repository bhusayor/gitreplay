import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createGitHubClient, type GitHubClient } from "./client";
import { lookupViewer } from "./rest";
import type { PublicProfile } from "@/types/wrapped";

const flowCookie = "gitreplay_connect";
const sessionCookie = "gitreplay_session";
const flowTtl = 600;
const sessionTtl = 3600;
const opaqueId = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const codeSchema = z.string().min(1).max(256);
const tokenSchema = z.object({
  access_token: z.string().regex(/^gho_[A-Za-z0-9]+$/),
  scope: z.string(),
  token_type: z.string().toLowerCase().pipe(z.literal("bearer")),
  expires_in: z.number().int().positive(),
});

type Entry<T> = { value: T; timer: ReturnType<typeof setTimeout> };
type Flow = { verifier: string; year: number };
type Session = { client: GitHubClient; profile: PublicProfile };
const shared = globalThis as typeof globalThis & {
  gitReplayPersonal?: { flows: Map<string, Entry<Flow>>; sessions: Map<string, Entry<Session>> };
};
const store = shared.gitReplayPersonal ??= { flows: new Map(), sessions: new Map() };

function remove<T>(entries: Map<string, Entry<T>>, id: string) {
  const entry = entries.get(id);
  if (entry) clearTimeout(entry.timer);
  entries.delete(id);
}

function keep<T>(entries: Map<string, Entry<T>>, id: string, value: T, seconds: number) {
  // Bound retained flows and credentials in a single process.
  if (entries.size >= 512) {
    const oldest = entries.keys().next();
    if (!oldest.done) remove(entries, oldest.value);
  }
  const timer = setTimeout(() => entries.delete(id), seconds * 1000);
  timer.unref();
  entries.set(id, { value, timer });
}

export function personalConfig() {
  const id = process.env.GITHUB_OAUTH_CLIENT_ID?.trim();
  const secret = process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim();
  const parsed = z.url({ protocol: /^https?$/ }).safeParse(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  if (!id || !secret || !parsed.success) return null;
  const url = new URL(parsed.data);
  if (url.username || url.password || (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
  return { id, secret, origin: url.origin, callback: new URL("/api/github/callback", url.origin).href };
}

type Config = NonNullable<ReturnType<typeof personalConfig>>;

function cookie(maxAge: number, origin: string, path = "/") {
  return { path, maxAge, httpOnly: true, sameSite: "lax" as const, secure: origin.startsWith("https:") };
}

export function privateHeaders<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Vary", "Cookie");
  return response;
}

export function personalRedirect(origin: string, search: Record<string, string>) {
  const target = new URL("/", origin);
  target.search = new URLSearchParams(search).toString();
  return privateHeaders(NextResponse.redirect(target, 303));
}

function personalHome(origin: string, year: number) {
  return personalRedirect(origin, { personal: "1", year: String(year) });
}

function validCookie(request: NextRequest, name: string) {
  const parsed = opaqueId.safeParse(request.cookies.get(name)?.value);
  return parsed.success ? parsed.data : undefined;
}

export function getPersonalSession(request: NextRequest) {
  const id = validCookie(request, sessionCookie);
  return id ? store.sessions.get(id)?.value : undefined;
}

export function beginConnection(request: NextRequest, config: Config, year: number) {
  if (getPersonalSession(request)) return personalHome(config.origin, year);
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const oldFlow = validCookie(request, flowCookie);
  if (oldFlow) remove(store.flows, oldFlow);
  keep(store.flows, state, { verifier, year }, flowTtl);
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.search = new URLSearchParams({
    client_id: config.id,
    redirect_uri: config.callback,
    scope: "read:user offline_access",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    allow_signup: "false",
  }).toString();
  const response = privateHeaders(NextResponse.redirect(authorize, 303));
  response.cookies.set(flowCookie, state, cookie(flowTtl, config.origin, "/api/github"));
  return response;
}

export async function finishConnection(request: NextRequest, config: Config) {
  const state = validCookie(request, flowCookie);
  const flow = state && state === request.nextUrl.searchParams.get("state") ? store.flows.get(state)?.value : undefined;
  if (state) remove(store.flows, state);
  const code = codeSchema.safeParse(request.nextUrl.searchParams.get("code"));
  let response = personalRedirect(config.origin, { connection: "failed" });

  if (flow && code.success) {
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]);
      const exchange = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: config.id, client_secret: config.secret, code: code.data,
          redirect_uri: config.callback, code_verifier: flow.verifier,
        }),
        cache: "no-store", redirect: "error", signal,
      });
      const parsed = tokenSchema.safeParse(exchange.ok ? await exchange.json() : null);
      if (parsed.success) {
        const scopes = parsed.data.scope.split(",").map((scope) => scope.trim()).filter(Boolean);
        if (scopes.includes("read:user") && scopes.every((scope) => scope === "read:user" || scope === "offline_access")) {
          const client = createGitHubClient(parsed.data.access_token, (...args) => fetch(...args), "personal");
          const viewer = await lookupViewer(client, signal);
          if (viewer.ok) {
            const oldId = validCookie(request, sessionCookie);
            if (oldId) remove(store.sessions, oldId);
            const id = randomBytes(32).toString("base64url");
            const seconds = Math.min(sessionTtl, parsed.data.expires_in);
            keep(store.sessions, id, { client, profile: viewer.value }, seconds);
            response = personalHome(config.origin, flow.year);
            response.cookies.set(sessionCookie, id, cookie(seconds, config.origin));
          }
        }
      }
    } catch { /* The redirect carries a generic failure without exposing OAuth details. */ }
  }
  response.cookies.set(flowCookie, "", cookie(0, config.origin, "/api/github"));
  return response;
}

export function endPersonalSession(request: NextRequest, origin: string) {
  const response = privateHeaders(NextResponse.json({ ended: true }));
  const id = validCookie(request, sessionCookie);
  if (id) remove(store.sessions, id);
  response.cookies.set(sessionCookie, "", cookie(0, origin));
  return response;
}
