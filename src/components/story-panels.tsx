"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { activityRhythm, type compareYears, type contributionPace } from "@/lib/analytics/replay-story";
import type { Day, WrappedData } from "@/types/wrapped";
import { gsap } from "gsap";
import { ReplayMenu } from "./replay-menu";

export const format = (value: number) => value.toLocaleString("en-US");
export const formatPercent = (value: number) => `${value !== 0 && Math.abs(value) < 1 ? value.toFixed(1) : format(Math.round(value))}%`;
export const dateLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = (month: string, full = false) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: full ? "long" : "short", timeZone: "UTC" });

type PanelItem = { label: string; value: number; display?: string };

export function MonthlyPanel({ months, peak }: { months: NonNullable<WrappedData["monthlyContributions"]["value"]>; peak?: string }) {
  const [selected, select] = useState(peak ?? months[0].month);
  const current = months.find(m => m.month === selected) ?? months[0];
  const annual = months.reduce((sum, m) => sum + m.count, 0);
  return <div className="monthly-panel">
    <h3>Contributions per month</h3>
    <div className="month-stamps">{months.map(({month, count}) => <button key={month} data-motion-item
      aria-label={`${monthLabel(month, true)}, ${format(count)} contributions`} aria-pressed={month === current.month} onClick={() => select(month)}>
      <span>{monthLabel(month)}</span><strong>{format(count)}</strong>
    </button>)}</div>
    <p className="panel-result" aria-live="polite">{monthLabel(current.month, true)} · {format(current.count)} contributions{annual > 0 && ` · ${formatPercent(current.count * 100 / annual)} of the year’s total`}</p>
  </div>;
}

export function ActivityPanel({ days, data }: { days: Day[]; data: WrappedData }) {
  const months = Array.from(new Set(days.map(({ date }) => date.slice(0, 7))));
  const [month, setMonth] = useState(data.mostActiveMonth.value?.month ?? months[0]);
  const [picked, setPicked] = useState<string>();
  const monthDays = days.filter(({ date }) => date.startsWith(month));
  const monthTotal = monthDays.reduce((sum, item) => sum + item.count, 0);
  const day = monthDays.find(({ date }) => date === picked) ?? monthDays.reduce<Day | undefined>(
    (best, item) => !best || item.count > best.count ? item : best, undefined,
  );
  const max = Math.max(1, ...days.map((item) => item.count));
  const dates = new Map(monthDays.map((item) => [Number(item.date.slice(-2)), item]));
  const first = new Date(`${month}-01T00:00:00Z`);
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return <div className="interactive-panel calendar-panel">
    <div className="panel-heading"><div><h3>{monthLabel(month, true)}</h3>
      <p className="panel-note">{format(monthTotal)} observed {monthTotal === 1 ? "contribution" : "contributions"} this month</p></div>
      <ReplayMenu label="Change month">
        {months.map((item) => <button key={item} type="button" aria-pressed={month === item}
          onClick={() => { setMonth(item); setPicked(undefined); }}>{monthLabel(item, true)}</button>)}
      </ReplayMenu>
    </div>
    <div className="calendar-grid">
      {["S", "M", "T", "W", "T", "F", "S"].map((item, i) => <span aria-hidden="true" className="calendar-weekday" key={i}>{item}</span>)}
      {Array.from({ length: first.getUTCDay() }, (_, i) => <span key={`blank-${i}`} aria-hidden="true"/>)}
      {Array.from({ length: daysInMonth }, (_, i) => {
        const item = dates.get(i + 1);
        if (!item) return <span key={i} className="calendar-unobserved" title="Not observed">{i + 1}</span>;
        return <button key={i} type="button" data-motion-item aria-pressed={day?.date === item.date}
          aria-label={`${dateLabel(item.date)}, ${item.count} contributions`} onClick={() => setPicked(item.date)}
          style={{ "--energy": Math.round(Math.sqrt(item.count / max) * 90) } as CSSProperties}>{i + 1}</button>;
      })}
    </div>
    {day && <p className="panel-result" aria-live="polite"><span>{dateLabel(day.date)}</span><strong>{format(day.count)} {day.count === 1 ? "contribution" : "contributions"}</strong></p>}
  </div>;
}

export function RhythmPanel({ rhythm, weekend }: {
  rhythm: ReturnType<typeof activityRhythm>; weekend: number | null;
}) {
  const labels = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const max = Math.max(1, ...rhythm.weekdays);
  const [active, setActive] = useState(rhythm.weekdays.indexOf(max) < 0 ? 0 : rhythm.weekdays.indexOf(max));
  return <div className="interactive-panel rhythm-panel">
    
    <div className="weekday-wave">
      {rhythm.weekdays.map((value, index) => <button key={labels[index]} type="button" aria-pressed={active === index}
        aria-label={`${labels[index]}, ${value} contributions`} onClick={() => setActive(index)}>
        <i data-motion-item style={{ "--fill": `${value / max * 100}%` } as CSSProperties}/>
        <span>{labels[index].slice(0, 3)}</span>
      </button>)}
    </div>
    <p className="panel-result" aria-live="polite"><span>{labels[active]}</span><strong>{format(rhythm.weekdays[active])} contributions</strong></p>
    {weekend !== null && <p className="panel-note">{formatPercent(weekend)} of visible contributions fell on Saturday or Sunday.</p>}
  </div>;
}

