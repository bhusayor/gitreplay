"use client";

import { useEffect, useRef, useState } from "react";
import { createTerrainRenderer, terrainGeometry } from "@/lib/contribution-terrain";
import type { Day } from "@/types/wrapped";
import { Heatmap } from "./replay-art";

export function ContributionTerrain({ days, cutoff, year }: { days: Day[]; cutoff: string; year: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const angle = useRef(-0.42);
  const pointer = useRef(0);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let renderer: ReturnType<typeof createTerrainRenderer> = null;
    let frame = 0;
    let visible = false;
    let smoothAngle = angle.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const geometry = terrainGeometry(days, year);
    function render(time: number) {
      if (!renderer || preference.matches || !visible || document.hidden) { frame = 0; return; }
      smoothAngle += (angle.current + pointer.current - smoothAngle) * 0.09;
      renderer.draw(smoothAngle + Math.sin(time / 3100) * 0.085);
      frame = window.requestAnimationFrame(render);
    }
    function refresh() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      if (!renderer || !visible || document.hidden) return;
      renderer.draw(angle.current);
      if (!preference.matches) frame = window.requestAnimationFrame(render);
    }
    function initialize() {
      renderer?.dispose();
      renderer = node ? createTerrainRenderer(node, geometry) : null;
      setReady(Boolean(renderer));
      refresh();
    }
    function lost(event: Event) {
      event.preventDefault();
      window.cancelAnimationFrame(frame);
      frame = 0;
      renderer = null;
      setReady(false);
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }, { threshold: 0.01 });
    const resize = new ResizeObserver(refresh);
    const start = window.requestAnimationFrame(initialize);
    viewport.observe(node);
    resize.observe(node);
    document.addEventListener("visibilitychange", refresh);
    preference.addEventListener("change", refresh);
    node.addEventListener("webglcontextlost", lost);
    node.addEventListener("webglcontextrestored", initialize);
    redraw.current = () => { if (preference.matches) refresh(); };
    return () => {
      window.cancelAnimationFrame(start);
      window.cancelAnimationFrame(frame);
      viewport.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      preference.removeEventListener("change", refresh);
      node.removeEventListener("webglcontextlost", lost);
      node.removeEventListener("webglcontextrestored", initialize);
      renderer?.dispose();
      redraw.current = () => {};
    };
  }, [days, year]);

  return <figure className="terrain" data-renderer={ready ? "webgl" : "calendar"}>
    <div className="terrain-canvas" onPointerMove={(event) => {
      if (event.pointerType === "touch") return;
      const box = event.currentTarget.getBoundingClientRect();
      pointer.current = ((event.clientX - box.left) / box.width - 0.5) * 0.55;
    }} onPointerLeave={() => { pointer.current = 0; }}>
      <canvas ref={canvas} aria-hidden="true"/>
      {!ready && <div className="terrain-fallback"><Heatmap days={days} cutoff={cutoff}/></div>}
    </div>
    <figcaption className="terrain-caption">
      <span>{ready ? "One column per observed day · square-root height scale" : "Daily activity calendar"}</span>
      {ready && <label>Rotate view <input type="range" min="-125" max="125" defaultValue="-42"
        onChange={(event) => { angle.current = +event.target.value / 100; redraw.current(); }}/></label>}
    </figcaption>
  </figure>;
}
