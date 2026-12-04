"use client";

import { useState } from "react";
import type { ContributionRun } from "@/lib/analytics/replay-story";
import type { Day } from "@/types/wrapped";
import { dateLabel, format } from "./story-panels";

function RunDetail({ run, days }: { run: ContributionRun; days: Day[] }) {
  const [index, setIndex] = useState(0);
  const daily = days.filter(day => day.date >= run.start && day.date <= run.end);
  const selected = daily[index];
  const maximum = Math.max(...daily.map(day => day.count));
  const total = daily.reduce((sum, day) => sum + day.count, 0);
  return <div className="run-detail">
    <div className="run-dates"><span>{dateLabel(run.start)}</span><span aria-hidden="true">→</span><span>{dateLabel(run.end)}</span></div>
    <div className="run-bars" aria-hidden="true">
      {daily.map((day, i) => <i key={day.date} data-motion-item data-picked={index === i}
        style={{ height: `${day.count / maximum * 100}%` }}/>)}
    </div>
    {daily.length > 1 && <input aria-label="Explore days in streak" aria-valuetext={`${dateLabel(selected.date)}, ${selected.count} contributions`}
      type="range" min={0} max={daily.length - 1} value={index} onChange={e => setIndex(Number(e.target.value))}/>}
    <p className="run-readout"><span>{dateLabel(selected.date)}</span><strong>{format(selected.count)} {selected.count === 1 ? "contribution" : "contributions"}</strong></p>
    <p className="run-total">{format(total)} contributions across {run.length} consecutive {run.length === 1 ? "day" : "days"}.</p>
  </div>;
}

export function StreakReport({ best, latest, days }: { best: ContributionRun; latest: ContributionRun; days: Day[] }) {
  const [recent, setRecent] = useState(false);
  const run = recent ? latest : best;
  return <div className="run-ticket">
    {best.start !== latest.start
      ? <div className="mode-switch" aria-label="Contribution streak">
        <button type="button" aria-pressed={!recent} onClick={() => setRecent(false)}>Longest streak</button>
        <button type="button" aria-pressed={recent} onClick={() => setRecent(true)}>Latest streak</button>
      </div> : <p className="panel-label">Daily contributions during the run</p>}
    <RunDetail key={run.start} run={run} days={days}/>
  </div>;
}
