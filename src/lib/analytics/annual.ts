import type { Day, Metric, RankedRepository } from "@/types/wrapped";
import type { AnnualCollection } from "@/lib/github/graphql";
import { calendarDates, summarizeCalendar } from "./calendar";

export function metric<T>(value: T, provenance: "measured" | "derived" | "estimated", partial = false): Metric<T> {
  return { value, provenance, status: partial ? "partial" : "complete" };
}

export function unavailable<T>(): Metric<T> {
  return { value: null, provenance: "unavailable", status: "unavailable" };
}

type Calendar = AnnualCollection["contributionCalendar"];
type Metrics = ReturnType<typeof summarizeCalendar>;

export function normalizeCalendar(calendar: Calendar, from: string, through: string, createdAt: string | null) {
  const days: Day[] = [];
  const dates = calendarDates(from, through);
  const expected = new Set(dates);
  const observed = new Map<string, number>();
  let duplicate = false;
  for (const { contributionDays } of calendar?.weeks ?? []) {
    for (const { date, contributionCount } of contributionDays) {
      if (!expected.has(date)) continue;
      if (observed.has(date)) duplicate = true;
      observed.set(date, contributionCount);
    }
  }

  const creationDate = createdAt?.slice(0, 10);
  let filledBeforeCreation = false;
  for (const date of dates) {
    const count = observed.get(date);
    if (count !== undefined) {
      days.push({ date, count });
    } else if (creationDate && date < creationDate) {
      days.push({ date, count: 0 });
      filledBeforeCreation = true;
    }
  }

  const total = days.reduce((sum, day) => sum + day.count, 0);
  const complete = !duplicate && days.length === dates.length && total === calendar?.totalContributions;
  const summary = complete ? summarizeCalendar(days) : undefined;
  const derived = <Key extends keyof Metrics>(key: Key): Metric<Metrics[Key]> =>
    summary ? metric(summary[key], "derived") : unavailable();

  return {
    totalVisibleContributions: complete ? metric(total, "measured") : unavailable<number>(),
    dailyContributions: days.length
      ? metric(days, filledBeforeCreation ? "derived" : "measured", !complete)
      : unavailable<Day[]>(),
    monthlyContributions: derived("monthlyContributions"),
    mostActiveMonth: derived("mostActiveMonth"),
    mostActiveDay: derived("mostActiveDay"),
    longestStreak: derived("longestStreak"),
    activeCodingDays: derived("activeCodingDays"),
    weekendContributionPercentage: derived("weekendContributionPercentage"),
  };
}

export function rankRepositories(collection: AnnualCollection, includePrivate = false): Metric<RankedRepository[]> {
  const groups = collection.commitContributionsByRepository;
  if (!groups) return unavailable();
  const groupedRepositories = new Map<string, RankedRepository>();
  for (const { repository, contributions } of groups) {
    if ((!includePrivate && repository.visibility !== "PUBLIC") || contributions.totalCount === 0) continue;
    groupedRepositories.set(repository.nameWithOwner.toLowerCase(), {
      name: repository.nameWithOwner, url: repository.url, commits: contributions.totalCount,
      ...(repository.visibility !== "PUBLIC" && { private: true }),
    });
  }
  const repos = [...groupedRepositories.values()].sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name, "en"));
  const partial = repos.length !== collection.totalRepositoriesWithContributedCommits
    || repos.reduce((sum, repo) => sum + repo.commits, 0) !== collection.totalCommitContributions;
  return repos.length === 0 && partial ? unavailable() : metric(repos, "derived", partial);
}

export function estimateLanguages(samples: { commits: number; bytes: Record<string, number> }[]) {
  const weights = new Map<string, number>();
  let repositoriesCovered = 0;
  let commitsCovered = 0;
  for (const { commits, bytes } of samples) {
    const entries = Object.entries(bytes).filter(([, bytes]) => bytes > 0);
    const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    if (!total) continue;
    repositoriesCovered++;
    commitsCovered += commits;
    for (const [language, bytes] of entries) {
      weights.set(language, (weights.get(language) ?? 0) + commits * bytes / total);
    }
  }
  const distribution = Array.from(weights, ([language, weight]) => ({
    language, percentage: weight * 100 / commitsCovered,
  })).sort((a, b) => b.percentage - a.percentage || a.language.localeCompare(b.language, "en"));
  return { distribution, repositoriesCovered, commitsCovered };
}
