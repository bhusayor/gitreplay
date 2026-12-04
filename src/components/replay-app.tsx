"use client";

import { useEffect, useRef, useState } from "react";
import { ReplayLookup, requestJson } from "./replay-lookup";
import { ReplayStory } from "./replay-story";
import { createReplaySound } from "@/lib/replay-sound";
import { replayEndpoint } from "@/lib/replay-url";
import type { PublicProfile, WrappedData } from "@/types/wrapped";

function fetchWrapped(username: string, year: number, controller: AbortController, visibility: "public" | "personal" = "public") {
  return requestJson<WrappedData>(replayEndpoint(username, year, visibility), {
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]),
  });
}

function readError(failure: unknown) {
  return failure instanceof Error && failure.name === "Error" ? failure.message : "The replay could not be loaded. Try again.";
}

export function ReplayApp({ currentYear, shared, personalYear, connectionError, connectEnabled }: {
  currentYear: number; shared?: { username: string; year: number }; personalYear?: number;
  connectionError: boolean; connectEnabled: boolean;
}) {
  const [data, setData] = useState<WrappedData>();
  const [loading, setLoading] = useState(Boolean(shared || personalYear));
  const [error, setError] = useState(connectionError ? "GitHub connection could not be verified. Try again." : "");
  const [soundOn, setSoundOn] = useState(false);
  const [closed, setClosed] = useState(false);
  const request = useRef<AbortController>(null);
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

  useEffect(() => {
    const year = personalYear ?? sharedYear;
    if (!year || (!personalYear && !sharedUsername)) return;
    const controller = new AbortController();
    const visibility = personalYear ? "personal" : "public";
    void fetchWrapped(sharedUsername ?? "", year, controller, visibility).then((result) => {
      if (controller.signal.aborted) return;
      if (result.visibility !== visibility) throw new Error("This replay could not be verified for the selected access.");
      setData(result);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(readError(failure));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [personalYear, sharedUsername, sharedYear]);

  useEffect(() => {
    audio.current?.setAudible(soundOn && Boolean(data));
  }, [data, soundOn]);

  useEffect(() => () => {
    request.current?.abort();
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
  }, []);

  async function reveal(profile: PublicProfile, year: number) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const sound = enableSound();
    setLoading(true);
    setError("");
    try {
      const result = await fetchWrapped(profile.username, year, controller);
      if (controller.signal.aborted) return;
      if (result.profile.accountId !== profile.accountId) throw new Error("This GitHub profile changed. Enter the username again to refresh the lookup.");
      setData(result);
      void sound.then((playing) => { if (!controller.signal.aborted) setSoundOn(playing); });
    } catch (failure) {
      if (!controller.signal.aborted) setError(readError(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function toggleSound() {
    if (soundOn) setSoundOn(false);
    else void enableSound().then(setSoundOn);
  }

  function close() {
    request.current?.abort();
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
    setSoundOn(false);
    setClosed(true);
    setData(undefined);
    if (data?.visibility === "personal") void fetch("/api/github/personal", { method: "POST", keepalive: true }).catch(() => {});
    if (sharedUsername || personalYear || window.location.hash) window.history.replaceState(null, "", "/");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (data) return <ReplayStory key={`${data.profile.accountId}:${data.year}`} data={data} soundOn={soundOn}
    onToggleSound={toggleSound} onClose={close}/>;
  return <ReplayLookup currentYear={currentYear} initialYear={personalYear ?? sharedYear ?? currentYear} connectEnabled={connectEnabled}
    initialUsername={closed ? "" : sharedUsername ?? ""} loading={loading} loadError={error}
    onReveal={(profile, year) => void reveal(profile, year)}/>;
}
