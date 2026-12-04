"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { WrappedData } from "@/types/wrapped";
import { replayEndpoint } from "@/lib/replay-url";
import { Mark } from "./replay-art";
import { requestJson } from "@/lib/request-json";
import { ReplayCard } from "./wrapped-summary";

export function SharedReplay({ username, year }: { username: string; year: number }) {
  const [data, setData] = useState<WrappedData>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void requestJson<WrappedData>(replayEndpoint(username, year), {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]),
    }).then((result) => {
      if (controller.signal.aborted) return;
      if (result.visibility !== "public") throw new Error("This recap is unavailable.");
      setData(result);
    }).catch(() => { if (!controller.signal.aborted) setError("The public recap couldn’t be loaded. Try refreshing."); });
    return () => controller.abort();
  }, [username, year]);

  return <main className="shared-page">
    <header className="site-header frame"><Link href="/" className="wordmark"><Mark/>GitReplay</Link></header>
    <section className="shared-layout frame" aria-labelledby="shared-title">
      <div>
        <p className="eyebrow">Shared GitReplay · {year}</p>
        <h1 id="shared-title">@{username}’s year in code.</h1>
        {data ? <ReplayCard data={data}/> : <p role={error ? "alert" : "status"}>{error || "Loading public GitHub stats…"}</p>}
      </div>
      <aside className="share-invite">
        <h2>What did your year look like?</h2>
        <p>Enter your GitHub username to see your own activity and project reports.</p>
        <Link className="connect-link" href="/">Create my GitReplay</Link>
        {data && <Link className="shared-story-link" href={`/?${new URLSearchParams({ user: username, year: String(year) })}`}>Explore @{username}’s public story</Link>}
      </aside>
    </section>
  </main>;
}
