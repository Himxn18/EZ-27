import React, { useEffect, useRef, useState } from "react";

/* Interactive ESPLENDIDEZ '27 Finale Stage:
   - Overhead projector traverses left/right across the wordmark, illuminating letters in shifting festival spectrum
   - Animated concert floor spectrum bars pulse gently underneath (CSS scaleY, paused offscreen)
   - Touch, click, hover, or swipe ignites a neon surge across neighboring letters + burst sparks */

const NAME = "ESPLENDIDEZ".split("");
const EQ_BARS = Array.from({ length: 28 }, (_, i) => ({
  d: `${((i * 7) % 11) * 0.14}s`,
  t: `${1.1 + (i % 5) * 0.28}s`,
  h: 18 + ((i * 19) % 34),
}));
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const M = "linear-gradient(to bottom,rgba(0,0,0,.55),transparent 85%)";

const CSS = `
.fs-rig{animation:fssweep 9.5s ease-in-out infinite alternate;will-change:translate}
.fs-counter{animation:fscounter 9.5s ease-in-out infinite alternate;will-change:translate}
@keyframes fssweep{from{translate:0 0}to{translate:233.333% 0}}
@keyframes fscounter{from{translate:0 0}to{translate:-70% 0}}
.fs-lens{animation:fspulse 2.4s ease-in-out infinite alternate}@keyframes fspulse{from{opacity:.65}to{opacity:1}}
.fs-lit{background:linear-gradient(100deg,#fff 0%,#8FD3FF 18%,#9BB4FF 36%,#C4A3FF 58%,#F2A6D0 80%,#fff 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 18px rgba(196,163,255,.72))}
.fs-touch{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:pan-y;cursor:pointer}
.fs-bar{transform-origin:bottom;animation:fsbar var(--t,1.4s) ease-in-out var(--d,0s) infinite alternate;will-change:transform}
@keyframes fsbar{from{transform:scaleY(.22)}to{transform:scaleY(1)}}
.fs-hp{display:none}
@media (hover:hover) and (pointer:fine){.fs-hp{display:inline}.fs-ht{display:none}}
[data-off="1"] .fs-rig,[data-off="1"] .fs-counter,[data-off="1"] .fs-lens,[data-off="1"] .fs-bar{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.fs-rig{animation:none;translate:116.667% 0}.fs-counter{animation:none;translate:-35% 0}.fs-lens,.fs-bar{animation:none}}
`;

const FRAMES = [
  { color: "rgba(255,255,255,0)", textShadow: "0 0 0 rgba(196,163,255,0)", transform: "translate3d(0,0,0) scale(1)" },
  { color: "#fff", textShadow: "0 0 18px #C4A3FF,0 0 42px #9BB4FF", transform: "translate3d(0,-7%,0) scale(1.07)", offset: 0.12 },
  { color: "rgba(255,255,255,.18)", textShadow: "0 0 6px rgba(196,163,255,.4)", offset: 0.24 },
  { color: "#F2A6D0", textShadow: "0 0 20px #F2A6D0,0 0 46px #C4A3FF", transform: "translate3d(0,-4%,0) scale(1.03)", offset: 0.36 },
  { color: "rgba(255,255,255,.22)", textShadow: "0 0 6px rgba(196,163,255,.4)", offset: 0.48 },
  { color: "#8FD3FF", textShadow: "0 0 20px #8FD3FF,0 0 46px #9BB4FF", offset: 0.62 },
  { color: "#fff", textShadow: "0 0 26px #fff,0 0 58px #C4A3FF", transform: "translate3d(0,-5%,0) scale(1.05)", offset: 0.78 },
  { color: "rgba(255,255,255,0)", textShadow: "0 0 0 rgba(196,163,255,0)", transform: "translate3d(0,0,0) scale(1)" },
];

const Row = ({ style, className = "", children, ...p }) => (
  <div className={`whitespace-nowrap text-center text-[11.2vw] font-extrabold leading-[0.9] tracking-tighter ${className}`} style={style} {...p}>
    {children}
  </div>
);
const letters = (attr) => NAME.map((ch, i) => <span key={i} className="inline-block" {...(attr ? { "data-fsl": i } : {})}>{ch}</span>);
const outline = { WebkitTextStroke: "1px rgba(255,255,255,0.16)", color: "transparent" };

