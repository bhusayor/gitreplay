"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Metric } from "@/types/wrapped";
import type { ReportReader } from "@/lib/replay-reports";

function valueText(metric: Metric<number>) {
  if (metric.value === null) return "Unavailable";
  return (metric.status === "partial" ? "≥ " : "") + metric.value.toLocaleString("en");
}

type ChangeReportState = ReturnType<ReportReader["snapshot"]>;

export function useChangeReport(reader: ReportReader) {
  const state = useSyncExternalStore(reader.subscribe, reader.snapshot, reader.snapshot);
  useEffect(() => { void reader.load(); }, [reader]);
  return state;
}

export function CodeChanges({ reader }: { reader: ReportReader }) {
  const state = useChangeReport(reader);
  return <div className="change-report">
    {state.error && <p role="status">{state.error} <button type="button" onClick={() => void reader.retry()}>Try again</button></p>}
    <ChangeFigures state={state}/>
  </div>;
}

export function ChangeFigures({ state: { report, reading, error }, project }: { state: ChangeReportState; project?: boolean }) {
  return <>
    {!report && (!error || project) && <p role={reading ? "status" : undefined}>
      {reading ? "Reading commit history…" : "Code change totals unavailable."}
    </p>}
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
      </>}
  </>;
}
