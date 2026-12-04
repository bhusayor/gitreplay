"use client";

import { useEffect, useRef, useState } from "react";
import { ReplayLookup } from "./replay-lookup";
import { requestJson } from "@/lib/request-json";
import { ReplayStory } from "./replay-story";
import { createReplaySound } from "@/lib/replay-sound";
import { replayEndpoint } from "@/lib/replay-url";
import { MIN_YEAR } from "@/lib/analytics/calendar";
import { replayReports } from "@/lib/replay-reports";
import { WrapLoading, type PreparationProgress, type PreparationStatus, type PreparationStep } from "./wrap-loading";
import type { PublicProfile, WrappedData } from "@/types/wrapped";

function fetchWrapped(username: string, year: number, controller: AbortController, visibility: "public" | "personal" = "public") {
  return requestJson<WrappedData>(replayEndpoint(username, year, visibility), {
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]),
  });
}

function readError(failure: unknown) {
  return failure instanceof Error && failure.name === "Error" ? failure.message : "The replay could not be loaded. Try again.";
}

type PreparedReplay = { data: WrappedData; getReport: ReturnType<typeof replayReports> };
type LoadingWrap = { year: number; username?: string; progress?: PreparationProgress };

function prepareReplay(data: WrappedData, controller: AbortController,
  onProgress: (step: PreparationStep, status: PreparationStatus) => void,
  onPrevious: (previous: WrappedData) => void,
) {
  const getReport = replayReports(data, controller.signal);
  const account = getReport();
  const accountReport = account.load().then(() => {
    onProgress("changes", account.snapshot().report ? "ready" : "unavailable");
  });
  const projects = data.repositoryBreakdown?.value?.slice(0, 2) ?? [];
  const projectReports = (async () => {
    let ready = false;
    for (const project of projects) {
      if (controller.signal.aborted) return;
      const reader = getReport(project.name);
      await reader.load();
      if (reader.snapshot().report) ready = true;
    }
    onProgress("projects", projects.length ? (ready ? "ready" : "unavailable") : "skipped");
  })();
  const comparison = data.year > MIN_YEAR ? fetchWrapped(data.profile.username, data.year - 1, controller, data.visibility)
    .then(result => {
      if (result.visibility !== data.visibility || result.profile.accountId !== data.profile.accountId) {
        onProgress("comparison", "unavailable");
        return;
      }
      if (controller.signal.aborted) return;
      onPrevious(result);
      onProgress("comparison", "ready");
    }).catch(() => onProgress("comparison", "unavailable")) : Promise.resolve();
  return { data, getReport, ready: Promise.all([accountReport, projectReports, comparison]) };
}

