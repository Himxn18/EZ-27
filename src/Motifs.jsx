import React, { useEffect, useRef } from "react";

/* Bespoke ESPLENDIDEZ '27 visual motifs — responsive for both mobile and desktop:
   ClassicalPillars, PhoenixCrystal, FestCrest, CrescentMoonCrest, CelestialClock,
   PhoenixWingWatermark, BackstageCompass, FloatingPetals, and Acrylic CassetteCards. */

const CSS = `
@keyframes mfPetal {
  0%   { transform: translate3d(0, -12%, 0) rotate(0deg); opacity: 0; }
  15%  { opacity: .85; }
  85%  { opacity: .75; }
  100% { transform: translate3d(var(--dx, 32px), 105vh, 0) rotate(var(--rot, 160deg)); opacity: 0; }
}
@keyframes mfReel { to { transform: rotate(360deg); } }
@keyframes mfFloat {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(0, -9px, 0) rotate(2deg); }
}
@keyframes mfSlowSpin { to { transform: rotate(360deg); } }
.mf-petal {
  animation: mfPetal var(--dur, 12s) linear var(--del, 0s) infinite;
  will-change: transform, opacity;
}
.mf-reel {
  transform-box: fill-box;
  transform-origin: center;
  animation: mfReel 9s linear infinite;
  animation-play-state: paused;
}
.group:hover .mf-reel, .group:focus-visible .mf-reel {
  animation-play-state: running;
}
/* Phones have no hover: keep cassette reels gently rolling on touch viewports */
@media (hover: none) {
  .mf-reel { animation-duration: 13s; animation-play-state: running; }
}
.mf-float {
  animation: mfFloat 6s ease-in-out infinite;
  will-change: transform;
}
.mf-spin {
  animation: mfSlowSpin 34s linear infinite;
  will-change: transform;
}
[data-off="1"] .mf-petal, [data-off="1"] .mf-float, [data-off="1"] .mf-spin, [data-off="1"] .mf-reel {
  animation-play-state: paused !important;
}
@media (prefers-reduced-motion: reduce) {
  .mf-petal, .mf-reel, .mf-float, .mf-spin { animation: none !important; }
}
`;

