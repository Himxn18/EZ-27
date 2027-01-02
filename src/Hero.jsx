import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  Play, Pause, Volume2, VolumeX, ArrowUpRight, Flame, Lightbulb,
  Maximize2, CalendarDays, Sparkles, Camera, ChevronLeft, ChevronRight, ChevronUp, ChevronDown,
} from "lucide-react";
import { FloatingPetals, PhoenixCrystal } from "./Motifs";
import { detectLowEnd, shouldAvoidMediaPreload } from "./perf";

const LazyHeroGlass3D = lazy(() => import("./HeroGlass3D"));

const VIDEO_RATIO = "16 / 9";
const HERO_STATS = [["45K+", "Visitors"], ["₹3L+", "Prize Pool"], ["26", "Events"], ["₹20K", "BGMI+RC24"]];
const FEST_START = new Date("2027-01-21T09:00:00+05:30");

const CSS = `
.hz-grad{background:linear-gradient(100deg,#fff 0%,#9BB4FF 25%,#C4A3FF 55%,#FF8E42 82%,#fff 100%);background-size:240% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:hzflow 10s ease-in-out infinite alternate}
@keyframes hzflow{to{background-position:100% 0}}
.hz-echo{position:absolute;inset:0;color:transparent;-webkit-text-stroke:1px rgba(196,163,255,.32);pointer-events:none;user-select:none;animation:hzecho 6s ease-in-out infinite alternate}
.hz-echo.e2{-webkit-text-stroke-color:rgba(255,142,66,.22);animation-delay:-2.5s}
@keyframes hzecho{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--ex,8px),var(--ey,6px),0)}}
.hz-rise{animation:hzrise .85s cubic-bezier(.2,.7,.2,1) both}@keyframes hzrise{from{opacity:0;transform:translate3d(0,16px,0)}}
.hz-spin{animation:hzspin 24s linear infinite;will-change:transform}@keyframes hzspin{to{transform:rotate(360deg)}}
.hz-marq{animation:hzmarq 42s linear infinite;will-change:transform}@keyframes hzmarq{to{transform:translate3d(-50%,0,0)}}
.hz-beam{transform-origin:top center;animation:hzbeam 8s ease-in-out infinite alternate;will-change:transform}@keyframes hzbeam{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.hz-pulse{animation:hzpulse 4s ease-in-out infinite alternate}@keyframes hzpulse{from{opacity:.42}to{opacity:.9}}
.hz-rec{animation:hzrec 1.4s ease-in-out infinite}@keyframes hzrec{50%{opacity:.25}}
.hz-spark{left:0;animation:hzsp 5s ease-in-out infinite alternate}@keyframes hzsp{to{left:calc(100% - 4rem)}}

.hz-title{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.hz-l{display:inline-block;position:relative;will-change:transform;
  background:linear-gradient(100deg,#fff 0%,#9BB4FF 24%,#C4A3FF 54%,#FF8E42 82%,#fff 100%);
  background-size:1100% 100%;background-position:var(--p) 0;-webkit-background-clip:text;background-clip:text;color:transparent;
  transition:transform .32s cubic-bezier(.16,1,.3,1);
  animation:hzin .95s cubic-bezier(.22,1,.36,1) var(--d,0s) backwards,hzshift 12s linear 3s infinite}
@media (hover:hover){.hz-l:hover{transform:translate3d(0,-10px,0) scale(1.07)}}
@keyframes hzin{0%{opacity:0;transform:translate3d(0,var(--from),0) scale(.86)}65%{opacity:1;transform:translate3d(0,var(--over),0) scale(1.03)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}
@keyframes hzshift{from{background-position:var(--p) 0}to{background-position:calc(var(--p) + 110%) 0}}
.hz-bloom{position:absolute;inset:-14% -4%;z-index:0;pointer-events:none;background:radial-gradient(55% 70% at 50% 55%,rgba(109,61,242,.38),rgba(255,107,43,.14) 54%,transparent 78%)}
.hz-hint{display:none}@media (hover:none){.hz-hint{display:block}}

.hz-eq{width:3px;height:12px;border-radius:2px;background:linear-gradient(#C4A3FF,#FF6B2B);transform-origin:bottom;animation:hzeq .9s ease-in-out infinite}
@keyframes hzeq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
.hz-dial{background:repeating-linear-gradient(90deg,rgba(255,255,255,0.28) 0 2px,rgba(18,22,48,0.85) 2px 5px)}
.hz-sound-pill{animation:hzsound 2.2s ease-in-out infinite}@keyframes hzsound{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
[data-off] *,[data-off]{animation-play-state:paused !important}
@media (prefers-reduced-motion:reduce){.hz-l,.hz-beam,.hz-pulse,.hz-eq,.hz-spark,.hz-grad,.hz-echo,.hz-rise,.hz-spin,.hz-marq,.hz-rec,.hz-sound-pill{animation:none}}
`;

