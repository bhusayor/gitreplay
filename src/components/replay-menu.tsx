"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function ReplayMenu({ label, children, className = "", disabled }: {
  label: string; children: ReactNode; className?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const shown = open && !disabled;

  useEffect(() => {
    if (!shown) return;
    const selected = panel.current?.querySelector<HTMLElement>('[aria-current="location"], [aria-pressed="true"], button, a');
    const current = panel.current?.querySelector<HTMLElement>('[aria-current="location"], [aria-pressed="true"]') ?? selected;
    current?.focus();
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [shown]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return <div className={`replay-menu ${className}`} ref={root}
    onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}
    onKeyDown={(event) => {
      if (event.key === "Escape" && shown) { event.preventDefault(); event.stopPropagation(); close(); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || disabled) return;
      if (!shown && !event.key.startsWith("Arrow")) return;
      event.preventDefault();
      if (!shown) { setOpen(true); return; }
      const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]") ?? []);
      if (!items.length) return;
      const active = items.findIndex((item) => item === event.target);
      const index = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (active + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      items[index]?.focus();
    }}>
    <button type="button" className="menu-trigger" aria-expanded={shown} aria-controls={id}
      disabled={disabled} ref={trigger} onClick={() => setOpen(!shown)}>
      {label}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </button>
    <div id={id} ref={panel} className="menu-panel" hidden={!shown}
      onClick={(event) => { if (event.target instanceof Element && event.target.closest("button, a")) close(); }}>
      {children}
    </div>
  </div>;
}