export function useMotifStyles() {
  useEffect(() => {
    if (document.getElementById("mf-motif-css")) return;
    const s = document.createElement("style");
    s.id = "mf-motif-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}

const PETALS = [
  { l: "6%", dur: "11s", del: "0s", dx: "36px", rot: "145deg", s: 13, c1: "#C4A3FF", c2: "#7C3AED" },
  { l: "20%", dur: "14s", del: "-4s", dx: "-30px", rot: "-130deg", s: 11, c1: "#F2A6D0", c2: "#9333EA" },
  { l: "37%", dur: "12.5s", del: "-8s", dx: "24px", rot: "180deg", s: 12, c1: "#9BB4FF", c2: "#6D28D9" },
  { l: "59%", dur: "13s", del: "-2s", dx: "-36px", rot: "-165deg", s: 11, c1: "#E9A8D6", c2: "#7E22CE" },
  { l: "77%", dur: "10.5s", del: "-6s", dx: "32px", rot: "150deg", s: 14, c1: "#C4A3FF", c2: "#A855F7" },
  { l: "91%", dur: "15s", del: "-9s", dx: "-22px", rot: "-140deg", s: 11, c1: "#9BB4FF", c2: "#9333EA" },
];

export function FloatingPetals({ className = "" }) {
  useMotifStyles();
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { el.dataset.off = e.isIntersecting ? "0" : "1"; });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {PETALS.map((p, i) => (
        <svg
          key={i}
          width={p.s}
          height={p.s * 1.4}
          viewBox="0 0 16 22"
          className="mf-petal absolute top-0 opacity-0"
          style={{ left: p.l, "--dur": p.dur, "--del": p.del, "--dx": p.dx, "--rot": p.rot }}
        >
          <path d="M8 0 C13 6, 15 14, 8 22 C1 14, 3 6, 8 0 Z" fill={`url(#pg${i})`} />
          <defs>
            <linearGradient id={`pg${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={p.c1} />
              <stop offset="100%" stopColor={p.c2} />
            </linearGradient>
          </defs>
        </svg>
      ))}
    </div>
  );
}

/* Ornate Winged Crest Banner — now scales neatly on mobile with visible wings */
export function FestCrest({ subtitle = "21–23 JANUARY 2027 · USTM" }) {
  return (
    <div className="inline-flex max-w-full items-center gap-2 select-none sm:gap-3">
      <svg viewBox="0 0 46 26" fill="none" className="h-5 w-7 shrink-0 text-[#C4A3FF] sm:h-6 sm:w-11" aria-hidden="true">
        <path d="M44 13 H14 C9 13 4 9 2 4 C8 6 14 7 22 6 C14 10 9 12 4 12 C10 15 16 17 24 16 C16 19 10 21 5 22 C12 22 19 19 26 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <div className="relative rounded-2xl border border-[#C4A3FF]/45 bg-gradient-to-b from-[#2B174D]/95 via-[#180E2E]/95 to-[#0D0B16]/95 px-4 py-2 text-center shadow-[0_0_32px_-8px_rgba(168,85,247,0.65)] sm:px-6 sm:py-2.5">
        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-[#E9A8D6]/50 bg-[#0B0C12] px-2 py-0.5 text-[8px] font-bold tracking-[0.26em] text-[#E9A8D6]">
          ✦
        </span>
        <p className="text-xs font-extrabold tracking-[0.14em] text-white sm:text-base" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
          ESPLENDIDEZ &apos;27
        </p>
        <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-[#C4A3FF] sm:text-[9px] sm:tracking-[0.24em]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
          {subtitle}
        </p>
      </div>

      <svg viewBox="0 0 46 26" fill="none" className="h-5 w-7 shrink-0 -scale-x-100 text-[#F2A6D0] sm:h-6 sm:w-11" aria-hidden="true">
        <path d="M44 13 H14 C9 13 4 9 2 4 C8 6 14 7 22 6 C14 10 9 12 4 12 C10 15 16 17 24 16 C16 19 10 21 5 22 C12 22 19 19 26 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/* Faceted floating geometric purple diamond crystal (official poster centerpiece) */
export function PhoenixCrystal({ size = 84, className = "" }) {
  useMotifStyles();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={`mf-float ${className}`} aria-hidden="true">
      <ellipse cx="50" cy="52" rx="40" ry="12" transform="rotate(-18 50 52)" stroke="url(#cOrb)" strokeWidth="1.3" strokeDasharray="4 4" />
      <ellipse cx="50" cy="52" rx="34" ry="9" transform="rotate(14 50 52)" stroke="rgba(242,166,208,0.45)" strokeWidth="1" />
      <polygon points="50,12 72,48 50,86 28,48" fill="url(#cGem)" stroke="#E9D5FF" strokeWidth="1.2" />
      <polygon points="50,12 72,48 50,52" fill="rgba(255,255,255,0.22)" />
      <polygon points="50,12 28,48 50,52" fill="rgba(155,180,255,0.18)" />
      <polygon points="50,86 72,48 50,52" fill="rgba(109,40,217,0.45)" />
      <defs>
        <linearGradient id="cOrb" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9BB4FF" />
          <stop offset="50%" stopColor="#C4A3FF" />
          <stop offset="100%" stopColor="#F2A6D0" />
        </linearGradient>
        <linearGradient id="cGem" x1="28" y1="12" x2="72" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="45%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* Fluted Greek Column & Trailing Violet Ivy — now visible on BOTH mobile edges & desktop */
export function ClassicalPillar({ side = "right", className = "" }) {
  const isLeft = side === "left";
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-4 select-none opacity-25 sm:top-8 sm:opacity-30 ${isLeft ? "-left-8 sm:-left-6" : "-right-8 sm:-right-6"} ${className}`}
      style={{
        transform: `translate3d(0, calc(var(--ez-sy, 0) * ${isLeft ? "-36px" : "-50px"}), 0)`,
      }}
    >
      <svg viewBox="0 0 130 440" fill="none" className="h-64 w-24 sm:h-96 sm:w-32 lg:h-[440px] lg:w-[130px]">
        <path d="M22 36 C12 36 10 22 22 22 C30 22 30 34 24 34 M108 36 C118 36 120 22 108 22 C100 22 100 34 106 34" stroke="#C4A3FF" strokeWidth="1.6" />
        <rect x="18" y="20" width="94" height="14" rx="4" stroke="#C4A3FF" strokeWidth="1.4" fill="rgba(196,163,255,0.06)" />
        <rect x="26" y="34" width="78" height="8" rx="2" stroke="#9BB4FF" strokeWidth="1.2" />
        <rect x="32" y="42" width="66" height="380" stroke="rgba(196,163,255,0.45)" strokeWidth="1.2" fill="rgba(124,58,237,0.06)" />
        {[44, 56, 68, 80].map((x) => (
          <line key={x} x1={x} y1="48" x2={x} y2="416" stroke="rgba(196,163,255,0.32)" strokeWidth="1.2" />
        ))}
        <path d="M30 44 C18 90 94 130 88 188 C82 246 24 275 34 345" stroke="#A855F7" strokeWidth="1.8" />
        {[
          [26, 76, -24], [54, 114, 18], [88, 162, 32], [74, 218, -30], [34, 268, -16], [32, 320, 26],
        ].map(([x, y, rot], idx) => (
          <path
            key={idx}
            d="M0 0 C6 -8, 14 -6, 16 2 C8 8, 2 6, 0 0 Z"
            transform={`translate(${x} ${y}) rotate(${rot})`}
            fill={idx % 2 ? "#C4A3FF" : "#A855F7"}
            fillOpacity="0.6"
          />
        ))}
      </svg>
    </div>
  );
}

/* Section Divider: Triple Crescent Moon Arch crowning the official Esplendidez '27 poster */
export function CrescentArchDivider() {
  return (
    <div aria-hidden="true" className="mx-auto flex max-w-xs items-center justify-center gap-3 py-1 opacity-80">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C4A3FF]/50" />
      <svg width="78" height="26" viewBox="0 0 78 26" fill="none">
        <path d="M19 6 A8 8 0 1 0 19 20 A6.5 6.5 0 1 1 19 6 Z" fill="#9BB4FF" fillOpacity="0.7" />
        <circle cx="39" cy="13" r="8" stroke="#C4A3FF" strokeWidth="1.3" fill="rgba(196,163,255,0.14)" />
        <path d="M39 7 L41 11 L45 13 L41 15 L39 19 L37 15 L33 13 L37 11 Z" fill="#F2A6D0" />
        <path d="M59 6 A8 8 0 1 1 59 20 A6.5 6.5 0 1 0 59 6 Z" fill="#F2A6D0" fillOpacity="0.7" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#F2A6D0]/50" />
    </div>
  );
}

/* Stay Tuned Section: Sweeping Phoenix Wing Crest Silhouette */
export function PhoenixWingEmblem({ className = "" }) {
  useMotifStyles();
  return (
    <svg viewBox="0 0 220 120" fill="none" className={`mf-float pointer-events-none select-none ${className}`} aria-hidden="true">
      <path d="M110 92 C78 68, 30 34, 12 18 C48 26, 76 42, 102 68 C74 36, 48 16, 28 8 C64 16, 88 38, 110 64 C132 38, 156 16, 192 8 C172 16, 146 36, 118 68 C144 42, 172 26, 208 18 C190 34, 142 68, 110 92 Z" fill="url(#phBig)" fillOpacity="0.24" stroke="#C4A3FF" strokeOpacity="0.4" strokeWidth="1.2" />
      <circle cx="110" cy="40" r="10" stroke="#F2A6D0" strokeOpacity="0.6" strokeWidth="1.2" />
      <path d="M110 24 L113 36 L124 40 L113 44 L110 56 L107 44 L96 40 L107 36 Z" fill="#E9D5FF" fillOpacity="0.65" />
      <defs>
        <linearGradient id="phBig" x1="12" y1="8" x2="208" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9BB4FF" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#F2A6D0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* Schedule Section: Celestial Sundial & Starlight Ring representing the 3-day arc */
export function CelestialDial({ className = "" }) {
  useMotifStyles();
  return (
    <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <svg viewBox="0 0 120 120" className="mf-spin h-20 w-20 opacity-70 sm:h-28 sm:w-28" fill="none">
        <circle cx="60" cy="60" r="52" stroke="rgba(143,211,255,0.35)" strokeWidth="1" strokeDasharray="3 5" />
        <circle cx="60" cy="60" r="40" stroke="rgba(196,163,255,0.4)" strokeWidth="1.2" />
        <polygon points="60,12 65,55 108,60 65,65 60,108 55,65 12,60 55,55" fill="rgba(196,163,255,0.18)" stroke="#E9D5FF" strokeWidth="1" />
        <circle cx="60" cy="8" r="3" fill="#8FD3FF" />
        <circle cx="112" cy="60" r="2.5" fill="#F2A6D0" />
      </svg>
    </div>
  );
}

/* Contact Section: Rotating Geometric Astrolabe & Campus Pin Charm */
export function StarCompass({ className = "" }) {
  useMotifStyles();
  return (
    <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <svg viewBox="0 0 100 100" className="h-16 w-16 opacity-65 sm:h-24 sm:w-24" fill="none">
        <g className="mf-spin" style={{ transformOrigin: "50px 50px" }}>
          <rect x="22" y="22" width="56" height="56" stroke="rgba(196,163,255,0.4)" strokeWidth="1" />
          <rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)" stroke="rgba(155,180,255,0.4)" strokeWidth="1" />
        </g>
        <circle cx="50" cy="50" r="14" stroke="#F2A6D0" strokeOpacity="0.65" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="4" fill="#C4A3FF" />
      </svg>
    </div>
  );
}

/* Frosted Translucent Cassette Tape Card */
export function CassetteCard({ label, sub, count, c1 = "#9333EA", c2 = "#F2A6D0", icon: Icon, onClick, badge }) {
  useMotifStyles();
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C4A3FF]"
    >
      <div
        className="relative overflow-hidden rounded-2xl border p-3.5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[0_24px_55px_-14px_var(--glow)]"
        style={{
          "--glow": `${c1}88`,
          borderColor: `${c1}77`,
          background: `linear-gradient(145deg, ${c1}38, rgba(14,12,24,0.92) 55%, ${c2}2a)`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300 group-hover:opacity-95"
          style={{
            background: `radial-gradient(120% 75% at 15% 0%, ${c2}26, transparent 58%), radial-gradient(80% 70% at 95% 100%, ${c1}26, transparent 60%)`,
          }}
        />

        {["left-2 top-2", "right-2 top-2", "left-2 bottom-2", "right-2 bottom-2"].map((pos) => (
          <span key={pos} aria-hidden="true" className={`absolute ${pos} grid h-2 w-2 place-items-center rounded-full border border-white/30 bg-white/10`}>
            <span className="h-[1px] w-1 rotate-45 bg-white/50" />
          </span>
        ))}

        <div className="relative rounded-xl border border-white/15 bg-black/35 px-3 pb-3 pt-2.5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.2em] text-zinc-300" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            <span className="inline-flex items-center gap-1.5">
              {Icon && <Icon size={12} style={{ color: c2 }} />}
              <span>{badge || "SIDE A"}</span>
            </span>
            {count !== undefined && (
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[9.5px] text-white">
                {count} events
              </span>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#06060B]/90 px-4 py-2">
            {[0, 1].map((reel) => (
              <svg key={reel} width="30" height="30" viewBox="0 0 36 36" className="mf-reel shrink-0" aria-hidden="true">
                <circle cx="18" cy="18" r="15" fill="rgba(255,255,255,0.04)" stroke={c1} strokeWidth="1.4" strokeOpacity="0.7" />
                <circle cx="18" cy="18" r="8" fill="#0B0C14" stroke="#E4E4E7" strokeWidth="1.2" />
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <rect key={a} x="16.8" y="10.2" width="2.4" height="3.2" rx="0.6" fill="#E4E4E7" transform={`rotate(${a} 18 18)`} />
                ))}
                <circle cx="18" cy="18" r="3.2" fill={c2} />
              </svg>
            ))}

            <div className="h-4 flex-1 overflow-hidden rounded-md border border-white/15 bg-[#0B0D16] px-2">
              <div className="flex h-full items-center justify-center gap-1.5 opacity-80">
                <span className="h-1 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${c1}, ${c2})` }} />
                <span className="h-1 w-2 rounded-full bg-white/50" />
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <h3 className="truncate text-lg font-bold tracking-wide text-white" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
              {label}
            </h3>
            {sub && <span className="shrink-0 text-[11px] font-medium text-zinc-300">{sub}</span>}
          </div>
        </div>

        <div className="mx-auto mt-2 flex w-3/5 items-center justify-between px-4 opacity-50" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
          <span className="h-1 w-10 rounded-full bg-white/30" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
        </div>
      </div>
    </button>
  );
}