const btnGold = "ez-btn ez-btn-cta inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm sm:w-auto";
const btnGhost = "ez-btn ez-btn-violet inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium sm:w-auto";
const fillText = "bg-gradient-to-r from-[#C4A3FF] via-[#9BB4FF] to-[#FF8E42] bg-clip-text text-transparent";
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const NAME = "ESPLENDIDEZ".split("");
const SHEEN = "radial-gradient(160px circle at var(--tx,-999px) var(--ty,-999px),#000 0%,transparent 70%)";

function useMedia(q) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    f(); m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [q]);
  return on;
}

/* Lightweight scaled copy of playing video (~7fps) for rich real-time background lighting & reflection */
function usePaint(videoRef, canvasRef, w, h, active, ms) {
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let id, last = 0;
    const loop = (t) => {
      id = requestAnimationFrame(loop);
      if (!active || t - last < ms) return;
      last = t;
      const v = videoRef.current;
      if (v && v.readyState >= 2 && !v.paused) {
        try { ctx.drawImage(v, 0, 0, w, h); } catch (_) {}
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active, videoRef, canvasRef, w, h, ms]);
}

function Ambient({ videoRef, active, ms }) {
  const c = useRef(null);
  usePaint(videoRef, c, 32, 18, active, ms);
  return <canvas ref={c} width="32" height="18" className="absolute inset-0 h-full w-full opacity-50 [transform:translateZ(0)]" aria-hidden="true" />;
}

function Reflection({ videoRef, active, ms }) {
  const c = useRef(null);
  usePaint(videoRef, c, 96, 54, active, ms);
  const m = "linear-gradient(to bottom,rgba(0,0,0,.4),transparent)";
  return (
    <div className="pointer-events-none mx-auto mt-1 h-16 w-[90%] overflow-hidden opacity-75" style={{ maskImage: m, WebkitMaskImage: m }} aria-hidden="true">
      <canvas ref={c} width="96" height="54" className="w-full" style={{ height: "380%", transform: "scaleY(-1)" }} />
    </div>
  );
}

function Mag({ as: Tag = "a", className, children, ...p }) {
  const ref = useRef(null);
  const mv = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.transform = `translate3d(${(e.clientX - (r.left + r.width / 2)) * 0.16}px,${(e.clientY - (r.top + r.height / 2)) * 0.26}px,0)`;
  };
  return <Tag ref={ref} onPointerMove={mv} onPointerLeave={() => { if (ref.current) ref.current.style.transform = ""; }} className={className} {...p}>{children}</Tag>;
}

