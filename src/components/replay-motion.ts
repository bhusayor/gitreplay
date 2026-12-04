"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export type ChapterMotion = "opening" | "overview" | "calendar" | "streak" | "rhythm" | "pace" | "work" | "repos" | "languages" | "change" | "changes" | "personality" | "friends" | "recap";

export function useChapterMotion(ref: RefObject<HTMLElement | null>, motion: ChapterMotion) {
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const scroller = section.closest<HTMLElement>(".replay-deck") ?? undefined;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(section);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const copy = section.querySelectorAll(".chapter-copy > *");
      const visual = section.querySelector(".chapter-visual");
      const items = section.querySelectorAll("[data-motion-item]");
      const enter = gsap.timeline({
        defaults: { duration: .72, ease: "power3.out" },
        scrollTrigger: { trigger: section, scroller, start: "top 87%", end: "bottom 13%", toggleActions: "restart none restart none" },
      });
      const curtain = section.querySelector(".scene-curtain");
      if (curtain && scroller) {
        gsap.fromTo(curtain, { scaleX: 1 }, { scaleX: 0, ease: "none",
          scrollTrigger: {trigger: section, scroller, start: "top bottom", end: "top 7%", scrub: true} });
      }
      const caption = section.querySelector(".chapter-copy");
      if (caption && scroller) {
        gsap.to(caption, {
          xPercent: section.matches(":nth-child(even)") ? -5 : 5, yPercent: -8, rotation: -1.5, opacity: .58,
          ease: "none", transformOrigin: "bottom left",
          scrollTrigger: {trigger: section, scroller, start: "bottom 90%", end: "bottom top", scrub: true},
        });
      }
      enter.from(copy, { y: 28, opacity: 0, stagger: .07 }, 0);
      if (!visual) return;

      switch (motion) {
        case "opening":
          enter.from(visual, { y: 36, rotation: -5, scale: .96, opacity: 0, duration: .85 }, .08);
          break;
        case "overview":
          enter.from(visual, { clipPath: "inset(0 100% 0 0)", duration: .78 }, .14)
            .from(items, { scaleY: 0, transformOrigin: "bottom", stagger: .035 }, .34);
          break;
        case "calendar":
          enter.from(visual, { clipPath: "inset(0 0 96% 0)" }, .1)
            .from(items, { scale: .27, opacity: 0, stagger: { grid: [5, 7], from: "start", amount: .52 }, duration: .38 }, .23);
          break;
        case "streak":
          enter.from(visual, { rotation: -4, x: 26, opacity: 0, transformOrigin: "left bottom" }, .12)
            .from(items, { scaleY: 0, transformOrigin: "bottom", stagger: { amount: .45 } }, .28);
          break;
        case "rhythm":
          enter.from(visual, { opacity: 0, y: 45 }, .1)
            .from(items, { scaleY: 0, transformOrigin: "bottom center", stagger: .1, ease: "back.out(1.35)" }, .3);
          break;
        case "pace":
          enter.from(visual, { scale: .92, filter: "blur(9px)", opacity: 0, duration: .9 }, .12)
            .from(items, { y: 24, opacity: 0, ease: "back.out(1.4)" }, .38);
          break;
        case "work":
          enter.from(visual, { opacity: 0 }, .1)
            .from(items, { x: 44, opacity: 0, stagger: { amount: .3, from: "edges" }, ease: "power4.out" }, .18);
          break;
        case "repos":
          enter.from(visual, { x: -35, rotate: -2, opacity: 0 }, .12)
            .from(items, { x: -48, opacity: 0, stagger: .13, ease: "circ.out" }, .18);
          break;
        case "languages":
          enter.from(visual, { opacity: 0, y: 10 }, .1)
            .from(items, { rotate: -85, scale: .82, duration: .95, ease: "power3.out" }, .18);
          break;
        case "change":
          enter.from(visual, { opacity: 0 }, .13)
            .from(items, { x: (i) => i % 2 === 0 ? -64 : 64, opacity: 0, stagger: .16, ease: "expo.out" }, .2);
          break;
        case "changes":
          enter.from(visual, { clipPath: "inset(0 0 100% 0)", ease: "power3.out" }, .12);
          break;
        case "personality":
          enter.from(items, { rotation: 0, scale: .78, opacity: 0, stagger: .055, ease: "back.out(1.3)" }, .1);
          break;
        case "friends":
          enter.from(visual, { clipPath: "inset(50% 0)", scale: .98, ease: "power4.out" }, .1);
          break;
        case "recap":
          enter.from(visual, { rotateX: 17, y: 62, opacity: 0, transformPerspective: 1100, duration: 1.05 }, .14);
          break;
      }
    });
    return () => media.revert();
  }, [motion, ref]);
}
