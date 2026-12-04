"use client";

import { useState } from "react";
import type { WrappedData } from "@/types/wrapped";
import { Avatar } from "./replay-art";
import { dateLabel, format } from "./story-panels";

export function ReplayPass({ data }: { data: WrappedData }) {
  const [peak, setPeak] = useState(false);
  const first = data.dailyContributions.status === "complete" ? data.dailyContributions.value.find(d => d.count > 0) : null;
  const day = peak ? data.mostActiveDay.value : first;
  return <div className="year-pass">
    <div className="pass-owner"><Avatar url={data.profile.avatarUrl} username={data.profile.username} size={44}/>
      <strong>@{data.profile.username}</strong><span>{data.year}</span></div>
    {first && <div className="pass-tabs">
      <button aria-pressed={!peak} onClick={() => setPeak(false)}>First active day</button>
      <button aria-pressed={peak} onClick={() => setPeak(true)}>Peak day</button>
    </div>}
    <div className="pass-date" key={day?.date ?? "empty"} aria-live="polite">
      <strong data-motion-item>{day ? dateLabel(day.date) : data.year}</strong>
      <span>{day ? `${format(day.count)} ${day.count === 1 ? "contribution" : "contributions"}` : first === null ? "Daily totals unavailable" : "No recorded activity"}</span>
    </div>
    <a href="#chapter-friends">Compare with a friend <span aria-hidden="true">↗</span></a>
  </div>;
}
