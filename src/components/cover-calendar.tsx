"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { gsap } from "gsap";
const year = 2026;
const start = Date.UTC(year, 0, 1);
const offset = new Date(start).getUTCDay();
const dayCount = (Date.UTC(year + 1, 0, 1) - start) / 86_400_000;
const weeks = Math.ceil((offset + dayCount) / 7);
const glyphs = [
  ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
];
const lettering = glyphs[0].map((_, row) => [glyphs[0], glyphs[1], glyphs[0], glyphs[2]]
  .map(glyph => glyph[row]).join("0"));
const leftMargin = Math.floor((weeks - lettering[0].length * 2) / 2);
const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const days = Array.from({ length: dayCount }, (_, index) => {
  const date = new Date(start + index * 86_400_000);
  const week = Math.floor((offset + index) / 7);
  const column = Math.floor((week - leftMargin) / 2);
  return { index, week, label: dateLabel.format(date), month: date.getUTCDate() === 1 ? monthLabel.format(date) : null,
    ink: lettering[date.getUTCDay()][column] === "1" };
});

export function CoverCalendar() {
  const [selected, select] = useState<number | null>(null);
  const grid = useRef<HTMLDivElement>(null);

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
    <div className="cover-year-grid" ref={grid} role="group" aria-label="Explore the 2026 calendar">
      <div className="cover-months" aria-hidden="true">{days.map(({ month, week }) => month &&
        <span key={month} style={{ gridColumn: week + 1 }}>{month}</span>)}</div>
      <div className="cover-days">
        {Array.from({ length: offset }, (_, index) => <span key={index}/>)}
        {days.map(({ index, label, ink }) => <button key={label} type="button" data-day={index} data-ink={ink}
          tabIndex={(selected ?? 0) === index ? 0 : -1} aria-label={`${label}, ${year}`} aria-pressed={selected === index}
          onFocus={() => select(index)} onPointerEnter={event => { if (event.pointerType === "mouse") select(index); }}
          onClick={() => select(index)} onKeyDown={event => move(event, index)}/>)}
      </div>
    </div>
    <figcaption><strong>{year}</strong><span className="cover-readout">{selected !== null && days[selected].label}</span></figcaption>
  </figure>;
}
