"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./replay-art";

const drawings = [
  { name: "Heart", color: "green", rows: [
    "0000000000000", "0001110111000", "0011111111100", "0011111111100", "0001111111000",
    "0000111110000", "0000011100000", "0000001000000", "0000000000000",
  ] },
  { name: "Lightning bolt", color: "yellow", rows: [
    "0000001100000", "0000011100000", "0000111000000", "0001111000000", "0011111111000",
    "0000011110000", "0000011100000", "0000110000000", "0001000000000",
  ] },
  { name: "Pixel robot", color: "purple", rows: [
    "0000000000000", "0001000001000", "0000100010000", "0001111111000", "0011011101100",
    "0111111111110", "0101111111010", "0101000001010", "0000110110000",
  ] },
  { name: "Smiley", color: "pink", rows: [
    "0000111110000", "0001000001000", "0010000000100", "0100100010010", "0100100010010",
    "0101000001010", "0010111110100", "0001000001000", "0000111110000",
  ] },
];

const tasks = [
  ["calendar", "Contribution calendar"],
  ["changes", "Code changes"],
  ["projects", "Project highlights"],
  ["comparison", "Year-over-year comparison"],
] as const;

const statusLabels = {
  waiting: "Waiting",
  reading: "Loading",
  ready: "Ready",
  skipped: "Skipped",
  unavailable: "Unavailable",
};

export type PreparationStep = Exclude<(typeof tasks)[number][0], "calendar">;
export type PreparationStatus = Exclude<keyof typeof statusLabels, "waiting">;
export type PreparationProgress = Record<PreparationStep, PreparationStatus>;

export function WrapLoading({ year, username, progress, onCancel, onOpen }: {
  year: number;
  username?: string;
  progress?: PreparationProgress;
  onCancel: () => void;
  onOpen: () => void;
}) {
  const [drawingIndex, setDrawingIndex] = useState(0);
  const drawing = drawings[drawingIndex];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return <main className="wrap-loading">
    <header className="site-header frame">
      <span className="wordmark"><Mark/>GitReplay</span>
      <button className="wrap-loading-back" type="button" onClick={onCancel}><span aria-hidden="true">←</span> Back to search</button>
    </header>
    <section aria-labelledby="wrap-loading-title" className="wrap-loading-content frame">
      <div className="wrap-loading-copy">
        {username && <p className="wrap-loading-user">@{username}</p>}
        <h1 id="wrap-loading-title" tabIndex={-1} ref={heading}>Wrapping {year}<span aria-hidden="true">.</span></h1>
        <p className="wrap-loading-status" role="status">{progress ? "Calendar ready. Putting the rest together." : "Reading your GitHub calendar…"}</p>
        <ul className="wrap-loading-tasks" aria-label="Wrap progress">
          {tasks.map(([key, label]) => {
            const status = key === "calendar" ? (progress ? "ready" : "reading") : progress?.[key] ?? "waiting";
            return <li key={key} data-status={status}>
              <span className="wrap-task-icon" aria-hidden="true">{status === "ready" ? "✓" : "•"}</span>
              <span>{label}</span>
              <small>{statusLabels[status]}</small>
            </li>;
          })}
        </ul>
        {progress && <button type="button" className="wrap-load-open" onClick={onOpen}>Open wrap now <span aria-hidden="true">↗</span></button>}
      </div>
      <figure className="wrap-pixels" data-color={drawing.color}>
        <figcaption>Pixel break</figcaption>
        <div className="wrap-pixel-grid" key={drawingIndex} aria-hidden="true">
          {drawing.rows.flatMap((row, y) => [...row].map((cell, x) => (
            <span key={y * row.length + x} data-lit={cell === "1"} style={{ animationDelay: `${(x + y) * 18}ms` }}/>
          )))}
        </div>
        <div className="wrap-pixel-controls">
          <span aria-live="polite">{drawing.name}</span>
          <button type="button" onClick={() => setDrawingIndex(index => (index + 1) % drawings.length)}>
            Remix pixels <span aria-hidden="true">↻</span>
          </button>
        </div>
      </figure>
    </section>
  </main>;
}
