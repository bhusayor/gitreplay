import { changeTotals } from "./analytics/change-totals";
import type { ChangeBatch, ChangeReport, WrappedData } from "@/types/wrapped";
import { requestJson } from "@/lib/request-json";

type ReportState = { report?: ChangeReport; error?: string; reading: boolean };

function reportReader(data: WrappedData, signal: AbortSignal, project?: string) {
  const totals = changeTotals();
  const listeners = new Set<() => void>();
  let state: ReportState = { reading: true };
  let task: Promise<void> | undefined;

  function update(next: ReportState) {
    state = next;
    listeners.forEach(listener => listener());
  }

  async function read() {
    do {
      const batch = await requestJson<ChangeBatch>("/api/github/changes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: data.profile.username, accountId: data.profile.accountId, year: data.year,
          through: data.sourceWindow.through, visibility: data.visibility, project, pending: totals.pending,
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(26_000)]),
      });
      if (signal.aborted) return;
      update({ report: totals.add(batch), reading: batch.pending.length > 0 });
    } while (totals.pending?.length);
  }

  function load() {
    if (task) return task;
    update({ report: state.report, reading: true });
    task = read().catch((error: unknown) => {
      if (!signal.aborted) update({ report: state.report, reading: false,
        error: error instanceof Error && error.name === "Error" ? error.message : "Couldn’t load code changes. Try again." });
    });
    return task;
  }

  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load,
    retry() {
      if (state.error) task = undefined;
      return load();
    },
  };
}

export type ReportReader = ReturnType<typeof reportReader>;

export function replayReports(data: WrappedData, signal: AbortSignal) {
  const readers = new Map<string | undefined, ReportReader>();
  return function getReport(project?: string) {
    const key = project?.toLowerCase();
    const existing = readers.get(key);
    if (existing) return existing;
    const reader = reportReader(data, signal, project);
    readers.set(key, reader);
    return reader;
  };
}
