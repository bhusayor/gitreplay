"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { gsap } from "gsap";
import sample from "./cover-calendar.json";

const start = Date.UTC(sample.year, 0, 1);
const offset = new Date(start).getUTCDay();
const days = sample.counts.map((count, index) => {
  const date = new Date(start + index * 86400000);
  return { index, count, date: date.toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" }),
    month: date.getUTCDate() === 1 ? date.toLocaleDateString("en", {month: "short", timeZone: "UTC"}) : null };
});
const positive = sample.counts.filter(Boolean).sort((a, b) => a - b);
const thresholds = [.25, .5, .75].map(q => positive[Math.floor(q * (positive.length - 1))]);

export function CoverCalendar() {
  const [selected, select] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const day = days[selected];

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const tiles = grid.current?.querySelectorAll("button");
      if (tiles) gsap.from(tiles, { scaleY: .18, opacity: .15, transformOrigin: "bottom", duration: .48,
        stagger: { amount: .68, from: "start" }, ease: "power3.out" });
    });
    return () => media.revert();
  }, []);

  function move(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const offsets: Record<string, number> = {ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1};
    if (!(event.key in offsets)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(days.length - 1, i + offsets[event.key]));
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus();
  }

  return <figure className="cover-calendar">
    <figcaption><a href={`https://github.com/${sample.login}?tab=overview&from=${sample.year}-01-01&to=${sample.year}-12-31`}>@{sample.login}</a><span>{sample.year}</span></figcaption>
    <div className="cover-year-grid" ref={grid} role="group" aria-label="Explore daily contributions">
      {[0, 26].map(week => {
        const from = Math.max(0, week * 7 - offset);
        const part = days.slice(from, week === 0 ? 26 * 7 - offset : undefined);
        return <div key={week} className="cover-semester">
          <div className="cover-months" aria-hidden="true">{part.map(({ month, index }) => month && <span key={index}
            style={{gridColumn: Math.floor((offset + index) / 7) - week + 1}}>{month}</span>)}</div>
          <div className="cover-days">
            {week === 0 && Array.from({length: offset}, (_, i) => <span key={i}/>)}
            {part.map(({date, count, index}) => <button key={date} data-day={index} type="button" tabIndex={selected === index ? 0 : -1}
              aria-label={`${date}, ${count} contributions`} aria-pressed={selected === index}
              data-level={count ? 1 + thresholds.filter(t => count > t).length : 0}
              onFocus={() => select(index)} onPointerEnter={event => { if (event.pointerType === "mouse") select(index); }}
              onClick={() => select(index)} onKeyDown={event => move(event, index)}/>)}
          </div>
        </div>;
      })}
    </div>
    <p className="cover-readout"><span>{day.date}</span><strong>{day.count} {day.count === 1 ? "contribution" : "contributions"}</strong></p>
  </figure>;
}
