import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { detectLowEnd } from "./perf";

gsap.registerPlugin(ScrollTrigger);

/* Fixed GPU-composited Night -> Violet Dusk -> Dawn/Day Sky backdrop driven by GSAP ScrollTrigger.
   Only animates opacity and translate3d/scale so mobile browsers stay at silky 60fps. */

const SKY_STARS = [
  { l: "12%", t: "14%", s: 2, o: 0.6 },
  { l: "26%", t: "24%", s: 1.5, o: 0.45 },
  { l: "42%", t: "10%", s: 2, o: 0.7 },
  { l: "58%", t: "18%", s: 1.5, o: 0.5 },
  { l: "74%", t: "12%", s: 2.5, o: 0.75 },
  { l: "88%", t: "26%", s: 2, o: 0.55 },
  { l: "19%", t: "42%", s: 1.5, o: 0.35 },
  { l: "66%", t: "36%", s: 2, o: 0.45 },
];

export default function SkyStage() {
  const rootRef = useRef(null);
  const starsRef = useRef(null);
  const moonRef = useRef(null);
  const duskRef = useRef(null);
  const dayRef = useRef(null);
  const dawnGlowRef = useRef(null);
  const sunRef = useRef(null);
  const lite = detectLowEnd();

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !rootRef.current) return undefined;

    ScrollTrigger.config({ ignoreMobileResize: true });

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: document.documentElement,
          start: "top top",
          end: "bottom bottom",
          scrub: lite ? 0.4 : 0.85,
          invalidateOnRefresh: true,
        },
      });

      // Phase 1 (0 -> 0.45): Night fades into Deep Violet Dusk while moon sets
      tl.to(starsRef.current, { opacity: 0.12, ease: "none", duration: 0.5 }, 0)
        .to(moonRef.current, { x: -48, y: 84, opacity: 0, scale: 0.8, ease: "none", duration: 0.45 }, 0)
        .to(duskRef.current, { opacity: 0.95, ease: "none", duration: 0.42 }, 0.05)

        // Phase 2 (0.45 -> 1.0): Deep Violet Dusk blends into Dawn-to-Day Azure & 10% Orange Sun Horizon
        .to(duskRef.current, { opacity: 0.38, ease: "none", duration: 0.55 }, 0.45)
        .to(dayRef.current, { opacity: 0.96, ease: "none", duration: 0.6 }, 0.4)
        .to(dawnGlowRef.current, { opacity: 0.95, ease: "none", duration: 0.55 }, 0.42)
        .fromTo(
          sunRef.current,
          { y: 120, x: -32, scale: 0.72, opacity: 0 },
          { y: -36, x: 42, scale: 1.08, opacity: 0.9, ease: "none", duration: 0.62 },
          0.38,
        );
    }, rootRef);

    return () => ctx.revert();
  }, [lite]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
      style={{
        background: "linear-gradient(180deg, #070A18 0%, #0B1024 55%, #111633 100%)",
      }}
    >
      {/* Night Starfield Layer (skipped in lite mode for zero extra paint cost) */}
      <div ref={starsRef} className="absolute inset-0">
        {!lite &&
          SKY_STARS.map((s, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-[#C4D3FF]"
              style={{
                left: s.l,
                top: s.t,
                width: s.s,
                height: s.s,
                opacity: s.o,
                boxShadow: "0 0 8px rgba(196, 163, 255, 0.7)",
              }}
            />
          ))}
      </div>

      {/* Night Moon Orb */}
      <div
        ref={moonRef}
        className="absolute right-[10%] top-[12%] h-20 w-20 rounded-full opacity-80 sm:h-28 sm:w-28"
        style={{
          background: "radial-gradient(circle at 35% 35%, #E0E7FF 0%, #9BB4FF 40%, rgba(109, 61, 242, 0.08) 72%, transparent 78%)",
          boxShadow: "0 0 64px 12px rgba(155, 180, 255, 0.22)",
        }}
      />

      {/* Mid-Scroll 30% Deep Violet Dusk Sky Layer */}
      <div
        ref={duskRef}
        className="absolute inset-0 opacity-0"
        style={{
          background:
            "radial-gradient(ellipse 85% 60% at 50% 25%, rgba(109, 61, 242, 0.34), transparent 72%), linear-gradient(180deg, #0D1230 0%, #1B1548 52%, #291859 100%)",
        }}
      />

      {/* Late-Scroll Daylight Azure-Dusk Sky Layer (retains readable contrast under glass cards) */}
      <div
        ref={dayRef}
        className="absolute inset-0 opacity-0"
        style={{
          background:
            "linear-gradient(180deg, #102454 0%, #183673 50%, #24488A 82%, #2F3E6E 100%)",
        }}
      />

      {/* Rising Orange Sunrise / Horizon Glow (10% Brand Orange Accent) */}
      <div
        ref={dawnGlowRef}
        className="absolute inset-0 opacity-0"
        style={{
          background:
            "radial-gradient(ellipse 95% 48% at 50% 100%, rgba(255, 107, 43, 0.34), rgba(109, 61, 242, 0.22) 52%, transparent 82%)",
        }}
      />

      {/* Rising Sun Disc */}
      <div
        ref={sunRef}
        className="absolute right-[14%] top-[24%] h-28 w-28 rounded-full opacity-0 sm:h-40 sm:w-40"
        style={{
          background:
            "radial-gradient(circle at center, #FFF7ED 0%, #FF8E42 36%, rgba(255, 107, 43, 0.35) 64%, transparent 78%)",
          boxShadow: "0 0 90px 24px rgba(255, 107, 43, 0.28)",
        }}
      />
    </div>
  );
}
