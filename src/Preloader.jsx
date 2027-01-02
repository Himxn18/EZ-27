import React, { useEffect, useRef, useState } from "react";
import { FestCrest, FloatingPetals } from "./Motifs";
import { detectLowEnd } from "./perf";

const MIN_MS = detectLowEnd() ? 550 : 950;
const MAX_MS = detectLowEnd() ? 1600 : 2400;
const OPEN_MS = detectLowEnd() ? 480 : 650;
const ONCE_PER_SESSION = false;
const KEY = "ez-preloaded";

const CSS = `
html.pl-lock, html.pl-lock body {
  overflow: hidden !important;
}

.pl-curtain-drape {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50.6vw;
  will-change: transform;
  contain: layout paint;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.pl-curtain-left {
  left: 0;
  background-color: #06070D;
  background-image:
    radial-gradient(ellipse 95% 75% at 25% 22%, rgba(155, 180, 255, 0.14), transparent 70%),
    repeating-linear-gradient(90deg, #040509 0px, #090B15 16px, #121528 32px, #090B15 48px, #040509 64px);
  box-shadow: inset -24px 0 48px rgba(0, 0, 0, 0.85);
  border-right: 1px solid rgba(196, 163, 255, 0.25);
}

.pl-curtain-right {
  right: 0;
  background-color: #06070D;
  background-image:
    radial-gradient(ellipse 95% 75% at 75% 22%, rgba(242, 166, 208, 0.12), transparent 70%),
    repeating-linear-gradient(90deg, #040509 0px, #090B15 16px, #121528 32px, #090B15 48px, #040509 64px);
  box-shadow: inset 24px 0 48px rgba(0, 0, 0, 0.85);
  border-left: 1px solid rgba(196, 163, 255, 0.25);
}

@keyframes plPhoenixFlutter {
  0%, 100% { transform: translate(-50%, -56%) rotate(-6deg) scale(1); }
  50%      { transform: translate(-50%, -66%) rotate(4deg) scale(1.06); }
}

.pl-phoenix-rider {
  animation: plPhoenixFlutter 1.1s ease-in-out infinite;
  will-change: transform;
}

.pl-beam {
  position: absolute;
  top: -10%;
  width: 16rem;
  height: 85%;
  pointer-events: none;
  transform-origin: top center;
  will-change: transform;
}

.pl-beam-l {
  left: 14%;
  background: linear-gradient(to bottom, rgba(155, 180, 255, 0.12), rgba(196, 163, 255, 0.03) 62%, transparent);
  clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%);
}

.pl-beam-r {
  right: 14%;
  background: linear-gradient(to bottom, rgba(242, 166, 208, 0.12), rgba(196, 163, 255, 0.03) 62%, transparent);
  clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%);
}

@media (prefers-reduced-motion: reduce) {
  .pl-phoenix-rider { animation: none; }
}
`;

