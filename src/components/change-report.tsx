"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeBatch, ChangeReport, Metric, WrappedData } from "@/types/wrapped";
import { changeTotals } from "@/lib/analytics/change-totals";
import { requestJson } from "./replay-lookup";

function valueText(metric: Metric<number>) {
  if (metric.value === null) return "Unavailable";
  return (metric.status === "partial" ? "≥ " : "") + metric.value.toLocaleString("en");
}

export function CodeChanges({ data, project }: { data: WrappedData; project?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(Boolean(project));
  const [report, setReport] = useState<ChangeReport>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const scan = useRef<ReturnType<typeof changeTotals> | null>(null);
  const [reading, setReading] = useState(false);
  const { username, accountId } = data.profile;
  const { year, visibility } = data;
  const { through } = data.sourceWindow;

  useEffect(() => {
    if (visible || !root.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setVisible(true);
    }, { rootMargin: "150px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const totals = scan.current ??= changeTotals();
    async function load() {
      do {
        const batch = await requestJson<ChangeBatch>("/api/github/changes", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, accountId, year, through, visibility, project, pending: totals.pending }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(26_000)]),
        });
        if (controller.signal.aborted) return;
        setReport(totals.add(batch));
        setReading(batch.pending.length > 0);
      } while (totals.pending?.length);
    }
    void load().catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      setReading(false);
      setError(reason instanceof Error ? reason.message : "Couldn’t load code changes.");
    });
    return () => controller.abort();
  }, [visible, username, accountId, year, through, visibility, project, attempt]);

  return <div className="change-report" ref={root}>
    {project && <h2>Code changes</h2>}
    {error && <p role="status">{error} <button type="button" onClick={() => { setError(""); setAttempt(n => n + 1); }}>Try again</button></p>}
    {!report && !error && <p role="status">Reading commit history…</p>}
    {report && <>
        <dl className="diff-figures">
          {([["Lines added", report.linesAdded], ["Lines removed", report.linesRemoved],
            ["PRs opened", report.opened], ["PRs merged", report.merged]] as const).map(([label, metric], i) => <div key={label}>
              <dt>{label}</dt><dd data-unavailable={metric.value === null}>
                {i < 2 && metric.status === "complete" && <span aria-hidden="true">{i === 0 ? "+" : "−"}</span>}{valueText(metric)}
              </dd>
            </div>)}
        </dl>
        <p className="change-coverage">{report.linesAdded.value === null ? (reading ? "Checking commit history." : "Commit history unavailable.") :
          `${report.commitsRead.toLocaleString("en")} non-merge commits on default branches${project ? "" : ` across ${report.repositoriesRead} repositories`}.`}
          {!reading && report.linesAdded.status === "partial" && " History is incomplete. Line counts are minimums."}
          {reading && " Reading more commits…"}
          {" PRs you authored, counted by creation and merge date."}</p>
        <details className="diff-method"><summary>Which lines count?</summary><p>GitHub’s additions and deletions include changes to code, documentation, and generated files. Repeated changes to a line count each time. Each commit counts once.</p></details>
        {project && <section className="feature-log">
          <h3>Feature highlights</h3>
          {report.features.length ? <ul>{report.features.map(feature => <li key={feature.url}>
            <a href={feature.url} target="_blank" rel="noreferrer"><span>{feature.title}</span><small>{feature.source} ↗</small></a>
          </li>)}</ul> : <p>No feature-marked changes found in the available records.</p>}
          <details><summary>How features are picked</summary><p>Up to 12 highlights from your default-branch commits and your 50 most recently updated PRs merged during this period. A feat: or feature: title, or a feature or enhancement PR label, identifies a feature.</p></details>
        </section>}
      </>}
  </div>;
}
