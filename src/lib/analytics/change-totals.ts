import type { ChangeBatch, ChangeReport, FeatureChange, HistoryTask } from "@/types/wrapped";
import { metric, unavailable } from "./annual";

// A commit can appear in several repositories and on either side of a resumed page.
export function changeTotals() {
  const oids = new Set<string>();
  const repos = new Set<string>();
  const features = new Map<string, FeatureChange>();
  let added = 0, removed = 0, incomplete = false;
  let first: Pick<ChangeReport, "opened" | "merged"> | undefined;
  let pending: HistoryTask[] | undefined;
  return {
    get pending() { return pending; },
    add(batch: ChangeBatch): ChangeReport {
      first ??= { opened: batch.opened, merged: batch.merged };
      pending = batch.pending;
      incomplete ||= batch.incomplete;
      for (const [oid, plus, minus] of batch.diffs) {
        if (oids.has(oid)) continue;
        oids.add(oid);
        added += plus;
        removed += minus;
      }
      for (const repo of batch.repositories) repos.add(repo.toLowerCase());
      for (const feature of batch.features) {
        const key = feature.title.replace(/\s*\(#\d+\)$/, "").trim().toLowerCase();
        if (features.size < 12 && !features.has(key)) features.set(key, feature);
      }
      const partial = incomplete || pending.length > 0;
      const lines = (n: number) => partial && !repos.size ? unavailable<number>() : metric(n, "derived", partial);
      return { ...first, linesAdded: lines(added), linesRemoved: lines(removed), repositoriesRead: repos.size,
        commitsRead: oids.size, features: [...features.values()] };
    },
  };
}