export default function FooterStage() {
  const root = useRef(null), stage = useRef(null), top = useRef(null), surge = useRef(null), last = useRef(-1), live = useRef(true);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    if (document.getElementById("fs-style")) return;
    const s = document.createElement("style"); s.id = "fs-style"; s.textContent = CSS; document.head.appendChild(s);
  }, []);

  const blink = (i, soft) => {
    if (reduced() || !top.current) return;
    [...top.current.querySelectorAll("[data-fsl]")].forEach((el, j) => {
      const d = Math.abs(j - i);
      if (soft && d) return;
      const a = el.animate(FRAMES, { duration: 920, delay: d * 62, easing: "linear" });
      el.style.opacity = String(Math.max(0.32, 1 - d * 0.13));
      a.onfinish = a.oncancel = () => { el.style.opacity = ""; };
    });
  };

  const flash = (e) => {
    if (reduced() || !surge.current || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    surge.current.style.left = `${e.clientX - r.left}px`;
    surge.current.animate([
      { opacity: 0, transform: "translate(-50%,-50%) scale(.4)" },
      { opacity: 0.78, transform: "translate(-50%,-50%) scale(1)", offset: 0.3 },
      { opacity: 0, transform: "translate(-50%,-50%) scale(1.65)" },
    ], { duration: 820, easing: "ease-out" });
  };

  const hit = (e, press) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const l = el && el.closest ? el.closest("[data-fsl]") : null;
    if (!l) { last.current = -1; return; }
    const i = Number(l.dataset.fsl);
    if (i === last.current && !press) return;
    last.current = i;
    blink(i);
    if (press) {
      setPulseCount((c) => c + 1);
      flash(e);
      if (e.pointerType !== "mouse" && navigator.vibrate) navigator.vibrate(12);
    }
  };

  useEffect(() => {
    const el = root.current;
    const io = new IntersectionObserver(([e]) => {
      live.current = e.isIntersecting;
      if (el) el.dataset.off = e.isIntersecting ? "0" : "1";
    }, { rootMargin: "120px" });
    if (el) io.observe(el);
    const id = setInterval(() => {
      if (live.current && !document.hidden) blink(Math.floor(Math.random() * NAME.length), true);
    }, 3600);
    return () => { clearInterval(id); io.disconnect(); };
  }, []);

  const win = "linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)";
  return (
    <div ref={root} className="relative mt-16 w-full pb-4 pt-24" aria-label="ESPLENDIDEZ">
      <div className="absolute inset-x-0 top-0 flex flex-col items-center gap-1 text-center" aria-hidden="true">
        <p className="px-4 text-xs uppercase tracking-[0.2em] text-[#C4A3FF]/85 sm:text-sm" style={{ fontFamily: "var(--ez-font-mono)" }}>
          <span className="fs-ht">swipe or tap the letters to light the stage</span>
          <span className="fs-hp">hover or click any letter to fire a neon wave</span>
          {pulseCount > 0 ? ` · ${pulseCount} spark${pulseCount > 1 ? "s" : ""}` : ""}
        </p>
      </div>

      {/* Overhead Truss Rail */}
      <div className="pointer-events-none absolute inset-x-6 top-11 h-px bg-gradient-to-r from-transparent via-[#C4A3FF]/55 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_65%,rgba(196,163,255,0.16),transparent_72%)]" aria-hidden="true" />

      <div ref={stage} className="relative">
        {/* Acoustic floor visualizer pillars behind letters */}
        <div className="pointer-events-none absolute inset-x-8 bottom-0 flex items-end justify-between gap-1 opacity-25" aria-hidden="true">
          {EQ_BARS.map((b, idx) => (
            <span
              key={idx}
              className="fs-bar flex-1 rounded-t-full bg-gradient-to-t from-[#9BB4FF]/30 via-[#C4A3FF]/55 to-[#F2A6D0]/70"
              style={{ height: `${b.h}px`, "--t": b.t, "--d": b.d }}
            />
          ))}
        </div>

        {/* Unlit chrome outline */}
        <Row style={outline} aria-hidden="true">{letters(false)}</Row>

        {/* Moving stage projector and sweeping prismatic highlight */}
        <div className="fs-rig pointer-events-none absolute -top-14 bottom-0 left-0 w-[30%]" aria-hidden="true">
          <span className="absolute -top-2 left-1/2 h-2 w-px bg-white/30" />
          <div className="absolute left-1/2 top-0 -ml-[18px] h-6 w-9 rounded-b-xl border border-white/20 bg-gradient-to-b from-zinc-600 to-zinc-900">
            <span className="fs-lens absolute -bottom-1 left-1/2 -ml-3.5 h-2.5 w-7 rounded-full bg-white shadow-[0_0_24px_8px_rgba(196,163,255,0.9)]" />
          </div>
          <div className="absolute inset-x-0 bottom-0 top-6" style={{ clipPath: "polygon(44% 0,56% 0,100% 100%,0 100%)", background: "linear-gradient(to bottom,rgba(255,255,255,.5),rgba(196,163,255,.22) 45%,rgba(196,163,255,.04))" }} />
          <div className="absolute inset-x-0 bottom-0 top-14 overflow-hidden" style={{ WebkitMaskImage: win, maskImage: win }}>
            <div className="fs-counter absolute left-0 top-0 w-[333.333%]">
              <Row className="fs-lit">{letters(false)}</Row>
            </div>
          </div>
          <div className="absolute -bottom-5 inset-x-0 h-12" style={{ background: "radial-gradient(ellipse at center top,rgba(196,163,255,.55),transparent 70%)" }} />
        </div>

        {/* Interactive neon overlay */}
        <Row
          ref={top}
          className="fs-touch absolute inset-0 z-20"
          style={{ color: "transparent" }}
          onPointerDown={(e) => hit(e, true)}
          onPointerMove={(e) => hit(e, false)}
          onPointerLeave={() => { last.current = -1; }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {letters(true)}
        </Row>
        <div
          ref={surge}
          className="pointer-events-none absolute top-1/2 h-[28vw] w-[28vw] rounded-full opacity-0"
          style={{ left: "50%", background: "radial-gradient(closest-side,rgba(196,163,255,.8),rgba(143,211,255,.25) 55%,transparent)" }}
          aria-hidden="true"
        />
      </div>

      {/* Stage horizon rail + heritage badge + reflection */}
      <div className="pointer-events-none relative" aria-hidden="true">
        <div className="h-px bg-gradient-to-r from-transparent via-[#C4A3FF] to-transparent shadow-[0_0_24px_2px_rgba(196,163,255,0.6)]" />
        <div className="relative -mt-2.5 flex justify-center">
          <span
            className="rounded-full border border-[#C4A3FF]/35 bg-[#0A0B11] px-4 py-0.5 text-[9.5px] uppercase tracking-[0.28em] text-[#D9C7FF]"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            EST. 2011 · USTM · EDITION '27
          </span>
        </div>
        <div className="overflow-hidden opacity-55" style={{ height: "4.4vw", WebkitMaskImage: M, maskImage: M }}>
          <Row style={{ ...outline, transform: "scaleY(-1)" }}>{letters(false)}</Row>
        </div>
      </div>
    </div>
  );
}
