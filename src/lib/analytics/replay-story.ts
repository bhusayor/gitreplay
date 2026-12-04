import type { Day, WrappedData } from "@/types/wrapped";

const dayMs = 86_400_000;

export type ContributionRun = { start: string; end: string; length: number };

export function activityRhythm(days: Day[]) {
  const weekdayCounts = Array<number>(7).fill(0);
  let start = "";
  let last = -Infinity;
  let length = 0;
  let streak: ContributionRun | null = null;
  let latestStreak: ContributionRun | null = null;
  for (const day of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    const date = new Date(day.date);
    weekdayCounts[date.getUTCDay()] += day.count;
    if (day.count <= 0) continue;
    const time = date.getTime();
    if (time - last !== dayMs) { start = day.date; length = 0; }
    length++;
    last = time;
    latestStreak = { start, end: day.date, length };
    if (!streak || length > streak.length) streak = latestStreak;
  }
  return {
    weekdays: [...weekdayCounts.slice(1), weekdayCounts[0]],
    streak, latestStreak,
  };
}

export function compareYears(current: WrappedData, previous?: WrappedData) {
  if (!previous || previous.year !== current.year - 1
    || previous.profile.accountId !== current.profile.accountId
    || previous.visibility !== current.visibility
    || current.dailyContributions.status !== "complete" || previous.dailyContributions.status !== "complete") return null;

  // Compare through the last complete UTC day, using the same calendar date in both years.
  const cutoff = new Date(`${current.dataCutoffDate}T00:00:00Z`);
  if (current.sourceWindow.through < `${current.year}-12-31T23:59:59.999Z`) {
    cutoff.setUTCDate(cutoff.getUTCDate() - 1);
  }
  if (cutoff.getUTCFullYear() !== current.year) return null;
  const maxPriorDay = new Date(Date.UTC(previous.year, cutoff.getUTCMonth() + 1, 0)).getUTCDate();
  const priorCutoff = new Date(Date.UTC(previous.year, cutoff.getUTCMonth(), Math.min(maxPriorDay, cutoff.getUTCDate())))
    .toISOString().slice(0, 10);
  const currentCutoff = cutoff.toISOString().slice(0, 10);
  const currentDays = current.dailyContributions.value.filter(({ date }) => date <= currentCutoff);
  const priorDays = previous.dailyContributions.value.filter(({ date }) => date <= priorCutoff);
  const total = currentDays.reduce((sum, day) => sum + day.count, 0);
  const prior = priorDays.reduce((sum, day) => sum + day.count, 0);
  const currentActiveDays = currentDays.filter(({ count }) => count > 0).length;
  const priorActiveDays = priorDays.filter(({ count }) => count > 0).length;
  const months = Array.from({ length: cutoff.getUTCMonth() + 1 }, (_, index) => {
    const month = String(index + 1).padStart(2, "0");
    const sum = (days: Day[]) => days.reduce((n, d) => n + (d.date.slice(5, 7) === month ? d.count : 0), 0);
    return { month, current: sum(currentDays), prior: sum(priorDays) };
  });
  return { months, total, prior, currentCutoff, priorCutoff, currentActiveDays, priorActiveDays,
    currentPerActiveDay: currentActiveDays ? total / currentActiveDays : null,
    priorPerActiveDay: priorActiveDays ? prior / priorActiveDays : null,
    percent: prior ? ((total - prior) / prior) * 100 : null };
}

export function completedCalendarDays(data: WrappedData) {
  if (data.dailyContributions.status !== "complete") return [];
  const created = data.profile.createdAt?.slice(0, 10) ?? data.sourceWindow.from.slice(0, 10);
  const yearComplete = data.sourceWindow.through >= `${data.year}-12-31T23:59:59.999Z`;
  return data.dailyContributions.value.filter(({ date }) =>
    date >= created && (yearComplete || date < data.dataCutoffDate));
}

export function contributionPace(data: WrappedData) {
  const days = completedCalendarDays(data);
  const active = days.map(({ count }) => count).filter(Boolean).sort((a, b) => a - b);
  const total = active.reduce((sum, count) => sum + count, 0);
  if (!total) return null;
  const midpoint = Math.floor(active.length / 2);
  const typical = active.length % 2 ? active[midpoint] : (active[midpoint - 1] + active[midpoint]) / 2;
  const busiestDays = Math.ceil(active.length * .1);
  const busiestShare = active.slice(-busiestDays).reduce((sum, count) => sum + count, 0) / total;
  let quietDays = 0;
  let quietRun = 0;
  let rolling = 0;
  let bestWeek: { start: string; end: string; count: number } | null = null;
  for (const [i, day] of days.entries()) {
    quietRun = day.count === 0 ? quietRun + 1 : 0;
    quietDays = Math.max(quietDays, quietRun);
    rolling += day.count - (i >= 7 ? days[i - 7].count : 0);
    if (i >= 6 && (!bestWeek || rolling > bestWeek.count)) {
      bestWeek = { start: days[i - 6].date, end: day.date, count: rolling };
    }
  }
  return { typical, activeDays: active.length, observedDays: days.length, busiestDays, busiestShare, quietDays, bestWeek };
}
