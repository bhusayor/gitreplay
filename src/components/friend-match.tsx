"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { activityRhythm } from "@/lib/analytics/replay-story";
import { replayEndpoint } from "@/lib/replay-url";
import { usernameSchema } from "@/lib/validation/inputs";
import type { WrappedData } from "@/types/wrapped";
import { requestJson } from "@/lib/request-json";
import { Avatar } from "./replay-art";
import { dateLabel, format } from "./story-panels";

function cutoff(data: WrappedData) {
  if (data.sourceWindow.through.endsWith("12-31T23:59:59.999Z")) return data.dataCutoffDate;
  return new Date(Date.parse(data.dataCutoffDate) - 86400000).toISOString().slice(0, 10);
}

function scoreboard(data: WrappedData, end: string) {
  if (data.visibility !== "public" || data.dailyContributions.status !== "complete") throw new Error("Both profiles need complete public calendars for this matchup.");
  const days = data.dailyContributions.value.filter(day => day.date <= end);
  return { profile: data.profile, scores: [
    days.reduce((sum, day) => sum + day.count, 0), days.filter(day => day.count > 0).length,
    activityRhythm(days).streak?.length ?? 0,
  ] };
}

const rounds = ["Contributions", "Active days", "Longest streak"];

export function FriendMatch({ data }: { data: WrappedData }) {
  const [login, setLogin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [match, setMatch] = useState<{ players: ReturnType<typeof scoreboard>[]; end: string }>();
  const [round, setRound] = useState(0);
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function compare(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const friend = usernameSchema.safeParse(login.trim().replace(/^@/, ""));
    if (!friend.success || friend.data === data.profile.username.toLowerCase()) {
      setError("Enter a different GitHub username."); return;
    }
    const controller = new AbortController();
    request.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(24000)]);
    const load = (name: string) => requestJson<WrappedData>(replayEndpoint(name, data.year), {signal});
    setBusy(true);
    try {
      const [left, right] = await Promise.all([data.visibility === "public" ? data : load(data.profile.username), load(friend.data)]);
      if (controller.signal.aborted) return;
      if (left.year !== data.year || right.year !== data.year || left.profile.accountId !== data.profile.accountId || right.profile.accountId === left.profile.accountId) throw new Error("Choose two different accounts from the same year.");
      const end = [cutoff(left), cutoff(right)].sort()[0];
      if (end < left.sourceWindow.from.slice(0, 10)) throw new Error("Try again after the first full UTC day of the year.");
      setMatch({ players: [scoreboard(left, end), scoreboard(right, end)], end }); setRound(0);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error && cause.name === "Error" ? cause.message : "The comparison timed out. Try again.");
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <div className="match-board">
    {!match && <div className="match-slots" aria-label="Matchup">
      <div><Avatar url={data.profile.avatarUrl} username={data.profile.username} size={60}/><strong>@{data.profile.username}</strong></div>
      <i>vs</i><div><span aria-hidden="true">?</span><strong>Your friend</strong></div>
    </div>}
    <form onSubmit={compare}>
      <label htmlFor="friend-login">Friend’s GitHub username</label>
      <div><input id="friend-login" value={login} maxLength={40} required disabled={busy} autoCapitalize="none" spellCheck={false}
        placeholder="@username" onChange={e => { setLogin(e.target.value); setMatch(undefined); setError(""); }}/>
        <button disabled={busy} type="submit">{busy ? "Looking up…" : "Compare"}</button></div>
    </form>
    {error && <p role="alert">{error}</p>}
    {match && <>
      <div className="round-tabs">{rounds.map((name, i) => <button key={name} aria-pressed={round === i} onClick={() => setRound(i)}>{name}</button>)}</div>
      <div className="score-pair" key={round} aria-live="polite">{match.players.map(({profile, scores}) => <div key={profile.accountId}>
        <Avatar url={profile.avatarUrl} username={profile.username} size={40}/><span>@{profile.username}</span><strong>{format(scores[round])}</strong>
      </div>)}</div>
      <p>{match.players[0].scores[round] === match.players[1].scores[round] ? "A tie" : `@${match.players[match.players[0].scores[round] > match.players[1].scores[round] ? 0 : 1].profile.username} leads by ${format(Math.abs(match.players[0].scores[round] - match.players[1].scores[round]))}`} · {rounds[round].toLowerCase()}</p>
      <small>Public calendars through {dateLabel(match.end)}, {data.year} UTC.</small>
    </>}
  </div>;
}
