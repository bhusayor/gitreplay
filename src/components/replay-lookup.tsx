"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Avatar, Mark } from "./replay-art";
import { CoverCalendar } from "./cover-calendar";
import { ReplayMenu } from "./replay-menu";
import { lookupSchema } from "@/lib/validation/inputs";
import { MIN_YEAR } from "@/lib/analytics/calendar";
import type { PublicProfile } from "@/types/wrapped";

type Lookup = { candidates: PublicProfile[]; partial: boolean };
type LookupState = { query: string; result: Lookup } | { query: string; error: string };

export async function requestJson<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) {
    if (response.status === 429) {
      const seconds = Number(response.headers.get("Retry-After"));
      throw new Error(seconds > 0 ? `Request limit reached. Try again in ${Math.ceil(seconds / 60)} min.` : "Request limit reached. Try again shortly.");
    }
    throw new Error(typeof body.error?.message === "string" ? body.error.message : "The request failed. Try again.");
  }
  return body;
}

export function ReplayLookup({ currentYear, initialYear, initialUsername, loading, loadError, connectEnabled, onReveal }: {
  currentYear: number;
  initialYear: number;
  initialUsername: string;
  loading: boolean;
  loadError: string;
  connectEnabled: boolean;
  onReveal: (profile: PublicProfile, year: number) => void;
}) {
  const [input, setInput] = useState(initialUsername);
  const [year, setYear] = useState(initialYear);
  const [answer, setAnswer] = useState<LookupState>();
  const [selection, setSelection] = useState<{ query: string; id: number }>();
  const [retry, setRetry] = useState(0);
  const pendingSubmit = useRef<string | null>(null);
  const query = input.trim().toLowerCase();
  const isValid = lookupSchema.safeParse(query.includes("@") ? { email: query } : { username: query }).success;
  const response = answer?.query === query ? answer : undefined;
  const result = response && "result" in response ? response.result : undefined;
  const error = response && "error" in response ? response.error : "";
  const checking = isValid && !response && !loading;
  const candidates = result?.candidates ?? [];
  const profile = candidates.length === 1 ? candidates[0]
    : candidates.find(({ accountId }) => selection?.query === query && selection.id === accountId);
  const lookupMessage = error || (checking ? "Looking up account…"
    : profile ? `Found @${profile.username}`
      : candidates.length > 1 ? "Choose an account below." : "");

  useEffect(() => {
    if (!checking) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const body = query.includes("@") ? { email: query } : { username: query };
        const result = await requestJson<Lookup>("/api/github/lookup", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]),
        });
        if (!controller.signal.aborted) setAnswer({ query, result });
      } catch (failure) {
        if (!controller.signal.aborted) setAnswer({
          query, error: failure instanceof Error && failure.name === "Error" ? failure.message : "Lookup took too long. Try again.",
        });
      }
    }, 700);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, checking, retry]);

  useEffect(() => {
    if (!response || pendingSubmit.current !== query) return;
    pendingSubmit.current = null;
    if (profile && !loading) onReveal(profile, year);
  }, [response, query, profile, year, loading, onReveal]);

  function reveal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profile && !loading) onReveal(profile, year);
    else if (checking) pendingSubmit.current = query;
  }

  return <main className="landing">
    <header className="site-header frame">
      <Link href="/" className="wordmark" aria-label="GitReplay home"><Mark/>GitReplay</Link>
      {connectEnabled
        ? <a className="header-connect" href={`/api/github/connect?year=${year}`}>Connect GitHub</a>
        : null}
    </header>
    <section className="landing-hero frame" aria-labelledby="landing-title">
      <div className="hero-copy">
        <h1 id="landing-title">Your GitHub <em>year.</em></h1>

        <form className="replay-form" onSubmit={reveal}>
          <div className="form-top">
            <label htmlFor="account">GitHub username or public email</label>
            <ReplayMenu label={`Year ${year}`} className="year-menu" disabled={loading}>
              <div className="menu-label">Replay year</div>
              <div className="menu-options" aria-label="Replay year">
                {Array.from({ length: currentYear - MIN_YEAR + 1 }, (_, i) => currentYear - i)
                  .map((item) => <button type="button" key={item} aria-pressed={year === item} onClick={() => setYear(item)}>
                    {item}{year === item && <span aria-hidden="true">✓</span>}
                  </button>)}
              </div>
            </ReplayMenu>
          </div>
          <div className="lookup-wrap">
            <div className="lookup-field" data-resolved={Boolean(profile)} data-error={Boolean(error)}>
              {profile ? <Avatar url={profile.avatarUrl} username={profile.username}/> : <Mark className="input-mark"/>}
              <input id="account" name="account" placeholder="Username or public email" autoComplete="off" spellCheck={false}
                autoCapitalize="none" maxLength={254} value={input} disabled={loading}
                aria-invalid={Boolean(error)} aria-describedby="lookup-status"
                onChange={(event) => {
                  const value = event.target.value;
                  pendingSubmit.current = null;
                  setInput(value);
                  if (value.trim().toLowerCase() !== query) { setAnswer(undefined); setSelection(undefined); }
                }}/>
              {checking && <span className="spinner" aria-hidden="true"/>}
              {profile && <span className="lookup-check" aria-hidden="true">✓</span>}
              {error && <button className="retry-button" type="button" onClick={() => { setAnswer(undefined); setRetry(retry + 1); }}>Retry</button>}
            </div>
            {candidates.length > 1 && !profile && <ul className="candidate-list" aria-label="Matching GitHub accounts">
              {candidates.map((candidate) => <li key={candidate.accountId}>
                <button type="button" onClick={() => setSelection({ query, id: candidate.accountId })}>
                  <Avatar url={candidate.avatarUrl} username={candidate.username}/>
                  <span>{candidate.displayName || candidate.username}<small>@{candidate.username}</small></span>
                </button>
              </li>)}
            </ul>}
          </div>
          <div className="field-status" id="lookup-status" role="status" data-error={Boolean(error)}>
            {lookupMessage || (input && !isValid ? "Enter a GitHub username or a public email address." : "")}
          </div>
          <button className="reveal-button" type="submit" disabled={(!checking && !profile) || loading}>
            {loading && <span className="spinner" aria-hidden="true"/>}
            {loading ? "Loading wrap…" : "View wrap"}
          </button>
          {loadError && <p role="alert" className="load-error">{loadError}</p>}
        </form>
      </div>
      <CoverCalendar/>
    </section>

  </main>;
}