function WeeklyHistory({ days }: { days: Day[] }) {
  const weeks = useMemo(() => {
    let sum = 0;
    const totals = [];
    for (const [i, day] of days.entries()) {
      sum += day.count - (i >= 7 ? days[i - 7].count : 0);
      if (i >= 6) totals.push({ end: day.date, count: sum });
    }
    return totals;
  }, [days]);
  const peak = Math.max(0, ...weeks.map(w => w.count));
  const [index, setIndex] = useState(Math.max(0, weeks.findIndex(w => w.count === peak)));
  const line = useRef<SVGPathElement>(null);
  const current = weeks[index];
  const x = (i: number) => i * 320 / Math.max(weeks.length - 1, 1);
  const y = (count: number) => 68 - 62 * count / Math.max(1, peak);
  const path = weeks.map((w, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(w.count).toFixed(2)}`).join(" ");

  useEffect(() => {
    if (!line.current) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(line.current, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .9, ease: "power2.out" });
    });
    return () => media.revert();
  }, []);

  if (!current) return null;
  return <figure className="week-history">
    <figcaption><span>Week ending {dateLabel(current.end)}</span><strong>{format(current.count)} contributions</strong></figcaption>
    <svg viewBox="0 0 320 72" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${path} L${x(weeks.length - 1)} 72 L0 72 Z`} fill="currentColor" opacity=".1"/>
      <path d={path} ref={line} fill="none" stroke="currentColor" strokeWidth="1.7" pathLength="1" strokeDasharray="1" vectorEffect="non-scaling-stroke"/>
      <path d={`M${x(index)} 0v72`} stroke="currentColor" strokeDasharray="2 3"/>
      <circle cx={x(index)} cy={y(current.count)} r="3" fill="currentColor"/>
    </svg>
    <input type="range" aria-label="Explore seven-day contribution totals" aria-valuetext={`Week ending ${dateLabel(current.end)}, ${current.count} contributions`}
      min={0} max={weeks.length - 1} value={index} onChange={e => setIndex(Number(e.target.value))}/>
  </figure>;
}

export function PacePanel({ pace, days }: { days: Day[]; pace: NonNullable<ReturnType<typeof contributionPace>> }) {
  const [busiest, setBusiest] = useState(false);
  return <div className="interactive-panel pace-panel">
    <div className="mode-switch" aria-label="Activity pace">
      <button type="button" aria-pressed={!busiest} onClick={() => setBusiest(false)}>Typical pace</button>
      <button type="button" aria-pressed={busiest} onClick={() => setBusiest(true)}>Busiest periods</button>
    </div>
    <div aria-live="polite" key={String(busiest)}>
      <p data-motion-item className="pace-stat">{busiest ? formatPercent(pace.busiestShare * 100) : format(pace.typical)}</p>
      <h3>{busiest ? "of contributions on your busiest days" : "contributions on a typical active day"}</h3>
      <p className="panel-note">{busiest ? `Your top 10% of active days, rounded up to ${pace.busiestDays}.`
        : `The median across ${format(pace.activeDays)} active days out of ${format(pace.observedDays)} observed.`}</p>
      {busiest && <WeeklyHistory days={days}/>}
      {busiest && pace.bestWeek && <p className="panel-result"><span>Busiest seven days · {dateLabel(pace.bestWeek.start)}–{dateLabel(pace.bestWeek.end)}</span><strong>{format(pace.bestWeek.count)} contributions</strong></p>}
      {!busiest && pace.quietDays > 0 && <p className="panel-result"><span>Longest gap without activity</span><strong>{format(pace.quietDays)} days</strong></p>}
    </div>
  </div>;
}

type WorkItem = PanelItem & { definition: string; status: "complete" | "partial" };