export default function Preloader({ onComplete }) {
  const rootRef = useRef(null);
  const barRef = useRef(null);
  const trailRef = useRef(null);
  const mascotRef = useRef(null);
  const pctRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  const [canSkip, setCanSkip] = useState(false);

  const [phase, setPhase] = useState(() => {
    if (typeof window === "undefined") return "gone";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "gone";
    try {
      if (ONCE_PER_SESSION && sessionStorage.getItem(KEY)) return "gone";
    } catch (_) {}
    return "load";
  });

  useEffect(() => {
    if (phase === "gone") onComplete?.();
  }, []); // eslint-disable-line

  useEffect(() => {
    if (document.getElementById("pl-style-ornate")) return;
    const style = document.createElement("style");
    style.id = "pl-style-ornate";
    style.textContent = CSS;
    document.head.appendChild(style);
  }, []);

  useEffect(() => {
    if (phase === "gone") return;
    const doc = document.documentElement;
    doc.classList.add("pl-lock");
    return () => doc.classList.remove("pl-lock");
  }, [phase]);

  /* Smooth direct-DOM progress loop synced with fonts, document & video buffer */
  useEffect(() => {
    if (phase !== "load") return;

    const t0 = performance.now();
    let raf;
    let windowLoaded = document.readyState === "complete";
    let videoReady = false;
    let videoEl = null;
    let skipped = false;
    let displayed = 0;

    const onLoad = () => { windowLoaded = true; };
    if (!windowLoaded) window.addEventListener("load", onLoad);

    const skipTimer = setTimeout(() => setCanSkip(true), 300);
    const skip = () => { skipped = true; };
    window.addEventListener("pointerdown", skip, { passive: true });
    window.addEventListener("keydown", skip, { passive: true });

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const elapsed = now - t0;

      if (!videoEl) videoEl = document.querySelector("video");
      if (!videoReady && videoEl) {
        if (videoEl.readyState >= 2 || videoEl.error || elapsed > 1600) videoReady = true;
      } else if (!videoEl && elapsed > 800) {
        videoReady = true;
      }

      const realProgress = (windowLoaded ? 55 : 20) + (videoReady ? 45 : 15);
      const timeProgress = Math.min(100, (elapsed / MIN_MS) * 100);
      const target = skipped || elapsed >= MAX_MS ? 100 : Math.min(realProgress, timeProgress);

      displayed += (target - displayed) * (skipped ? 0.35 : 0.2) + 0.25;
      if (displayed > target) displayed = target;
      const pct = Math.min(100, Math.round(displayed));

      if (barRef.current) barRef.current.style.transform = `scaleX(${pct / 100})`;
      if (trailRef.current) trailRef.current.style.width = `${pct}%`;
      if (mascotRef.current) mascotRef.current.style.left = `${pct}%`;
      if (pctRef.current) pctRef.current.textContent = `${String(pct).padStart(2, "0")}%`;

      if (pct >= 100 && (skipped || elapsed >= MIN_MS || elapsed >= MAX_MS)) {
        cancelAnimationFrame(raf);
        setPhase("ready");
      }
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(skipTimer);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "ready") {
      const t = setTimeout(() => setPhase("open"), detectLowEnd() ? 100 : 180);
      return () => clearTimeout(t);
    }
    if (phase === "open") {
      onCompleteRef.current?.();
      const t = setTimeout(() => {
        try { if (ONCE_PER_SESSION) sessionStorage.setItem(KEY, "1"); } catch {}
        setPhase("gone");
      }, OPEN_MS);
      return () => clearTimeout(t);
    }
  }, [phase]);

  if (phase === "gone") return null;

  const isReady = phase === "ready" || phase === "open";
  const isOpen = phase === "open";

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[120] overflow-hidden select-none"
      style={{ background: "#05060B", fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
      role="status"
      aria-live="polite"
      aria-label="Loading ESPLENDIDEZ '27"
    >
      {/* Left & Right Velvet Curtains */}
      <div
        className="pl-curtain-drape pl-curtain-left"
        style={{
          transform: isOpen ? "translate3d(-103%, 0, 0)" : "translate3d(0, 0, 0)",
          transition: isOpen ? `transform ${OPEN_MS}ms cubic-bezier(0.76, 0, 0.18, 1)` : "none",
        }}
      />
      <div
        className="pl-curtain-drape pl-curtain-right"
        style={{
          transform: isOpen ? "translate3d(103%, 0, 0)" : "translate3d(0, 0, 0)",
          transition: isOpen ? `transform ${OPEN_MS}ms cubic-bezier(0.76, 0, 0.18, 1)` : "none",
        }}
      />

      {/* Celestial corner filigree rings & floating petals matching Esplendidez '27 poster */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: isOpen ? 0 : 1, transition: "opacity 0.5s ease" }}>
        <div className="pl-beam pl-beam-l" aria-hidden="true" />
        <div className="pl-beam pl-beam-r" aria-hidden="true" />

        {/* Top-left hanging celestial star arch */}
        <svg width="260" height="220" viewBox="0 0 260 220" fill="none" className="absolute -left-6 -top-6 opacity-45" aria-hidden="true">
          <circle cx="40" cy="40" r="145" stroke="rgba(196,163,255,0.35)" strokeWidth="1" />
          <circle cx="40" cy="40" r="115" stroke="rgba(242,166,208,0.28)" strokeWidth="1" strokeDasharray="3 5" />
          <line x1="88" y1="0" x2="88" y2="96" stroke="rgba(196,163,255,0.55)" strokeWidth="1" />
          <path d="M88 86 L94 98 L88 110 L82 98 Z" fill="#F2A6D0" />
        </svg>

        <FloatingPetals />
      </div>

      {/* Main Center Stage */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6"
        style={{
          opacity: isOpen ? 0 : 1,
          transform: isOpen ? "scale(1.04) translate3d(0, -10px, 0)" : "scale(1) translate3d(0, 0, 0)",
          transition: "opacity 0.45s ease, transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
          willChange: "opacity, transform",
        }}
      >
        <div className="mb-5 flex flex-col items-center gap-3">
          <img
            src="/ez-logo.png"
            alt=""
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="h-16 w-16 rounded-2xl border border-white/15 bg-black/40 p-1.5 object-contain shadow-[0_0_32px_-8px_rgba(196,163,255,0.7)] sm:h-20 sm:w-20"
          />
          <FestCrest subtitle="USTM · FIRST ENGINEERING BATCH" />
        </div>

        <p
          className="mb-8 text-center font-medium tracking-wide text-lg text-[#E9D5FF]/90 sm:text-2xl"
          style={{ fontFamily: "var(--ez-font-sans)" }}
        >
          Where Excellence Meets Absolute Insanity
        </p>

        {/* Ornate Crystal-Framed Progress Capsule + Riding Violet Phoenix Spark */}
        <div className="relative mt-4 w-full max-w-md px-5">
          {/* Glowing aurora ribbon trail behind rider */}
          <div
            ref={trailRef}
            className="pointer-events-none absolute -top-5 left-5 h-6 rounded-full opacity-45 blur-md"
            style={{ width: "0%", background: "linear-gradient(90deg, transparent, rgba(155,180,255,0.5), rgba(196,163,255,0.85), rgba(242,166,208,0.9))" }}
            aria-hidden="true"
          />

          {/* Left Crystal Leaf Finial */}
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" className="absolute -left-2 top-1/2 z-10 -translate-y-1/2" aria-hidden="true">
            <path d="M18 18 C10 8, 2 10, 4 18 C2 26, 10 28, 18 18 Z" fill="#A855F7" stroke="#E9D5FF" strokeWidth="1" />
            <path d="M18 18 C12 4, 22 2, 24 12 Z" fill="#F2A6D0" />
            <path d="M18 18 C12 32, 22 34, 24 24 Z" fill="#9BB4FF" />
            <circle cx="18" cy="18" r="3" fill="#FFF" />
          </svg>

          {/* Right Crystal Leaf Finial */}
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" className="absolute -right-2 top-1/2 z-10 -translate-y-1/2 -scale-x-100" aria-hidden="true">
            <path d="M18 18 C10 8, 2 10, 4 18 C2 26, 10 28, 18 18 Z" fill="#A855F7" stroke="#E9D5FF" strokeWidth="1" />
            <path d="M18 18 C12 4, 22 2, 24 12 Z" fill="#F2A6D0" />
            <path d="M18 18 C12 32, 22 34, 24 24 Z" fill="#9BB4FF" />
            <circle cx="18" cy="18" r="3" fill="#FFF" />
          </svg>

          {/* Beveled Metallic Capsule Bar */}
          <div className="relative h-4 overflow-hidden rounded-full border border-[#E9D5FF]/55 bg-[#0C0E18] p-[2px] shadow-[0_0_24px_-4px_rgba(196,163,255,0.6)]">
            <div
              ref={barRef}
              className="h-full w-full origin-left rounded-full"
              style={{
                transform: "scaleX(0)",
                background: "linear-gradient(90deg, #6366F1 0%, #A855F7 48%, #F472B6 88%, #FDF2F8 100%)",
              }}
            />
          </div>

          {/* Fluttering Violet Phoenix Crest Mascot riding at leading edge */}
          <div ref={mascotRef} className="pl-phoenix-rider pointer-events-none absolute top-0 z-20" style={{ left: "0%" }} aria-hidden="true">
            <svg width="46" height="42" viewBox="0 0 48 44" fill="none" className="drop-shadow-[0_0_12px_rgba(196,163,255,0.95)]">
              <path d="M24 24 C14 10, 4 8, 2 18 C6 24, 14 28, 22 28 Z" fill="url(#phWingL)" stroke="#F3E8FF" strokeWidth="1" />
              <path d="M24 24 C34 10, 44 8, 46 18 C42 24, 34 28, 26 28 Z" fill="url(#phWingR)" stroke="#F3E8FF" strokeWidth="1" />
              <ellipse cx="24" cy="27" rx="5.5" ry="7" fill="#FAF5FF" stroke="#A855F7" strokeWidth="1.2" />
              <circle cx="22.2" cy="25.5" r="1.2" fill="#1E1035" />
              <circle cx="25.8" cy="25.5" r="1.2" fill="#1E1035" />
              <path d="M24 18 L27 12 M24 18 L21 12" stroke="#F2A6D0" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M24 34 L20 42 L24 39 L28 42 Z" fill="#C084FC" />
              <defs>
                <linearGradient id="phWingL" x1="2" y1="10" x2="24" y2="28">
                  <stop offset="0%" stopColor="#9333EA" />
                  <stop offset="60%" stopColor="#C4A3FF" />
                  <stop offset="100%" stopColor="#F2A6D0" />
                </linearGradient>
                <linearGradient id="phWingR" x1="46" y1="10" x2="24" y2="28">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="60%" stopColor="#C4A3FF" />
                  <stop offset="100%" stopColor="#F2A6D0" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        <div
          className="mt-5 flex items-center gap-4 text-[11px] uppercase tracking-[0.34em] text-zinc-400"
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          <span>{isReady ? "STAGE READY" : "LOADING"}</span>
          <span className="text-[#C4A3FF]">✦</span>
          <span ref={pctRef} className="text-white">00%</span>
        </div>

        <div className="mt-5 transition-opacity duration-500" style={{ opacity: canSkip && !isReady ? 0.9 : 0 }}>
          <span
            className="rounded-full border border-[#6D3DF2]/40 bg-[#0B1024]/80 px-4 py-1.5 text-xs uppercase tracking-[0.18em] text-[#E2E8F0]"
            style={{ fontFamily: "var(--ez-font-mono)" }}
          >
            tap anywhere to raise the curtain →
          </span>
        </div>
      </div>
    </div>
  );
}