export function ReplayApp({ currentYear, shared, personalYear, connectionError, connectEnabled }: {
  currentYear: number; shared?: { username: string; year: number }; personalYear?: number;
  connectionError: boolean; connectEnabled: boolean;
}) {
  const [wrap, setWrap] = useState<PreparedReplay>();
  const [previous, setPrevious] = useState<WrappedData | null>(null);
  const [loading, setLoading] = useState<LoadingWrap | null>(() => {
    const year = personalYear ?? shared?.year;
    return year ? { year, username: shared?.username } : null;
  });
  const [error, setError] = useState(connectionError ? "GitHub connection could not be verified. Try again." : "");
  const [soundOn, setSoundOn] = useState(false);
  const [closed, setClosed] = useState(false);
  const request = useRef<AbortController>(null);
  const openWhileLoading = useRef<() => void>(null);
  const audio = useRef<ReturnType<typeof createReplaySound>>(null);
  const sharedUsername = shared?.username;
  const sharedYear = shared?.year;

  function enableSound() {
    try {
      const track = audio.current ??= createReplaySound();
      return track.resume().then(() => true, () => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  async function load(username: string, year: number, controller: AbortController, visibility: WrappedData["visibility"], accountId?: number) {
    try {
      const result = await fetchWrapped(username, year, controller, visibility);
      if (controller.signal.aborted) return;
      if (result.visibility !== visibility || (accountId !== undefined && result.profile.accountId !== accountId)) {
        throw new Error("This GitHub profile could not be verified. Try looking it up again.");
      }
      setPrevious(null);
      setLoading({ year, username: result.profile.username, progress: {
        changes: "reading",
        projects: result.repositoryBreakdown?.value?.length ? "reading" : "skipped",
        comparison: year > MIN_YEAR ? "reading" : "skipped",
      } });
      const { ready, ...prepared } = prepareReplay(result, controller, (step, status) => {
        if (controller.signal.aborted) return;
        setLoading(current => current?.progress && current.progress[step] !== status
          ? { ...current, progress: { ...current.progress, [step]: status } } : current);
      }, setPrevious);

      // Opening early leaves these same readers running.
      let timer: ReturnType<typeof setTimeout> | undefined;
      let unblock: () => void = () => {};
      const release = new Promise<void>(resolve => {
        unblock = resolve;
        timer = setTimeout(resolve, 15_000);
      });
      openWhileLoading.current = unblock;
      controller.signal.addEventListener("abort", unblock, { once: true });
      try {
        await Promise.race([ready, release]);
        if (!controller.signal.aborted) setWrap(prepared);
      } finally {
        controller.signal.removeEventListener("abort", unblock);
        clearTimeout(timer);
        if (openWhileLoading.current === unblock) openWhileLoading.current = null;
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(readError(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(null);
    }
  }

  useEffect(() => {
    const year = personalYear ?? sharedYear;
    if (!year || (!personalYear && !sharedUsername)) return;
    const controller = new AbortController();
    request.current = controller;
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(sharedUsername ?? "", year, controller, personalYear ? "personal" : "public");
    });
    return () => controller.abort();
  }, [personalYear, sharedUsername, sharedYear]);

  useEffect(() => {
    audio.current?.setAudible(soundOn && Boolean(wrap));
  }, [wrap, soundOn]);

  useEffect(() => () => {
    request.current?.abort();
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
  }, []);

  function reveal(profile: PublicProfile, year: number) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading({ year, username: profile.username });
    setError("");
    void load(profile.username, year, controller, "public", profile.accountId);
  }

  function cancelLoading() {
    request.current?.abort();
    setLoading(null);
    window.requestAnimationFrame(() => document.getElementById("account")?.focus());
    if (personalYear) void fetch("/api/github/personal", { method: "POST", keepalive: true }).catch(() => {});
    if (personalYear || sharedUsername) window.history.replaceState(null, "", "/");
  }

  function toggleSound() {
    if (soundOn) setSoundOn(false);
    else void enableSound().then(playing => { if (audio.current) setSoundOn(playing); });
  }

  function close() {
    request.current?.abort();
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
    setSoundOn(false);
    setClosed(true);
    setWrap(undefined);
    if (wrap?.data.visibility === "personal") void fetch("/api/github/personal", { method: "POST", keepalive: true }).catch(() => {});
    if (sharedUsername || personalYear || window.location.hash) window.history.replaceState(null, "", "/");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (wrap) return <ReplayStory key={`${wrap.data.profile.accountId}:${wrap.data.year}`} {...wrap} previous={previous} soundOn={soundOn}
    onToggleSound={toggleSound} onClose={close}/>;
  return <>
    <div hidden={Boolean(loading)}>
      <ReplayLookup currentYear={currentYear} initialYear={personalYear ?? sharedYear ?? currentYear} connectEnabled={connectEnabled}
        initialUsername={closed ? "" : sharedUsername ?? ""} loading={Boolean(loading)} loadError={error} onReveal={reveal}/>
    </div>
    {loading && <WrapLoading {...loading} onCancel={cancelLoading} onOpen={() => openWhileLoading.current?.()}/>}
  </>;
}
