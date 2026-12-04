"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { activityRhythm, completedCalendarDays, compareYears, contributionPace } from "@/lib/analytics/replay-story";
import { MIN_YEAR } from "@/lib/analytics/calendar";
import type { Metric, ProjectReplay, WrappedData } from "@/types/wrapped";
import { Avatar, Mark } from "./replay-art";
import { requestJson } from "./replay-lookup";
import { StreakReport } from "./streak-report";
import { WrappedSummary } from "./wrapped-summary";
import { ReplayPass } from "./replay-cover-pass";
import { FriendMatch } from "./friend-match";
import { useChapterMotion, type ChapterMotion } from "./replay-motion";
import { replayEndpoint } from "@/lib/replay-url";
import { ActivityPanel, ComparisonPanel, LanguagesPanel, MonthlyPanel, PacePanel, RhythmPanel, WorkPanel, dateLabel, format, formatPercent } from "./story-panels";
import { developerPersonality } from "@/lib/analytics/personality";
import { CodeChanges } from "./change-report";
import { ProjectPage, RepositoriesPanel } from "./repository-replay";

type Chapter = {
  id: ChapterMotion;
  label: string;
  palette: string;
  title: string;
  description: string;
  detail?: string;
  visual?: ReactNode;
};

function workMetric(label: string, value: Metric<number>, definition: string) {
  return value.status === "unavailable" ? [] : [{ label, value: value.value, status: value.status, definition }];
}