export function WorkPanel({ items }: { items: WorkItem[] }) {
  const [selected, select] = useState(0);
  const item = items[selected];
  const max = Math.max(1, ...items.map(({ value }) => value));
  const collaboration = items.filter(({ label, status }) => label !== "Commits" && status === "complete");
  const tracked = collaboration.reduce((sum, { value }) => sum + value, 0);
  const reviews = collaboration.find(({ label }) => label === "Reviews")?.value;
  return <div className="interactive-panel work-panel">
    <div className="work-tabs" aria-label="Contribution types">
      {items.map(({ label, value }, index) => <button key={label} type="button" data-motion-item
        aria-pressed={index === selected} onClick={() => select(index)} style={{ "--measure": `${value / max * 100}%` } as CSSProperties}><span>{label}</span><strong>{format(value)}</strong></button>)}
    </div>
    <dl key={item.label} className="work-result" aria-live="polite">
      <div><dt>{item.label}{item.status === "partial" ? " · partial" : ""}</dt><dd>{format(item.value)}</dd></div>
      <div><dt className="sr-only">Definition</dt><dd>{item.definition}</dd></div>
    </dl>
    {collaboration.length === 3 && tracked > 0 && reviews !== undefined && <p className="panel-note">
      Reviews made up {formatPercent(reviews / tracked * 100)} of the {format(tracked)} tracked pull requests, issues, and reviews.
    </p>}
  </div>;
}

type Languages = NonNullable<WrappedData["estimatedRepositoryLanguages"]["value"]>;

export function LanguagesPanel({ sample }: { sample: Languages }) {
  const [selected, select] = useState(0);
  const rows = sample.distribution.slice(0, 6);
  const current = rows[selected];
  const colors = ["#154734", "#e58754", "#a5ce70", "#758cdb", "#e6c953", "#b28ec7"];
  let end = 0;
  const slices = [];
  for (const [i, row] of rows.entries()) {
    const start = end;
    end += row.percentage;
    slices.push(`${colors[i]} ${start}% ${end}%`);
  }
  return <div className="interactive-panel languages-panel">
    <div className="language-record" data-motion-item style={{background: `conic-gradient(${slices.join(",")}, #d8d0c0 ${end}% 100%)`}}>
      <h3 aria-live="polite">{current.language} · {formatPercent(current.percentage)}</h3>
    </div>
    <div className="language-keys">
      {rows.map((row, i) => <button key={row.language} type="button" aria-pressed={i === selected} onClick={() => select(i)}>
        <span><i style={{background: colors[i]}}/>{row.language}</span> <strong>{formatPercent(row.percentage)}</strong>
      </button>)}
    </div>
    <details className="language-method"><summary>How this estimate works</summary><p className="panel-note">Sampled {sample.repositoriesCovered} {sample.repositoriesCovered === 1 ? "repository" : "repositories"}
      {" covering "}{format(sample.commitsCovered)}{sample.totalCommitContributions !== null ? ` of ${format(sample.totalCommitContributions)}` : ""} commit contributions. Shares use repository language bytes weighted by commits.</p></details>
  </div>;
}

export function ComparisonPanel({ comparison, year }: { comparison: NonNullable<ReturnType<typeof compareYears>>; year: number }) {
  const [metric, choose] = useState(0);
  const [month, pick] = useState<number | null>(null);
  const metrics = [
    {name: "Contributions", older: comparison.prior, newer: comparison.total},
    {name: "Active days", older: comparison.priorActiveDays, newer: comparison.currentActiveDays},
    {name: "Per active day", older: comparison.priorPerActiveDay, newer: comparison.currentPerActiveDay},
  ];
  const current = metrics[metric];
  const peak = Math.max(1, ...comparison.months.map(m => Math.max(m.current, m.prior)));
  const selected = month === null ? null : comparison.months[month];
  const display = (n: number | null) => n === null ? "—" : metric === 2 ? n.toFixed(1) : format(n);
  return <div className="comparison-panel">
    <div className="round-tabs">{metrics.map(({name}, i) => <button key={name} aria-pressed={i === metric} onClick={() => choose(i)}>{name}</button>)}</div>
    <div className="score-pair" key={metric} aria-live="polite">
      <div><span>{year - 1}</span><strong>{display(current.older)}</strong></div>
      <div><span>{year}</span><strong>{display(current.newer)}</strong></div>
    </div>
    {metric === 2 && <p>Contributions divided by days with activity. A dash means there were no active days.</p>}
    <h3>Monthly contributions</h3>
    <div className="paired-months">{comparison.months.map((m,i) => <button key={m.month}
      aria-label={`${monthLabel(`${year}-${m.month}`,true)}, ${year - 1}: ${m.prior}, ${year}: ${m.current}`}
      aria-pressed={month === i} onClick={() => pick(i)}>
      <span><i style={{height: `${100*m.prior/peak}%`}}/><b style={{height: `${100*m.current/peak}%`}}/></span>
      <small>{monthLabel(`${year}-${m.month}`).slice(0,1)}</small>
    </button>)}</div>
    <p className="yoy-key"><i/>{year - 1} <b/>{year}</p>
    <p className="yoy-note" aria-live="polite">{selected
      ? `${monthLabel(`${year}-${selected.month}`,true)}: ${format(selected.prior)} in ${year - 1}, ${format(selected.current)} in ${year}.`
      : `Through ${dateLabel(comparison.priorCutoff)}, ${year - 1} and ${dateLabel(comparison.currentCutoff)}, ${year} UTC.`}</p>
  </div>;
}
