import type { Day, Month } from "@/types/wrapped";

const DAY_MS = 86_400_000;
export const MIN_YEAR = 2008;

export function annualWindow(year: number, now: Date) {
  const start = Date.UTC(year, 0, 1);
  const end = Math.min(now.getTime(), Date.UTC(year + 1, 0, 1) - 1);
  return { from: new Date(start).toISOString(), through: new Date(end).toISOString() };
}

export function calendarDates(from: string, through: string) {
  const dates: string[] = [];
  const end = Date.parse(through.slice(0, 10));
  for (let ms = Date.parse(from.slice(0, 10)); ms <= end; ms += DAY_MS) {
    dates.push(new Date(ms).toISOString().slice(0, 10));
  }
  return dates;
}

export function summarizeCalendar(days: Day[]) {
  const months = new Map<string, number>();
  let mostActiveDay: Day | null = null;
  let activeCodingDays = 0;
  let longestStreak = 0;
  let streak = 0;
  let lastActiveTime = -Infinity;
  let weekendContributions = 0;
  let total = 0;

  for (const day of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    const month = day.date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + day.count);
    total += day.count;
    if (day.count === 0) continue;
    activeCodingDays++;
    if (day.count > (mostActiveDay?.count ?? 0)) mostActiveDay = day;
    const date = new Date(day.date);
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) weekendContributions += day.count;
    const time = date.getTime();
    streak = time - lastActiveTime === DAY_MS ? streak + 1 : 1;
    longestStreak = Math.max(streak, longestStreak);
    lastActiveTime = time;
  }

  const monthlyContributions = Array.from(months, ([month, count]) => ({ month, count }));
  const mostActiveMonth = monthlyContributions.reduce<Month | null>(
    (best, month) => month.count > (best?.count ?? 0) ? month : best, null,
  );
  return {
    monthlyContributions,
    mostActiveMonth,
    mostActiveDay,
    longestStreak,
    activeCodingDays,
    weekendContributionPercentage: total === 0 ? null : (weekendContributions / total) * 100,
  };
}
