import type { FeatureChange } from "@/types/wrapped";

const limit = 12;

// Features can surface after several pages of ordinary updates.
export function projectHighlights() {
  const features = new Map<string, FeatureChange>();
  const updates = new Map<string, FeatureChange>();
  return {
    add(change: FeatureChange) {
      const key = change.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      if (!key) return;
      const group = change.kind === "update" ? updates : features;
      const existing = group.get(key);
      if (existing ? !existing.description && change.description : group.size < limit) {
        group.set(key, change);
      }
    },
    values() {
      return [...(features.size ? features : updates).values()];
    },
  };
}