function storyChapters(data: WrappedData, previous: WrappedData | null | undefined): Chapter[] {
  const days = data.dailyContributions.value ?? [];
  const months = data.monthlyContributions.value ?? [];
  const total = data.totalVisibleContributions.value;
  const peak = data.mostActiveDay.value;
  const activeDays = data.activeCodingDays.value;
  const rhythm = data.dailyContributions.status === "complete" ? activityRhythm(days) : null;
  const streak = rhythm?.streak;
  const streakTotal = streak ? days.reduce((sum, day) => sum + (day.date >= streak.start && day.date <= streak.end ? day.count : 0), 0) : 0;
  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const weekdayPeak = rhythm ? Math.max(...rhythm.weekdays) : 0;
  const leadingWeekdays = weekdays.filter((_, i) => rhythm?.weekdays[i] === weekdayPeak);
  const ranked = data.mostContributedToRepositories.value ?? [];
  const projects = data.repositoryBreakdown?.value ?? [];
  const createdCount = data.repositoryContributions.value;
  const languages = data.estimatedRepositoryLanguages.value;
  const comparison = compareYears(data, previous ?? undefined);
  const personal = data.visibility === "personal";
  const personality = developerPersonality(data);
  const pace = contributionPace(data);
  const work = [
    ...workMetric("Commits", data.commitContributions, "Commit contributions GitHub attributed to this profile during the selected year."),
    ...workMetric("Pull requests", data.pullRequestContributions, "Pull requests opened during the selected year."),
    ...workMetric("Issues", data.issueContributions, "Issues opened during the selected year."),
    ...workMetric("Reviews", data.pullRequestReviewContributions, "Pull request reviews submitted during the selected year."),
  ];
  return [{
    id: "opening", label: "Your year", palette: "obsidian",
    title: activeDays === null ? `Your ${data.year} replay.` : `${format(activeDays)} active ${activeDays === 1 ? "day" : "days"}.`,
    description: total === null ? `@${data.profile.username}’s GitHub activity in ${data.year}.` : `${format(total)} contributions in ${data.year}.`,
    detail: `${personal ? "Authorized activity" : "Public calendar"} through ${dateLabel(data.dataCutoffDate)} UTC.`,
    visual: <ReplayPass data={data}/>,
  }, {
    id: "overview", label: "Monthly activity", palette: "paper",
    title: data.mostActiveMonth.value ? new Date(data.mostActiveMonth.value.month + "-01T00:00:00Z").toLocaleDateString("en", {month:"long", timeZone:"UTC"}) : "Month by month.",
    description: data.mostActiveMonth.value ? `Your busiest month, with ${format(data.mostActiveMonth.value.count)} contributions.` : months.length ? "No contributions recorded this year." : "Monthly counts are unavailable.",
    visual: months.length > 0 && <MonthlyPanel months={months} peak={data.mostActiveMonth.value?.month}/>,
  }, {
    id: "calendar", label: "Daily calendar", palette: "acid",
    title: peak ? dateLabel(peak.date) : "Day by day.",
    description: peak ? `Your busiest recorded day, with ${format(peak.count)} contributions.`
      : days.length ? "Pick a date to see the contributions GitHub recorded." : "GitHub didn’t return daily activity for this period.",
    visual: days.length > 0 && <ActivityPanel days={days} data={data}/>,
  }, {
    id: "streak", label: "Longest streak", palette: "ember",
    title: streak ? `${format(streak.length)} ${streak.length === 1 ? "day" : "days"}` : "Contribution streak.",
    description: streak && total ? `This run accounted for ${formatPercent(streakTotal / total * 100)} of your contributions in ${data.year}.`
      : rhythm ? "There were no active days in this period." : "A complete calendar is needed to calculate streaks.",
    visual: streak && rhythm?.latestStreak && <StreakReport best={streak} latest={rhythm.latestStreak} days={days}/>,
  }, {
    id: "rhythm", label: "Weekday rhythm", palette: "paper",
    title: weekdayPeak && leadingWeekdays.length === 1 ? leadingWeekdays[0] : "The working week.",
    description: weekdayPeak ? `${leadingWeekdays.length === 1 ? "Your busiest weekday accounted for" : "Your busiest weekdays each accounted for"} ${format(weekdayPeak)} contributions.`
      : rhythm ? "No contributions were recorded on any weekday." : "Weekday totals need a complete calendar.",
    visual: rhythm && <RhythmPanel rhythm={rhythm} weekend={data.weekendContributionPercentage.value}/>,
  }, {
    id: "pace", label: "Pace & peaks", palette: "orchid",
    title: pace?.bestWeek ? `${format(pace.bestWeek.count)} in a week` : "Daily pace.",
    description: pace?.bestWeek ? `Your busiest seven days ran from ${dateLabel(pace.bestWeek.start)} to ${dateLabel(pace.bestWeek.end)} UTC.`
      : pace ? "Explore the pace of your recorded activity."
      : activeDays === 0 ? "Pace needs at least one active day." : "Pace needs a complete daily record for this period.",
    visual: pace && <PacePanel pace={pace} days={completedCalendarDays(data)}/>,
  }, {
    id: "work", label: "Contribution types", palette: "iris",
    title: "What you contributed.",
    description: work.length ? "Select a contribution type to see what GitHub counted." : "GitHub didn’t return a breakdown by type.",
    visual: work.length > 0 && <WorkPanel items={work}/>,
  }, {
    id: "changes", label: "Code changes", palette: "paper",
    title: "Your diff.", description: `Lines changed and pull requests authored by @${data.profile.username} in ${data.year}.`,
    visual: <CodeChanges key={data.sourceWindow.through + data.visibility + data.profile.accountId} data={data}/>,
  }, {
    id: "repos", label: "Repositories", palette: "ultramarine",
    title: "Your projects.",
    description: projects.length ? "Open a repository to see your contributions to that project."
      : "GitHub returned no repositories to explore for this period.",
    detail: ranked[0] ? `${ranked[0].name} led the available commit totals with ${format(ranked[0].commits)}.`
      : createdCount ? `${format(createdCount)} repositories created.` : undefined,
  }, {
    id: "languages", label: "Languages", palette: "parchment",
    title: languages?.distribution[0]?.language ?? "Language mix.",
    description: languages?.distribution.length ? "The largest share of the estimated language mix across your sampled repositories."
      : "There was no repository language sample for this period.",
    visual: languages?.distribution.length ? <LanguagesPanel sample={languages}/> : undefined,
  }, {
    id: "change", label: "Year over year", palette: "paper",
    title: comparison ? comparison.total === comparison.prior ? "Level with last year." : `${format(Math.abs(comparison.total - comparison.prior))} ${comparison.total > comparison.prior ? "more" : "fewer"}.` : "Year over year.",
    description: comparison ? `Contributions in ${data.year} compared with the same period in ${data.year - 1}.`
      : previous === undefined && data.year > MIN_YEAR ? "Loading last year’s activity…" : "A comparison needs a complete calendar for both periods.",
    detail: comparison?.prior === 0 && comparison.total > 0 ? `Your ${data.year - 1} calendar had no contributions by ${dateLabel(comparison.priorCutoff)}.`
      : comparison?.percent ? `${formatPercent(Math.abs(comparison.percent))} ${comparison.percent > 0 ? "above" : "below"} last year’s count.` : undefined,
    visual: comparison && <ComparisonPanel comparison={comparison} year={data.year}/>,
  }, {
    id: "personality", label: "Developer personality", palette: "orchid",
    title: personality.name, description: personality.evidence,
    visual: <div className="personality-print" data-personality={personality.name} aria-hidden="true"><div className="fingerprint">
      {Array.from({ length: 9 }, (_, i) => <i key={i} data-motion-item="" style={{ transform: `rotate(${i * 13}deg)` }}/>)}
    </div><span>@{data.profile.username} · {data.year}</span></div>,
  }, {
    id: "friends", label: "Friend vs friend", palette: "obsidian",
    title: "Pick a rival.",
    description: `Compare @${data.profile.username} with a friend across contributions, active days, and longest streak in ${data.year}.`,
    visual: <FriendMatch data={data}/>,
  }, {
    id: "recap", label: "Recap", palette: "obsidian",
    title: "Your GitReplay.",
    description: "Save your year in one card or share your public recap.",
    visual: <WrappedSummary data={data}/>,
  }];
}

