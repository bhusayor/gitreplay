import type { Metric, WrappedData } from "@/types/wrapped";

const verified = (value: Metric<number> | undefined) => value?.status === "complete" ? value.value : 0;
const format = (value: number) => value.toLocaleString("en");
const result = (name: string, evidence: string) => ({ version: 1 as const, name, evidence });

export function developerPersonality(data: WrappedData) {
  const streak = verified(data.longestStreak);
  const days = verified(data.activeCodingDays);
  const reviews = verified(data.pullRequestReviewContributions);
  const issues = verified(data.issueContributions);
  const prs = verified(data.pullRequestContributions);
  const projects = verified(data.commitRepositoryCount);
  const created = verified(data.repositoryContributions);
  const weekend = data.weekendContributionPercentage.status === "complete" ? data.weekendContributionPercentage.value ?? 0 : 0;
  const candidates = [
    { name: "The Marathoner", score: streak / 14, evidence: `Your longest run lasted ${format(streak)} consecutive days.` },
    { name: "The Reviewer", score: reviews / 12, evidence: `GitHub credited you with ${format(reviews)} pull request reviews.` },
    { name: "The Problem Solver", score: issues / 12, evidence: `You opened ${format(issues)} issues this year.` },
    { name: "The Architect", score: created / 6, evidence: `You created ${format(created)} repositories this year.` },
    { name: "The Explorer", score: projects / 10, evidence: `Your commits reached ${format(projects)} repositories.` },
    { name: "The Collaborator", score: prs / 20, evidence: `You opened ${format(prs)} pull requests this year.` },
    { name: "The Regular", score: days / 80, evidence: `Your calendar records contributions on ${format(days)} different days.` },
    { name: "The Weekend Warrior", score: days >= 10 ? weekend / 65 : 0,
      evidence: `${Math.round(weekend)}% of your contributions landed on Saturdays and Sundays.` },
  ];
  const best = candidates.reduce((a, b) => b.score > a.score ? b : a);
  if (best.score >= 1) return result(best.name, best.evidence);
  const total = data.totalVisibleContributions;
  if (data.profile.createdAt?.slice(0, 4) === String(data.year)) {
    return result("The Rookie", `You opened your GitHub account in ${data.year}.`);
  }
  if (total.status === "complete" && total.value === 0) {
    return result("The Observer", `Your GitHub calendar shows no visible contributions in ${data.year}.`);
  }
  if (total.status === "complete") {
    return result("The Tinkerer", `You recorded ${format(total.value)} contribution${total.value === 1 ? "" : "s"} in ${data.year}.`);
  }
  return result("The Wildcard", "The available records leave your working pattern open.");
}
