"use client";

import { useState } from "react";
import { Heatmap, Mark, replayPlay, replayRing } from "./replay-art";
import type { WrappedData } from "@/types/wrapped";
import { developerPersonality } from "@/lib/analytics/personality";
import { publicSharePath } from "@/lib/replay-url";

const number = new Intl.NumberFormat("en");

function cardStats(data: WrappedData) {
  const language = data.estimatedRepositoryLanguages.value?.distribution[0]?.language;
  const month = data.mostActiveMonth.value?.month;
  const stats = [
    { label: data.visibility === "personal" ? "Authorized contributions" : "Visible contributions", metric: data.totalVisibleContributions },
    { label: "Commit contributions", metric: data.commitContributions },
    { label: "Active days", metric: data.activeCodingDays },
    { label: "Longest streak", metric: data.longestStreak, unit: "d" },
    { label: "Repositories created", metric: data.repositoryContributions },
  ].flatMap(({ label, metric, unit }) => metric.value === null ? [] : [{
    label: `${label}${metric.status === "partial" ? " (partial)" : ""}`,
    value: `${number.format(metric.value)}${unit ? ` ${unit}` : ""}`,
  }]);
  if (language) stats.push({ label: "Top language (est.)", value: language });
  else if (month) stats.push({ label: "Peak month", value: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" }) });
  return stats;
}

async function downloadCard(data: WrappedData) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 950;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Image export is unavailable."));
  ctx.fillStyle = "#0d2014";
  ctx.fillRect(0, 0, 1200, 950);
  ctx.fillStyle = "#77dc7b";
  ctx.fillRect(0, 0, 1200, 12);
  await document.fonts.load('750 33px "Bricolage Grotesque Variable"').catch(() => []);
  await document.fonts.load('400 88px "Instrument Serif"').catch(() => []);
  ctx.save();
  ctx.translate(56, 48);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 3.3;
  ctx.lineCap = "round";
  ctx.stroke(new Path2D(replayRing));
  ctx.fill(new Path2D(replayPlay));
  ctx.beginPath();
  ctx.arc(26.35, 12.45, 1.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '750 33px "Bricolage Grotesque Variable", system-ui';
  ctx.fillText("GitReplay", 98, 76);
  ctx.textAlign = "right";
  ctx.fillText(String(data.year), 1144, 83);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = '400 88px "Instrument Serif", Georgia, serif';
  ctx.fillText(`@${data.profile.username}`, 56, 179, 1088);
  ctx.font = "500 32px system-ui";
  ctx.fillStyle = "#b8f5ab";
  ctx.fillText(developerPersonality(data).name, 56, 230, 1088);
  ctx.fillStyle = "#507a59";
  ctx.fillRect(56, 258, 1088, 1);
  cardStats(data).forEach(({ label, value }, i) => {
    const x = 56 + i % 2 * 550;
    const y = 336 + Math.floor(i / 2) * 126;
    ctx.fillStyle = "#b8f5ab";
    ctx.font = '750 54px "Bricolage Grotesque Variable", system-ui';
    ctx.fillText(value, x, y, 500);
    ctx.fillStyle = "#edfcf2";
    ctx.font = "500 25px system-ui";
    ctx.fillText(label, x, y + 36);
  });
  const days = data.dailyContributions.value ?? [];
  const max = Math.max(1, ...days.map(({ count }) => count));
  const first = new Date(Date.UTC(data.year, 0, 1));
  const offset = first.getUTCDay();
  const shades = ["#233d2a", "#325d3a", "#43884c", "#65b967", "#91ef97"];
  for (const { date, count } of days) {
    const index = (Date.parse(date) - first.getTime()) / 86_400_000 + offset;
    ctx.fillStyle = shades[Math.ceil(Math.sqrt(count / max) * 4)];
    ctx.fillRect(56 + Math.floor(index / 7) * 20.5, 660 + (index % 7) * 20.5, 16, 16);
  }
  ctx.fillStyle = "#edfcf2";
  ctx.font = "500 25px system-ui";
  ctx.fillText(`Public GitHub data through ${data.dataCutoffDate} UTC`, 56, 890);
  return new Promise<void>((resolve, reject) => canvas.toBlob((blob) => {
    if (!blob) { reject(new Error("Image export failed.")); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gitreplay-${data.profile.username}-${data.year}.png`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    resolve();
  }, "image/png"));
}

export function WrappedSummary({ data }: { data: WrappedData }) {
  const [feedback, setFeedback] = useState("");
  const [manualLink, setManualLink] = useState("");

  async function share() {
    const url = new URL(publicSharePath(data.profile.username, data.year), window.location.href);
    try {
      if (navigator.share) {
        await navigator.share({ title: `@${data.profile.username} · GitReplay ${data.year}`,
          text: "See my GitHub year in review and create your own GitReplay.", url: url.href });
        setFeedback("Link shared.");
      } else {
        await navigator.clipboard.writeText(url.href);
        setFeedback("Link copied.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setManualLink(url.href);
      setFeedback("Copy the link below.");
    }
  }

  async function download() {
    try {
      await downloadCard(data);
      setFeedback("PNG ready to download.");
    } catch {
      setFeedback("The image could not be saved on this device.");
    }
  }

  return <div className="summary">
    <ReplayCard data={data}/>
    <div className="summary-actions">
      {data.visibility === "public" && <button type="button" onClick={() => void download()}>Download PNG</button>}
      <button type="button" onClick={() => void share()}>{data.visibility === "personal" ? "Share public recap" : "Share link"}</button>
    </div>
    {data.visibility === "personal" && <p className="summary-cutoff">The link uses your public profile. Your personal metrics stay in this session.</p>}
    {manualLink && <input className="share-url" aria-label="Share URL" value={manualLink} readOnly onFocus={(event) => event.currentTarget.select()}/>}
    {feedback && <p className="share-feedback" role="status">{feedback}</p>}
  </div>;
}

export function ReplayCard({ data }: { data: WrappedData }) {
  return <div className="summary-card">
    <div className="summary-top"><span><Mark/> GitReplay</span><span>{data.year}</span></div>
    <p className="summary-user">@{data.profile.username}</p>
    <p className="summary-personality">{developerPersonality(data).name}</p>
    <dl className="summary-stats">{cardStats(data).map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {data.dailyContributions.value && <Heatmap days={data.dailyContributions.value} cutoff={data.dataCutoffDate}/>}
    <p className="summary-cutoff">{data.visibility === "personal" ? "Authorized GitHub activity" : "Public GitHub activity"}
      {" through "}{data.dataCutoffDate} UTC{data.completeness.status === "partial" ? " · some details unavailable" : ""}</p>
  </div>;
}