function ChapterSection({ chapter, onClose, children }: { chapter: Chapter; onClose: () => void; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useChapterMotion(ref, chapter.id);
  const isOpening = chapter.id === "opening";
  const Title = isOpening ? "h1" : "h2";

  return <section ref={ref} id={`chapter-${chapter.id}`} aria-labelledby={`title-${chapter.id}`}
    className={`replay-chapter frame chapter--${chapter.palette} chapter--${chapter.id}`} data-chapter={chapter.id}>
    <div className="scene-curtain" aria-hidden="true"/>
    <div className="chapter-copy">
      <p className="chapter-kicker">{isOpening ? "GitHub Wrapped" : chapter.label}</p>
      <Title id={`title-${chapter.id}`} tabIndex={isOpening ? -1 : undefined}>{chapter.title}</Title>
      <p className="chapter-description">{chapter.description}</p>
      {chapter.detail && <p className="chapter-detail">{chapter.detail}</p>}
      {isOpening && <p className="chapter-scroll"><span aria-hidden="true"/>Scroll to explore</p>}
    </div>
    {(children || chapter.visual) && <div className="chapter-visual">
      {children ?? chapter.visual}
      {chapter.id === "recap" && <footer className="replay-end">
        <a href="#chapter-opening">Back to the beginning</a>
        <button type="button" onClick={onClose}>Leave this replay</button>
      </footer>}
    </div>}
  </section>;
}

export function ReplayStory({ data, soundOn, onToggleSound, onClose }: {
  data: WrappedData; soundOn: boolean; onToggleSound: () => void; onClose: () => void;
}) {
  const [active, setActive] = useState("opening");
  const [previous, setPrevious] = useState<WrappedData | null>();
  const [project, setProject] = useState<ProjectReplay | null>(null);
  const root = useRef<HTMLElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const openedProject = useRef<ProjectReplay | null>(null);
  const projectReturn = useRef<{ scrollTop: number; trigger: HTMLElement | null } | null>(null);
  const openProject = useCallback((nextProject: ProjectReplay, trigger: HTMLButtonElement) => {
    projectReturn.current = { scrollTop: deck.current?.scrollTop ?? 0, trigger };
    openedProject.current = nextProject;
    window.history.pushState(null, "", "#project-replay");
    setProject(nextProject);
  }, []);
  const chapters = useMemo(() => storyChapters(data, previous), [data, previous]);
  const hasProjects = !!data.repositoryBreakdown?.value?.length;
  const index = Math.max(0, chapters.findIndex(({ id }) => id === active));

  useEffect(() => {
    const restore = () => setProject(window.location.hash === "#project-replay" ? openedProject.current : null);
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(() => {
    if (project || !projectReturn.current) return;
    const { scrollTop, trigger } = projectReturn.current;
    deck.current?.scrollTo({ top: scrollTop, behavior: "instant" });
    trigger?.focus({ preventScroll: true });
  }, [project]);

  function goToChapter(id: ChapterMotion) {
    const viewport = deck.current;
    const section = viewport?.querySelector(`#chapter-${id}`);
    if (!viewport || !section) return;
    viewport.scrollTo({
      top: viewport.scrollTop + section.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  useEffect(() => {
    if (data.year <= MIN_YEAR) return;
    const controller = new AbortController();
    const path = replayEndpoint(data.profile.username, data.year - 1, data.visibility);
    void requestJson<WrappedData>(path, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]) })
      .then((result) => { if (!controller.signal.aborted) setPrevious(result); })
      .catch(() => { if (!controller.signal.aborted) setPrevious(null); });
    return () => controller.abort();
  }, [data.profile.username, data.visibility, data.year]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    root.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const viewport = deck.current;
    if (!viewport) return;
    const sections = Array.from(viewport.querySelectorAll<HTMLElement>("[data-chapter]"));
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (viewport.hidden) return;
      const readingLine = viewport.getBoundingClientRect().top + viewport.clientHeight * 0.42;
      let current = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top > readingLine) break;
        current = section;
      }
      if (current?.dataset.chapter) setActive(current.dataset.chapter);
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    schedule();
    viewport.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return <main className={`replay-scroll${project ? " is-project" : ""}`} ref={root} onKeyDown={(event) => {
    if (project) {
      if (event.key === "Escape") window.history.back();
      return;
    }
    if (event.key === "Escape") onClose();
    if ((event.key === "PageDown" || event.key === "PageUp") && event.target instanceof HTMLElement
      && !event.target.closest("input, textarea, select, [contenteditable], .menu-panel") && deck.current) {
      event.preventDefault();
      const nextIndex = Math.max(0, Math.min(chapters.length - 1, index + (event.key === "PageDown" ? 1 : -1)));
      goToChapter(chapters[nextIndex].id);
    }
  }}>
    <header className="replay-top" hidden={!!project}>
      <div className="frame replay-top-line">
        <button className="wordmark plain" type="button" onClick={onClose} aria-label="Back to GitReplay home"><Mark/>GitReplay</button>
        <span className="replay-account"><Avatar url={data.profile.avatarUrl} username={data.profile.username}/> @{data.profile.username}
          {data.visibility === "personal" && <span className="private-label">Private session</span>}</span>
        <div className="replay-tools">
          <button className="sound-button" type="button" onClick={onToggleSound} aria-pressed={soundOn}
            aria-label={soundOn ? "Sound on" : "Sound off"}>
            <span className="sound-bars" aria-hidden="true" data-playing={soundOn}><i/><i/><i/></span>
            <span className="sound-label">{soundOn ? "Sound on" : "Sound off"}</span>
          </button>

        </div>
      </div>
      <div className="replay-progress frame" aria-hidden="true">
        {chapters.map(({ id }, i) => <i key={id} data-reached={i <= index}/>)}
      </div>
    </header>
    <div className="replay-deck" tabIndex={0} ref={deck} aria-label="Scrollable replay" hidden={!!project}>
      {chapters.map((chapter) => <ChapterSection key={chapter.id} chapter={chapter} onClose={onClose}>
        {chapter.id === "repos" && hasProjects ? <RepositoriesPanel data={data} onProject={openProject}/> : undefined}
      </ChapterSection>)}
    </div>
    {project && <ProjectPage project={project} data={data} onClose={() => window.history.back()}/>}
  </main>;
}
