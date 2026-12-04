import type { Day } from "@/types/wrapped";

export const replayRing = "M24.5 8.4a10.5 10.5 0 1 0 2.4 9.7";
export const replayPlay = "M12.4 10.1 22 16l-9.6 5.9z";

export function Mark({ className }: { className?: string }) {
  return <svg className={className} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d={replayRing} stroke="currentColor" strokeWidth="3.3" strokeLinecap="round"/>
    <path d={replayPlay} fill="currentColor"/>
    <circle cx="26.35" cy="12.45" r="1.75" fill="currentColor"/>
  </svg>;
}

export function Avatar({ url, username, size = 32 }: { url: string | null; username: string; size?: number }) {
  return <span className="avatar" style={{ width: size, height: size }} aria-hidden="true">
    {username.slice(0, 2).toUpperCase()}
    {url && (
      // A fixed-size public GitHub avatar already has an optimized source.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" width={size} height={size} referrerPolicy="no-referrer"
        onError={(event) => { event.currentTarget.hidden = true; }} />
    )}
  </span>;
}

export function Heatmap({ days, cutoff }: { days: Day[]; cutoff: string }) {
  const byDate = new Map(days.map(({ date, count }) => [date, count]));
  const first = new Date(`${cutoff.slice(0, 4)}-01-01T00:00:00Z`);
  const start = first.getTime() - first.getUTCDay() * 86_400_000;
  const max = Math.max(1, ...days.map(({ count }) => count));
  const tiles = Array.from({ length: 378 }, (_, i) => {
    const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    return { date, count: byDate.get(date) };
  });
  return <div className="activity-map">
    <div className="heatmap" role="img" aria-label={`Activity calendar through ${cutoff}. ${days.filter((day) => day.count > 0).length} observed active days.`}>
      {tiles.map(({ date, count }) => <i key={date} title={count === undefined ? undefined : `${date}: ${count}`}
        data-level={count === undefined ? "missing" : count === 0 ? "0" : Math.ceil(Math.sqrt(count / max) * 4)}/>)}
    </div>
    <div className="heatmap-legend" aria-hidden="true">Less <i/><i/><i/><i/> More</div>
  </div>;
}