function Count({ v }) {
  const n = /^\d+$/.test(v) ? Number(v) : null;
  const [x, setX] = useState(n === null ? v : 0);
  useEffect(() => {
    if (n === null) return;
    let id;
    const t0 = performance.now() + 900;
    const f = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 1100));
      setX(Math.round(n * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <>{x}</>;
}

function Title({ off, lite }) {
  const ref = useRef(null);
  const move = (e) => {
    if (lite || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--ty", `${e.clientY - r.top}px`);
  };
  const ripple = (e) => {
    const t = e.target.closest ? e.target.closest(".hz-l") : null;
    if (!t || !ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...ref.current.querySelectorAll(".hz-l")];
    const i = letters.indexOf(t);
    letters.forEach((el, j) => {
      if (typeof el.getAnimations === "function") {
        el.getAnimations().forEach((a) => {
          if (a.id === "hz-dance") a.cancel();
        });
      }
      const d = Math.abs(j - i), sc = Math.max(1, 1.28 - d * 0.06);
      el.animate([
        { transform: "translate3d(0,0,0) scale(1)" },
        { transform: `translate3d(0,${-20 + d * 2}%,0) scale(${sc}) rotate(${j % 2 ? 4 : -4}deg)`, offset: 0.35 },
        { transform: "translate3d(0,3%,0) scale(.97)", offset: 0.7 },
        { transform: "translate3d(0,0,0) scale(1)" },
      ], { id: "hz-dance", duration: 700, delay: d * 48, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
  };
  return (
    <div className="w-fit max-w-full">
      <h1
        ref={ref}
        data-off={off || undefined}
        onPointerMove={move}
        onPointerDown={ripple}
        onContextMenu={(e) => e.preventDefault()}
        onPointerLeave={() => ref.current?.style.setProperty("--tx", "-999px")}
        aria-label="ESPLENDIDEZ '27"
        className="ez-headline hz-title relative isolate mt-4 w-fit max-w-full cursor-pointer select-none"
      >
        <span className="hz-bloom" aria-hidden="true" />
        <span className="hz-echo e1" style={{ "--ex": "9px", "--ey": "7px" }} aria-hidden="true">ESPLENDIDEZ</span>
        <span className="hz-echo e2" style={{ "--ex": "18px", "--ey": "14px" }} aria-hidden="true">ESPLENDIDEZ</span>
        <span className="relative z-10 block pb-2" aria-hidden="true">
          {NAME.map((ch, i) => {
            const up = i % 2 === 0;
            return (
              <span
                key={i}
                className="hz-l"
                style={{
                  "--d": `${0.3 + i * 0.09}s`,
                  "--p": `${(i / 10) * 100}%`,
                  "--from": up ? "-95%" : "95%",
                  "--over": up ? "5%" : "-5%",
                }}
              >
                {ch}
              </span>
            );
          })}
        </span>
        <span
          className="pointer-events-none absolute inset-0 z-20 text-white"
          style={{ maskImage: SHEEN, WebkitMaskImage: SHEEN, textShadow: "0 0 24px rgba(196,163,255,.9)" }}
          aria-hidden="true"
        >
          ESPLENDIDEZ
        </span>
      </h1>
      <div className="hz-rise mt-3 flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.28em] text-zinc-400 sm:text-xs" style={{ animationDelay: "1.4s" }} aria-hidden="true">
        <span>Est. 2011 · RIST</span>
        <span className="relative h-px flex-1 bg-gradient-to-r from-[#9BB4FF]/70 via-[#C4A3FF]/70 to-[#F2A6D0]/70">
          <span className="hz-spark absolute -top-[3px] h-[7px] w-16 rounded-full" style={{ background: "radial-gradient(closest-side,#fff,rgba(196,163,255,.65) 50%,transparent)" }} />
        </span>
        <span className="text-zinc-200">USTM &apos;27</span>
      </div>
      <p className="hz-hint hz-rise mt-2 text-[10px] uppercase tracking-[0.25em] text-zinc-500" style={{ animationDelay: "1.8s" }} aria-hidden="true">Tap the letters</p>
    </div>
  );
}

export default function Hero({ videoSrc, tagline, logo, words = [], paused = false, onTeaser }) {
  const secRef = useRef(null), gridRef = useRef(null), tilt = useRef(null), camWrap = useRef(null);
  const heroPtrRef = useRef({ nx: 0, ny: 0 });
  const vref = useRef(null), bar = useRef(null), time = useRef(null);
  const userPaused = useRef(false);
  const userMuted = useRef(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [fail, setFail] = useState(false);
  const [inView, setInView] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [flashKey, setFlashKey] = useState(false);
  const [daysLeft] = useState(() => Math.max(0, Math.ceil((FEST_START.getTime() - Date.now()) / 86400000)));
  const isLg = useMedia("(min-width:1024px)");
  const lite = detectLowEnd();
  const slowConn = shouldAvoidMediaPreload();
  const showAmbient = !lite && isLg;
  const off = !inView || paused;

  useEffect(() => {
    const old = document.getElementById("hz-style"); if (old) old.remove();
    const old2 = document.getElementById("hz-style-v2"); if (old2) old2.remove();
    if (document.getElementById("hz-style-cam")) return;
    const s = document.createElement("style"); s.id = "hz-style-cam"; s.textContent = CSS; document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 });
    io.observe(secRef.current);
    return () => io.disconnect();
  }, []);

  /* Scroll-linked camera viewfinder scale & subtle parallax depth (disabled on low-end devices) */
  useEffect(() => {
    if (lite) return undefined;
    let raf;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = secRef.current; if (!el || !camWrap.current) return;
        const p = Math.min(1, Math.max(0, window.scrollY / (el.offsetHeight * 0.85)));
        camWrap.current.style.transform = `translate3d(0, ${-p * 18}px, 0) scale(${1 - p * 0.035})`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [lite]);

  /* Play directly once Preloader opens — stays playing while scrolling until timeline completes */
  useEffect(() => {
    const v = vref.current; if (!v) return undefined;
    if (paused) { v.pause(); return undefined; }
    if (userPaused.current) return undefined;

    let active = true;
    const detach = () => {
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    };
    const unlock = () => {
      detach();
      if (!active || userPaused.current || userMuted.current || !vref.current) return;
      const vid = vref.current;
      vid.muted = false;
      vid.volume = 1;
      const up = vid.play();
      if (up !== undefined) {
        up.then(() => {
          setMuted(false);
          setPlaying(true);
        }).catch(() => {
          vid.muted = true;
          setMuted(true);
          vid.play().catch(() => {});
        });
      }
    };

    v.muted = userMuted.current;
    v.volume = 1;
    const p = v.play();
    if (p !== undefined) {
      p.then(() => {
        if (!active) return;
        setMuted(v.muted);
        setPlaying(true);
      }).catch(() => {
        if (!active) return;
        v.muted = true;
        setMuted(true);
        v.play().catch(() => {});
        // Only unlock sound on real completed tap/click or key press (never touch-scroll pointerdown)
        window.addEventListener("click", unlock, { passive: true });
        window.addEventListener("keydown", unlock, { passive: true });
      });
    }
    return () => {
      active = false;
      detach();
    };
  }, [paused]);

  const shutterClick = () => {
    setFlashKey(true);
    setTimeout(() => setFlashKey(false), 240);
  };

  const toggle = () => {
    const v = vref.current; if (!v) return;
    shutterClick();
    if (v.paused) { userPaused.current = false; v.play().catch(() => {}); }
    else { userPaused.current = true; v.pause(); }
  };

  const mute = (e) => {
    e?.stopPropagation();
    const v = vref.current; if (!v) return;
    const next = !v.muted; v.muted = next;
    userMuted.current = next;
    if (!next) { v.volume = 1; if (v.paused && !userPaused.current) v.play().catch(() => {}); }
    setMuted(next);
  };

  const skipBy = (delta) => {
    const v = vref.current; if (!v || !v.duration) return;
    v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + delta));
    onTime();
  };

  const onTime = () => {
    const v = vref.current; if (!v || !v.duration || !bar.current) return;
    bar.current.style.transform = `scaleX(${Math.min(1, v.currentTime / v.duration)})`;
    if (time.current) time.current.textContent = `${fmt(v.currentTime)} / ${fmt(v.duration)}`;
  };

  const seek = (e) => {
    e.stopPropagation();
    const v = vref.current; if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * v.duration;
    onTime();
  };

  const onMove = (e) => {
    if (secRef.current) {
      const sr = secRef.current.getBoundingClientRect();
      const px = e.clientX - sr.left;
      const py = e.clientY - sr.top;
      heroPtrRef.current.nx = Math.max(-1, Math.min(1, (px / (sr.width || 1) - 0.5) * 2));
      heroPtrRef.current.ny = Math.max(-1, Math.min(1, (py / (sr.height || 1) - 0.5) * 2));
      if (!lite && gridRef.current) {
        gridRef.current.style.setProperty("--gx", `${px}px`);
        gridRef.current.style.setProperty("--gy", `${py}px`);
      }
    }
    if (lite || e.pointerType !== "mouse" || !tilt.current) return;
    const r = tilt.current.getBoundingClientRect();
    tilt.current.style.setProperty("--ry", `${((e.clientX - (r.left + r.width / 2)) / window.innerWidth) * 6}deg`);
    tilt.current.style.setProperty("--rx", `${-((e.clientY - (r.top + r.height / 2)) / window.innerHeight) * 6}deg`);
  };
  const onLeave = () => {
    heroPtrRef.current.nx = 0;
    heroPtrRef.current.ny = 0;
    if (tilt.current) {
      tilt.current.style.setProperty("--rx", "0deg");
      tilt.current.style.setProperty("--ry", "0deg");
    }
  };

  const ticker = words.length ? [0, 1, 2, 3].flatMap((k) => words.map((w, i) => ({ w, k: `${k}-${i}`, g: (i + k) % 3 === 0 }))) : [];
  const grid = "radial-gradient(280px circle at var(--gx,50%) var(--gy,30%),black,transparent 70%)";

  return (
    <section id="home" ref={secRef} data-off={off || undefined} onPointerMove={onMove} onPointerLeave={onLeave} className="relative isolate overflow-hidden pb-12 pt-24 lg:pb-16 lg:pt-32">
      {/* Backdrop: Live scaled Ambient video glow, fine grid, stage beams, and drifting petals (transparent bottom reveals GSAP SkyStage) */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ maskImage: "linear-gradient(to bottom,black 62%,transparent)", WebkitMaskImage: "linear-gradient(to bottom,black 62%,transparent)" }} aria-hidden="true">
        {!fail && showAmbient && <Ambient videoRef={vref} active={!off} ms={140} />}
        <div className="absolute inset-0 bg-gradient-to-b from-[#070A18]/45 via-[#0B1024]/55 to-transparent" />
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.7) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.7) 1px,transparent 1px)", backgroundSize: "56px 56px", maskImage: "radial-gradient(ellipse at 50% 25%,black,transparent 70%)", WebkitMaskImage: "radial-gradient(ellipse at 50% 25%,black,transparent 70%)" }} />
        {!lite && <div ref={gridRef} className="absolute inset-0 opacity-70" style={{ backgroundImage: "linear-gradient(rgba(155,180,255,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(155,180,255,.55) 1px,transparent 1px)", backgroundSize: "56px 56px", maskImage: grid, WebkitMaskImage: grid }} />}
        {!lite && <div className="hz-beam absolute -top-6 left-[18%] h-[70%] w-48 bg-gradient-to-b from-white/12 to-transparent" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} />}
        {!lite && <div className="hz-beam absolute -top-6 right-[16%] h-[70%] w-48 bg-gradient-to-b from-[#6D3DF2]/22 to-transparent [animation-direction:alternate-reverse]" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} />}
        <FloatingPetals className="opacity-70" />
      </div>

      <div className="mx-auto grid max-w-6xl gap-y-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-x-8">
        {/* 1. Header Strip + Title */}
        <div className="lg:col-span-12">
          <div className="flex flex-wrap items-center gap-4">
            <div className="hz-rise empty:hidden" style={{ animationDelay: ".05s" }}>{logo}</div>
            <div className="hz-rise rounded-full bg-gradient-to-r from-[#6D3DF2] via-[#C4A3FF] to-[#FF6B2B] p-px" style={{ animationDelay: ".1s" }}>
              <p className="flex items-center gap-2 rounded-full bg-[#0B1024]/92 px-4 py-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-white sm:px-6 sm:text-xs sm:tracking-[0.18em]">
                <Flame size={14} className="shrink-0 text-[#FF8E42]" />
                {tagline}
              </p>
            </div>
            <div
              className="hz-rise inline-flex items-center gap-2 rounded-full border border-[#C4A3FF]/25 bg-[#121A36]/75 px-4 py-2 text-[11px] text-zinc-200"
              style={{ animationDelay: ".16s", fontFamily: "var(--ez-font-mono)" }}
            >
              <CalendarDays size={13} className="text-[#FF8E42]" />
              <span>21–23 Jan 2027{daysLeft > 0 ? ` · ${daysLeft}d left` : ""}</span>
            </div>
          </div>

          <Title off={off} lite={lite} />
        </div>

        {/* 2. Interactive Three.js 3D Glass-Card Hero + Bespoke Rangefinder Camera */}
        <div className="hz-rise relative z-10 mb-6 min-w-0 lg:col-span-7 lg:col-start-6 lg:row-start-2 lg:-mt-2" style={{ animationDelay: ".28s" }}>
          {/* Real Three.js 3D Frosted Glass Card & Phoenix Crystal responding to cursor movement (zero WebGL on lite phones) */}
          {!lite ? (
            <Suspense fallback={null}>
              <LazyHeroGlass3D
                pointerRef={heroPtrRef}
                paused={off}
                className="pointer-events-none absolute -inset-x-4 -inset-y-6 -z-10 hidden sm:block"
              />
            </Suspense>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 -z-10 rounded-3xl border border-[#C4A3FF]/20 bg-[#121A36]/60"
            />
          )}
          <div ref={camWrap} className="will-change-transform">
            <div ref={tilt} className="relative transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: "perspective(1100px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))" }}>
              {/* Ambient aura behind camera */}
              <div className="hz-pulse pointer-events-none absolute -inset-6 sm:-inset-8" style={{ background: "radial-gradient(60% 60% at 50% 50%,rgba(109,61,242,.35),rgba(255,107,43,.12) 55%,transparent 74%)" }} aria-hidden="true" />

              {/* Mono cue pointing to camera controls */}
              <div className="pointer-events-none mb-2 flex items-center justify-between px-4" aria-hidden="true">
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#C4A3FF]/85" style={{ fontFamily: "var(--ez-font-mono)" }}>
                  Live Capture · Cursor 3D Glass Stage →
                </span>
              </div>

              {/* Camera Top Plate Hardware (Dials, Hot Shoe, Glowing Shutter Release) */}
              <div className="relative mx-auto flex h-7 w-[92%] items-end justify-between px-3 sm:px-5" aria-hidden="true">
                <div className="flex items-end gap-2">
                  <div className="hz-dial h-5 w-10 rounded-t-md border border-b-0 border-[#C4A3FF]/50 shadow-inner" />
                </div>
                <div className="flex flex-col items-center">
                  <div className="flex gap-1 rounded-t-md border border-b-0 border-white/25 bg-[#191628] px-3 py-1">
                    {Array.from({ length: 6 }).map((_, idx) => <span key={idx} className="h-1 w-1 rounded-full bg-[#C4A3FF]/75" />)}
                  </div>
                </div>
                <div className="flex items-end gap-3">
                  <div className="hz-dial h-6 w-14 rounded-t-md border border-b-0 border-[#C4A3FF]/55" />
                  <div className="h-4 w-9 rounded-t-md border border-b-0 border-white/25 bg-[#1A162B]" />
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label="Camera shutter play/pause"
                    className="pointer-events-auto h-3 w-7 cursor-pointer rounded-t-full border border-[#F2A6D0]/80 bg-gradient-to-t from-[#9333EA] to-[#F43F5E] shadow-[0_0_16px_rgba(244,63,94,0.65)] transition active:translate-y-0.5"
                  />
                </div>
              </div>

              {/* Main Glassmorphic Camera Body Shell */}
              <div className="relative rounded-[1.7rem] border-2 border-[#E9D5FF]/35 bg-gradient-to-b from-[#17132A]/95 via-[#0E0B1A]/95 to-[#0A0812]/95 p-2.5 shadow-[0_28px_80px_-16px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-xl sm:p-3.5">
                {/* Strap D-ring lugs */}
                <span className="pointer-events-none absolute -left-2 top-10 h-5 w-2 rounded-l-full border-2 border-r-0 border-[#C4A3FF]/45 sm:-left-2.5 sm:top-12 sm:h-6 sm:w-2.5" aria-hidden="true" />
                <span className="pointer-events-none absolute -right-2 top-10 h-5 w-2 rounded-r-full border-2 border-l-0 border-[#C4A3FF]/45 sm:-right-2.5 sm:top-12 sm:h-6 sm:w-2.5" aria-hidden="true" />

                {/* Top accent trim with Optical Viewfinder Port */}
                <div className="mb-2 flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <div className="grid h-7 w-7 place-items-center rounded-full border border-[#C4A3FF]/45 bg-[#06060B] shadow-inner sm:h-8 sm:w-8" aria-hidden="true">
                      <div className="h-3.5 w-3.5 rounded-sm border border-[#9BB4FF]/60 bg-gradient-to-br from-[#2E1F5E] to-[#07070D]" />
                    </div>
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#D8B4FE]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      EZ-RF &apos;27 · CAM
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pr-14 sm:pr-16">
                    <span className="hz-dial h-3 w-10 rounded border border-white/25 sm:w-12" aria-hidden="true" />
                    <span className={`h-2 w-2 rounded-full ${playing ? "hz-rec bg-rose-400 shadow-[0_0_8px_#fb7185]" : "bg-zinc-600"}`} aria-hidden="true" />
                  </div>
                </div>

                {/* Camera Controls + Center LCD Viewfinder */}
                <div className="grid grid-cols-[1fr_auto] gap-2.5 sm:grid-cols-[4.8rem_minmax(0,1fr)_4.8rem] sm:items-center sm:gap-3">
                  {/* Left Tactile Camera Function Stack */}
                  <div className="order-2 flex items-stretch justify-between gap-1.5 sm:order-1 sm:flex-col sm:gap-2">
                    <button
                      type="button"
                      onClick={toggle}
                      className="ez-btn flex flex-1 flex-col items-center justify-center rounded-xl border border-[#C4A3FF]/25 bg-[#121A36]/75 px-2 py-2 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-md hover:border-[#C4A3FF] hover:bg-[#1E1738] sm:flex-none"
                    >
                      <Camera size={12} className="mb-0.5 text-[#C4A3FF]" />
                      {playing ? "PAUSE" : "CAPTURE"}
                    </button>
                    <button
                      type="button"
                      onClick={mute}
                      className={`ez-btn flex flex-1 flex-col items-center justify-center rounded-xl border px-2 py-2 text-[9px] font-bold uppercase tracking-wider backdrop-blur-md sm:flex-none ${
                        muted
                          ? "border-[#FF6B2B]/70 bg-[#2E1818]/90 text-[#FED7AA]"
                          : "border-[#C4A3FF]/25 bg-[#121A36]/75 text-white hover:border-[#C4A3FF]"
                      }`}
                    >
                      {muted ? <VolumeX size={12} className="mb-0.5 text-[#FF8E42]" /> : <Volume2 size={12} className="mb-0.5 text-[#9BB4FF]" />}
                      {muted ? "UNMUTE" : "SOUND"}
                    </button>
                    {onTeaser && (
                      <button
                        type="button"
                        onClick={onTeaser}
                        className="ez-btn flex flex-1 flex-col items-center justify-center rounded-xl border border-[#C4A3FF]/25 bg-[#121A36]/75 px-2 py-2 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-md hover:border-[#FF8E42] hover:bg-[#1E1738] sm:flex-none"
                      >
                        <Maximize2 size={11} className="mb-0.5 text-[#FF8E42]" />
                        THEATER
                      </button>
                    )}
                  </div>

                  {/* Center LCD Viewfinder Screen Housing Video */}
                  <div className="order-1 col-span-2 sm:order-2 sm:col-span-1">
                    <div className="relative overflow-hidden rounded-xl border-2 border-[#C4A3FF]/45 bg-[#050509] shadow-[inset_0_2px_12px_rgba(0,0,0,0.9)]" style={{ aspectRatio: VIDEO_RATIO }}>
                      {!fail ? (
                        <video
                          ref={vref}
                          src={videoSrc}
                          loop
                          playsInline
                          preload={slowConn ? "metadata" : "auto"}
                          disablePictureInPicture
                          onClick={toggle}
                          onError={() => setFail(true)}
                          onLoadedMetadata={onTime}
                          onWaiting={() => setBuffering(true)}
                          onCanPlay={() => setBuffering(false)}
                          onPlaying={() => { setBuffering(false); setPlaying(true); }}
                          onPlay={() => setPlaying(true)}
                          onPause={() => setPlaying(false)}
                          onVolumeChange={() => setMuted(vref.current?.muted ?? false)}
                          onTimeUpdate={onTime}
                          className="h-full w-full cursor-pointer object-contain [transform:translateZ(0)]"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-sm text-zinc-400">
                          <span className="flex items-center gap-2"><Play size={18} /> Teaser video not found</span>
                        </div>
                      )}

                      {/* Viewfinder corner reticles */}
                      <span className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-white/60" aria-hidden="true" />
                      <span className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-white/60" aria-hidden="true" />
                      <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-white/60" aria-hidden="true" />
                      <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-white/60" aria-hidden="true" />

                      {flashKey && <span className="pointer-events-none absolute inset-0 bg-white/35 transition-opacity" aria-hidden="true" />}

                      <span
                        className="pointer-events-none absolute left-3.5 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm"
                        style={{ fontFamily: "'JetBrains Mono', monospace" }}
                      >
                        <span className="hz-rec h-1.5 w-1.5 rounded-full bg-[#F2A6D0]" />
                        REEL &apos;27
                        {!muted && playing && (
                          <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                            {[0, 0.2, 0.4].map((d) => <span key={d} className="hz-eq" style={{ animationDelay: `${d}s` }} />)}
                          </span>
                        )}
                      </span>

                      {!fail && (!playing || buffering) && (
                        <button
                          type="button"
                          onClick={toggle}
                          aria-label={playing ? "Buffering teaser" : "Play teaser"}
                          className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/30 bg-black/65 text-white backdrop-blur-md transition hover:scale-110"
                        >
                          <Play size={18} className="ml-0.5" />
                        </button>
                      )}

                      {!fail && (
                        <>
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                          <div className="absolute inset-x-3.5 bottom-4 flex items-center justify-between gap-2">
                            <span ref={time} className="text-[10px] tabular-nums text-zinc-200" style={{ fontFamily: "'JetBrains Mono', monospace" }}>0:00 / 0:00</span>
                            {muted && (
                              <button
                                type="button"
                                onClick={mute}
                                className="hz-sound-pill inline-flex items-center gap-1 rounded-full border border-[#C4A3FF]/60 bg-[#1B1330]/90 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#E7D4FF]"
                              >
                                <VolumeX size={10} /> Tap for sound
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={seek}
                            aria-label="Seek teaser video"
                            className="group absolute inset-x-3.5 bottom-1.5 h-3 cursor-pointer text-left"
                          >
                            <span className="block h-[3px] w-full overflow-hidden rounded-full bg-white/20 transition-all group-hover:h-[4px]">
                              <span
                                ref={bar}
                                className="block h-full w-full origin-left rounded-full bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0]"
                                style={{ transform: "scaleX(0)" }}
                              />
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Tactile 4-Way D-Pad Control Wheel */}
                  <div className="order-3 flex flex-col items-center justify-center gap-1 sm:gap-2">
                    <div className="relative grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-white/[0.06] shadow-inner backdrop-blur-md sm:h-16 sm:w-16">
                      <button type="button" onClick={onTeaser} aria-label="Expand video" className="absolute top-0.5 text-zinc-300 hover:text-white sm:top-1">
                        <ChevronUp size={11} />
                      </button>
                      <button type="button" onClick={mute} aria-label="Toggle mute" className="absolute bottom-0.5 text-zinc-300 hover:text-white sm:bottom-1">
                        <ChevronDown size={11} />
                      </button>
                      <button type="button" onClick={() => skipBy(-5)} aria-label="Rewind 5 seconds" className="absolute left-0.5 text-zinc-300 hover:text-white sm:left-1">
                        <ChevronLeft size={11} />
                      </button>
                      <button type="button" onClick={() => skipBy(5)} aria-label="Forward 5 seconds" className="absolute right-0.5 text-zinc-300 hover:text-white sm:right-1">
                        <ChevronRight size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={toggle}
                        aria-label={playing ? "Pause" : "Play"}
                        className="grid h-5 w-5 place-items-center rounded-full border border-[#C4A3FF]/50 bg-[#251C42] text-white hover:bg-[#36295e] sm:h-6 sm:w-6"
                      >
                        {playing ? <Pause size={9} /> : <Play size={9} className="ml-0.5" />}
                      </button>
                    </div>
                    <span className="hidden text-[8px] uppercase tracking-[0.2em] text-zinc-400 sm:block" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      ±5s · MENU
                    </span>
                  </div>
                </div>
              </div>

              {/* Glossy stage floor reflection beneath camera (desktop high-tier only) */}
              {!fail && showAmbient && <Reflection videoRef={vref} active={!off} ms={140} />}

              {/* Rotating Official Seal tucked cleanly at camera top-right */}
              <div className="absolute -right-1 top-3 z-20 h-16 w-16 sm:-right-5 sm:-top-3 sm:h-24 sm:w-24" aria-hidden="true">
                <div className="absolute inset-1 rounded-full border border-white/15 bg-[#0B0C12]/90" />
                <svg viewBox="0 0 120 120" className="hz-spin absolute inset-0 h-full w-full">
                  <defs><path id="hzring" d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" /></defs>
                  <text fill="rgba(255,255,255,.85)" fontSize="9.5" fontWeight="600"><textPath href="#hzring" textLength="290" lengthAdjust="spacing">ESPLENDIDEZ · USTM · 2027 · ENGINEERING ·</textPath></text>
                </svg>
                <span className="hz-grad absolute inset-0 grid place-items-center text-sm font-extrabold sm:text-xl">&apos;27</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Editorial Intro & 60-30-10 Orange CTAs */}
        <div className="hz-rise relative lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:self-center" style={{ animationDelay: ".38s" }}>
          <PhoenixCrystal size={52} className="mb-2 block opacity-95 sm:mb-4 sm:h-[58px] sm:w-[58px]" />
          <p className="ez-body font-light text-zinc-200">
            The flagship fest of the Engineering Department at USTM, crafted from scratch by its{" "}
            <span className="relative inline-block">
              <span className="hz-grad inline-block whitespace-normal pb-0.5 font-extrabold italic">
                first engineering batch.
              </span>
              <svg viewBox="0 0 220 12" className="pointer-events-none -mt-1 w-full text-[#FF8E42]/80" fill="none" aria-hidden="true">
                <path d="M3 8 C 60 2, 150 2, 217 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
          </p>

          <div className="mt-6 flex items-center gap-4">
            <span className="h-0.5 w-10 shrink-0 rounded-full bg-gradient-to-r from-[#6D3DF2] via-[#C4A3FF] to-[#FF6B2B]" />
            <p className={`ez-label pb-0.5 font-semibold tracking-tight ${fillText}`}>
              Where sport, technology &amp; culture ignite.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row">
            <Mag as="a" href="#events" className={btnGold}>Explore 26 events <ArrowUpRight size={16} /></Mag>
            <Mag as="button" type="button" onClick={onTeaser} className={btnGhost}><Play size={15} /> Theater mode</Mag>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-300">
            <a href="#schedule" className="inline-flex items-center gap-1.5 transition hover:text-white">
              <Lightbulb size={14} className="text-[#FF8E42]" /> View 3-day schedule <ArrowUpRight size={13} />
            </a>
            <span className="text-xs text-[#C4A3FF]" style={{ fontFamily: "var(--ez-font-mono)" }}>
              26 events open · BGMI, ML &amp; RC24 free
            </span>
          </div>

          <dl className="mt-8 grid grid-cols-4 divide-x divide-white/10 rounded-2xl border border-[#C4A3FF]/25 bg-[#0B1024]/75">
            {HERO_STATS.map(([v, l]) => (
              <div key={l} className="px-2 py-4 text-center">
                <dd className={`text-lg font-semibold sm:text-xl ${fillText}`}><Count v={v} /></dd>
                <dt className="text-[11px] text-zinc-400">{l}</dt>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Arenas Ticker */}
      {ticker.length > 0 && (
        <div className="mt-14 overflow-hidden border-y border-white/10 py-4 lg:mt-20" style={{ maskImage: "linear-gradient(90deg,transparent,black 12%,black 88%,transparent)", WebkitMaskImage: "linear-gradient(90deg,transparent,black 12%,black 88%,transparent)" }} aria-hidden="true">
          <div className="hz-marq flex w-max gap-10">
            {ticker.map(({ w, k, g }) => (
              <span key={k} className="flex items-center gap-10 text-3xl font-extrabold uppercase tracking-tight sm:text-5xl">
                <span className={g ? fillText : ""} style={g ? undefined : { WebkitTextStroke: "1px rgba(255,255,255,.3)", color: "transparent" }}>{w}</span>
                <Sparkles size={20} className="text-[#C4A3FF]" />
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
