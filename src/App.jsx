import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Hero from "./Hero";
import SkyStage from "./SkyStage";
import ThemeToggle from "./ThemeToggle";
import FooterStage from "./Footerstage";
import Preloader from "./Preloader";
import Category3DLite from "./Category3DLite";
import { detectLowEnd, shouldAvoidMediaPreload } from "./perf";
import {
  CassetteCard,
  CelestialDial,
  ClassicalPillar,
  CrescentArchDivider,
  FestCrest,
  FloatingPetals,
  PhoenixCrystal,
  PhoenixWingEmblem,
  StarCompass,
} from "./Motifs";

import {
  X, ArrowUpRight, Trophy, Users, Building2, Search,
  Mail, MessageCircle, Menu, Cpu, Gamepad2, Ticket,
  Lightbulb, Mic, Shirt, Car, Swords, Heart, Sparkles, Sunrise, Sun, CloudSun, Sunset, Moon, Dumbbell, Music, Star, Flame,
  Zap, Target, Flag, Medal, Crosshair, Code, Wrench, Bot, BookOpen, Brain, Crown, ArrowUp,
  Calculator, Minus, Plus, Scale, MapPin, Navigation,
} from "lucide-react";

/* ============ CONFIG ============ */
const CONFIG = {
  videoSrc: "/ez-video.mp4",
  artistImage: "/artist.webp",
  signImage: "/stay-tuned-bg.webp",
  logoSrc: "/ez-logo.png",
  registerUrl: "",
  tagline: "Carrying the spirit of 2011 into a new chapter at USTM.",
  waMessage: "Hello! I am reaching out regarding registration and event details for ESPLENDIDEZ '27 at USTM.",
};

const API = import.meta.env.VITE_API_URL || "";

const STATS = [
  { icon: Users, value: "45K+", label: "Visitors" },
  { icon: Trophy, value: "₹3 Lakhs", label: "Overall Prize Pool" },
  { icon: Cpu, value: "26", label: "Open events" },
  { icon: Building2, value: "40+", label: "Universities" },
];

const CATEGORIES = ["All", "Sports", "Esports", "Technical", "Cultural", "Literary"];

const EVENTS = [
  { id: 1, cat: "Sports", name: "Futsal", image: "/events/futsal.webp", badge: "₹100 / player", note: "₹100 / player (5–7 players)", hype: "Fast feet, tight angles, and nonstop turf electricity — claim campus bragging rights under the lights." },
  { id: 4, cat: "Sports", name: "Tug of War", image: "/events/tug-of-war.jpg", badge: "Team entry ₹700", note: "Whole team entry ₹700", hype: "Ten pairs of boots, one rope, zero mercy. Pure grit and team roar decide who owns the field." },
  { id: 5, cat: "Sports", name: "Badminton", image: "/events/badminton.jpg", badge: "Doubles entry ₹400", note: "Doubles entry ₹400", hype: "Razor-sharp drops, smashing rallies, and knockout speed — dominate every corner of the court." },
  { id: 6, cat: "Sports", name: "Volleyball", image: "/events/volleyball.jpg", badge: "Team entry ₹700", note: "Whole team entry ₹700", hype: "Sky-high spikes, clutch digs, and thunderous serves — outplay every college squad in the arena." },
  { id: 8, cat: "Sports", name: "Arm Wrestling", image: "/events/arm-wrestling.jpg", badge: "Entry fee ₹300", note: "Entry fee ₹300", hype: "Lock knuckles, summon raw leverage, and pin your rival in a heartbeat of pure strength." },
  { id: 9, cat: "Sports", name: "Power Lifting", image: "/events/power-lifting.jpg", badge: "Entry fee ₹500", note: "Entry fee ₹500", hype: "Heavy iron, loud chalk claps, and unstoppable lifts — prove who holds the strongest total at USTM." },
  { id: 23, cat: "Sports", name: "Chess", image: "/events/chess.jpg", badge: "Entry fee ₹300", note: "Entry fee ₹300", hype: "Ice-cold strategy under the ticking clock — outthink rivals one calculated move ahead." },
  { id: 10, cat: "Esports", name: "BGMI", image: "/events/bgmi.jpg", badge: "Free · ₹20K Pool", prizePool: "₹20,000 Combined Pool (BGMI + RC24)", note: "No registration fee", hype: "Drop hot, lock down every final zone, and fight with your squad for the ₹20,000 BGMI + RC24 glory." },
  { id: 11, cat: "Esports", name: "Mobile Legends", image: "/events/ml.jpg", badge: "No entry fee", note: "No registration fee", hype: "Five heroes, crisp teamfights, and ruthless lane control — shatter the enemy base to take the crown." },
  { id: 30, cat: "Esports", name: "RC24", image: "/events/rc24.webp", badge: "Free · ₹20K Pool", prizePool: "₹20,000 Combined Pool (BGMI + RC24)", note: "No registration fee", hype: "Skyline sixes, deadly yorkers, and nerve-shredding chases — step onto the pitch for the ₹20,000 BGMI + RC24 pool." },
  { id: 12, cat: "Esports", name: "FIFA", image: "/events/fifa.webp", badge: "Entry fee ₹250", note: "Entry fee ₹250", hype: "Clean skill moves, top-bins curlers, and clutch penalties — command the pitch solo and stun rivals." },
  { id: 24, cat: "Esports", name: "E - Football", image: "/events/efootball.webp", badge: "Entry fee ₹250", note: "Entry fee ₹250", hype: "Lightning counters, pinpoint through-balls, and 1v1 mastery — silence the bracket one goal at a time." },
  { id: 13, cat: "Technical", name: "Hackathon", image: "/events/coding.webp", badge: "Entry fee ₹300", note: "Team up to 4 · ₹300", hype: "Rapid prototyping, clean algorithms, and sharp problem-solving — outbuild the field and top the board." },
  { id: 25, cat: "Technical", name: "Build-o-mania", image: "/events/build-o-mania.webp", badge: "Team fee ₹300", note: "Team fee ₹300", hype: "Think wild, prototype fast, and engineer something unforgettable right under the pressure clock." },
  { id: 26, cat: "Technical", name: "Ideathon", image: "/events/ideathon.webp", badge: "Team fee ₹400", note: "Team fee ₹400", hype: "Pitch bold ideas built for the real world — turn spark-of-genius concepts into standout ventures." },
  { id: 27, cat: "Technical", name: "Circuit Building", image: "/events/circuit-building.webp", badge: "Team fee ₹350", note: "Team fee ₹350", hype: "Trace faults at speed, solder with precision, and bring complex circuits roaring back to life." },
  { id: 31, cat: "Technical", name: "Robo Soccer", image: "/events/robot-war.webp", badge: "Team fee ₹400", note: "Team fee ₹400 (max 4 members)", hype: "Tight wheel control, custom drive trains, and robotic strikes — engineer your bot to own the soccer arena." },
  { id: 32, cat: "Technical", name: "Robo Sumo", image: "/events/robot-war.webp", badge: "Team fee ₹400", note: "Team fee ₹400 (max 4 members)", hype: "High-torque motors, wedge armor, and ring domination — push rival bots out to claim the dohyo crown." },
  { id: 33, cat: "Technical", name: "LFR", image: "/events/robot-war.webp", badge: "Team fee ₹400", note: "Team fee ₹400 (max 4 members)", hype: "Calibrated IR arrays, PID precision, and blistering lap speeds along the autonomous line-follower track." },
  { id: 16, cat: "Literary", name: "Debate", image: "/events/debate.webp", badge: "Entry fee ₹300", note: "Entry fee ₹300", hype: "Razor wit, fearless rebuttals, and commanding presence — own the floor argument by argument." },
  { id: 17, cat: "Literary", name: "Quiz", image: "/events/quiz.webp", badge: "Entry fee ₹350", note: "Entry fee ₹350", hype: "Rapid-fire twists across tech, pop culture, and world lore — hit the buzzer first and steal the round." },
  { id: 18, cat: "Cultural", name: "Dance Competition", image: "/events/dance.webp", badge: "Solo ₹400 · Group ₹600", note: "Solo ₹400 · Group ₹600", hype: "Electrifying choreography, thunderous drops, and mainstage energy that pulls the whole campus out of their seats." },
  { id: 19, cat: "Cultural", name: "Singing Competition", image: "/events/singing.webp", badge: "Entry fee ₹300", note: "Entry fee ₹300", hype: "One mic, roaring acoustics, and soul-stirring vocals — own the spotlight and echo across USTM." },
  { id: 20, cat: "Cultural", name: "Fashion Show", image: "/events/fashion-show.webp", badge: "Entry fee ₹500", note: "Entry fee ₹500", hype: "Bold silhouettes, fearless runway walks, and pure charisma under blinding fest spotlights." },
  { id: 21, cat: "Cultural", name: "Cosplay", image: "/events/cosplay.webp", badge: "Entry fee ₹400", note: "Entry fee ₹400", hype: "Step out of the screen and into legend — craft, embody, and stun the crowd as your iconic hero." },
  { id: 28, cat: "Cultural", name: "Golden Night", image: "/events/golden-night.webp", badge: "Single ₹150 · Double ₹200", note: "Entry pass: Single ₹150, Double ₹200", hype: "Lights low, bass thumping, and campus euphoria at full volume — the flagship fest night nobody misses." },
];

const SCHEDULE = [
  {
    day: "Day 1", theme: "Opening", items: [
      ["Morning", "Opening Ceremony & Check-in", Sparkles, true], ["Forenoon", "Chess & Hackathon rounds", Code],
      ["Afternoon", "BGMI · Mobile Legends · RC24 · FIFA", Gamepad2],
      ["Evening", "Robo Soccer · Robo Sumo · LFR · Build-o-mania · Circuit Building", Cpu], ["Evening", "Singing · Fashion selection", Mic],
      ["Night", "The Golden Night", Star, true], ["Night", "Influencer talk", Users]]
  },
  {
    day: "Day 2", theme: "Finals and performances", items: [
      ["Morning", "BGMI · ML · E-Football finals", Gamepad2], ["Forenoon", "Ideathon · Debate · Quiz", Brain],
      ["Afternoon", "Futsal · Tug of War · Badminton · Volleyball finals", Dumbbell], ["Afternoon", "Car showcase", Car],
      ["Evening", "Dance · Cosplay", Music], ["Evening", "Local band", Mic],
      ["Night", "DJ night", Music, true]]
  },
  {
    day: "Day 3", theme: "Closing", items: [
      ["Morning", "Arm Wrestling · Power Lifting", Dumbbell], ["Forenoon", "Blood donation", Heart],
      ["Afternoon", "Fashion show final · Cultural showdown", Shirt],
      ["Evening", "Prize distribution", Trophy, true], ["Night", "Main artist show", Star, "headliner"]]
  },
];
const SLOTS = { Morning: [Sunrise, "#8FD3FF"], Forenoon: [Sun, "#9BB4FF"], Afternoon: [CloudSun, "#B4A4FF"], Evening: [Sunset, "#E39AD0"], Night: [Moon, "#9A7CFF"] };

const COORDINATORS = [
  { name: "David Momin", role: "Event Head", email: "", insta: "", phone: "919954798642" },
  { name: "Meghna Choudhury", role: "Event Head", email: "", insta: "", phone: "919395046265" },
  { name: "Akash Pratim Nath", role: "Overall Coordinator", email: "", insta: "", phone: "917577040546" },
];
const OFFICIAL = { email: "esplendidez27@gmail.com", insta: "esplendidez_27" };

const NAV = ["Home", "Events", "Schedule", "About", "Partners", "Contact"];
const waLink = (p) => `https://wa.me/${p}?text=${encodeURIComponent(CONFIG.waMessage)}`;
const regProps = CONFIG.registerUrl ? { href: CONFIG.registerUrl, target: "_blank", rel: "noreferrer" } : { href: "#events" };

/* ============ Style tokens (60% Dusk · 30% Violet · 10% Orange) ============ */
const silver = "bg-gradient-to-r from-white via-[#F1EEFF] to-[#C4A3FF] bg-clip-text text-transparent";
const card = "ez-glass rounded-2xl transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#C4A3FF]/50 hover:bg-[#131C3F]/80";
const btnGold = "ez-btn ez-btn-cta inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm";
const btnGhost = "ez-btn ez-btn-violet inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm";

const Instagram = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

function useOffscreenPause(ref) {
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { el.dataset.off = e.isIntersecting ? "0" : "1"; }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
}

function CountUp({ value }) {
  const ref = useRef(null);
  const [txt, setTxt] = useState(value);
  useEffect(() => {
    const m = String(value).match(/^(\D*)([\d,]*\.?\d+)(.*)$/);
    if (!m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, pre, num, suf] = m;
    const target = parseFloat(num.replace(/,/g, "")), dec = (num.split(".")[1] || "").length;
    const f = (n) => n.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    setTxt(pre + f(0) + suf);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const step = (t) => { const p = Math.min((t - t0) / 1400, 1); setTxt(pre + f(target * (1 - Math.pow(1 - p, 3))) + suf); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{txt}</span>;
}

function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`rv ${on ? "in" : ""} ${className}`} style={{ "--d": `${delay}s` }}>{children}</div>;
}

function SectionHead({ n, title, sub, scribble }) {
  return (
    <Reveal>
      <div className="relative">
        <span className="pointer-events-none absolute -left-2 -top-10 select-none text-[8rem] font-extrabold leading-none sm:text-[11rem]" style={{ WebkitTextStroke: "1px rgba(255,255,255,0.08)", color: "transparent" }} aria-hidden="true">{n}</span>
        <div className="relative flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h2 className={`text-3xl font-bold tracking-tight sm:text-5xl ${silver}`}>{title}</h2>
          {scribble && (
            <span className="ez-label text-[#C4A3FF]/90" style={{ fontFamily: "var(--ez-font-mono)" }}>
              {scribble}
            </span>
          )}
        </div>
        <span className="relative mt-4 block h-px w-24 bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-transparent shadow-[0_0_12px_rgba(196,163,255,0.8)]" aria-hidden="true" />
        {sub && <p className="relative mt-4 max-w-xl text-zinc-300">{sub}</p>}
      </div>
    </Reveal>
  );
}

function SectionGlow({ c1 = "155,180,255", c2 = "242,166,208", side = "left" }) {
  const other = side === "left" ? "right" : "left";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]" />
      <div className="absolute -top-24 h-[28rem] w-[28rem] rounded-full" style={{ [side]: "-9rem", background: `radial-gradient(closest-side, rgba(${c1},0.10), transparent)` }} />
      <div className="absolute bottom-0 h-[24rem] w-[24rem] rounded-full" style={{ [other]: "-7rem", background: `radial-gradient(closest-side, rgba(${c2},0.07), transparent)` }} />
    </div>
  );
}

function FloatIcons({ items, show = "block" }) {
  return items.map(({ Icon, pos, depth = 20, size = 18, dur = 7, del = 0 }, i) => (
    <div key={i} aria-hidden="true" className={`pointer-events-none absolute z-[5] transition-transform duration-700 ease-out ${show} ${pos}`}
      style={{ transform: `translate3d(calc(var(--mx,0)*${depth}px),calc(var(--my,0)*${depth}px),0)` }}>
      <span className="float grid h-10 w-10 place-items-center rounded-2xl border border-white/15 bg-white/[0.06] text-[#C4A3FF] shadow-lg shadow-black/30 sm:h-12 sm:w-12" style={{ "--dur": `${dur}s`, "--del": `${del}s` }}>
        <Icon size={size} />
      </span>
    </div>
  ));
}

const STAGE_MOODS = [
  { id: "violet", label: "Violet Pulse", c1: "#9BB4FF", c2: "#C4A3FF", c3: "#F2A6D0", beam: "rgba(196,163,255,0.28)" },
  { id: "ice", label: "Cyber Ice", c1: "#67E8F9", c2: "#60A5FA", c3: "#A78BFA", beam: "rgba(103,232,249,0.26)" },
  { id: "rose", label: "Rose Encore", c1: "#FB7185", c2: "#E879F9", c3: "#FDE68A", beam: "rgba(251,113,133,0.26)" },
];

const HEADLINER_EQ = [38, 72, 55, 92, 64, 86, 48, 95, 60, 78, 44, 68];

function Headliner() {
  const [bad, setBad] = useState(false);
  const [moodIdx, setMoodIdx] = useState(0);
  const [hype, setHype] = useState(127);
  const [surge, setSurge] = useState(false);
  const mood = STAGE_MOODS[moodIdx];

  const dropHype = () => {
    setHype((h) => h + 1);
    setSurge(true);
    setTimeout(() => setSurge(false), 500);
  };

  return (
    <div
      className="rounded-3xl p-px transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:col-span-2"
      style={{
        background: `linear-gradient(125deg, ${mood.c1}, ${mood.c2}, ${mood.c3})`,
        boxShadow: `0 24px 70px -22px ${mood.beam}`,
      }}
    >
      <div className="relative min-h-[22rem] overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#090A10]/95 backdrop-blur-2xl">
        {!bad && <img src={CONFIG.artistImage} alt="" onError={() => setBad(true)} className="absolute inset-0 h-full w-full object-cover opacity-55 transition-opacity duration-700" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080D] via-[#0B0C14]/70 to-[#0B0C14]/25" />
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            background: `radial-gradient(circle at 75% 22%, ${mood.beam}, transparent 58%)`,
            opacity: surge ? 1 : 0.72,
          }}
        />
        <div className="beam absolute -top-8 left-[14%] h-[135%] w-48 blur-md transition-colors duration-700" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)", background: `linear-gradient(to bottom, ${mood.c1}40, transparent)` }} aria-hidden="true" />
        <div className="beam absolute -top-8 right-[12%] h-[135%] w-52 blur-md [animation-direction:alternate-reverse] transition-colors duration-700" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)", background: `linear-gradient(to bottom, ${mood.c3}42, transparent)` }} aria-hidden="true" />

        <div className="relative flex min-h-[22rem] flex-col justify-between gap-6 p-4 sm:p-6 lg:p-8">
          {/* Top interactive mood & acoustic meter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                <Star size={12} style={{ color: mood.c3 }} /> Headliner Finale
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur-md">
                <Moon size={12} style={{ color: mood.c1 }} /> Day 3 · Night
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/15 bg-black/45 p-1 backdrop-blur-md" role="group" aria-label="Stage lighting mood">
              {STAGE_MOODS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMoodIdx(idx)}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition duration-300 ${
                    moodIdx === idx ? "bg-white text-[#090A10]" : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Center title + live audio equalizer spectrum */}
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: mood.c2, fontFamily: "'JetBrains Mono', monospace" }}>
                MYSTERY REVEAL · USTM MAIN STAGE
              </p>
              <h3
                className="mt-2 bg-clip-text text-4xl font-extrabold leading-[1.06] tracking-tight text-transparent sm:text-6xl"
                style={{ backgroundImage: `linear-gradient(100deg, #fff 0%, ${mood.c1} 35%, ${mood.c2} 68%, ${mood.c3} 100%)` }}
              >
                Main Artist Show
              </h3>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-200 sm:text-base">
                The closing night headline act drops soon. Tap stage lights above or send crowd hype while we count down to the reveal on <span className="font-semibold text-white">@esplendidez_27</span>.
              </p>
            </div>

            {/* Interactive Soundwave & Lightstick Hype Capsule */}
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-white/15 bg-black/45 p-4 backdrop-blur-xl sm:min-w-[14.5rem]">
              <div className="flex h-10 w-full items-end justify-between gap-1" aria-hidden="true">
                {HEADLINER_EQ.map((h, i) => (
                  <span
                    key={i}
                    className="eq flex-1 rounded-full transition-all duration-300"
                    style={{
                      height: `${surge ? Math.min(100, h + 18) : h}%`,
                      background: `linear-gradient(to top, ${mood.c1}, ${mood.c2}, ${mood.c3})`,
                      animationDelay: `${i * 0.11}s`,
                    }}
                  />
                ))}
              </div>
              <div className="flex w-full items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={dropHype}
                  className={`ez-btn ${surge ? "ez-btn-success" : "ez-btn-cta"} inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold`}
                >
                  <Flame size={13} /> {surge ? `✓ Hype Dropped (${hype})` : `Drop Hype (${hype})`}
                </button>
                <a
                  href={`https://instagram.com/${OFFICIAL.insta}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-zinc-200 underline decoration-white/30 underline-offset-4 hover:text-white"
                >
                  Reveal →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const TICKER = ["Stay tuned", "Follow for updates", "Esplendidez '27", "Department of Engineering & Technology - USTM"];
function UpdatesSign() {
  const [lit, setLit] = useState(false);
  const [bad, setBad] = useState(false);
  const root = useRef(null);
  useOffscreenPause(root);
  const COLORS = ["#9BB4FF", "#C4A3FF", "#F2A6D0"];
  const row = (n, off = 0) => Array.from({ length: n }, (_, i) => (
    <span key={i} className="bulb" style={{ "--c": COLORS[(i + off) % 3], animationDelay: `${(i % 6) * 0.25}s` }} />
  ));
  return (
    <div ref={root} className={`rounded-[2rem] transition-shadow duration-500 ${lit ? "shadow-[0_0_90px_-12px_rgba(164,150,255,0.6)]" : ""}`}>
      <div className="stub-notch rounded-[2rem] bg-gradient-to-br from-[#9BB4FF]/60 via-white/10 to-[#F2A6D0]/50 p-px">
        <div className={`${lit ? "lit " : ""}relative overflow-hidden rounded-[calc(2rem-1px)] bg-[#0B0C12] px-6 py-16 text-center sm:px-16 sm:py-20`}>
          {!bad && <img src={CONFIG.signImage} alt="" onError={() => setBad(true)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${lit ? "opacity-60" : "opacity-35"}`} />}
          <div className="absolute inset-0 bg-gradient-to-br from-[#12152B]/85 via-[#0C0E14]/75 to-[#1B1228]/85" />
          <div className={`absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(164,150,255,0.22),transparent_62%)] transition-opacity duration-700 ${lit ? "opacity-100" : "opacity-40"}`} />
          <div className="beam absolute -top-10 left-[12%] h-[140%] w-48 bg-gradient-to-b from-white/10 to-transparent blur-md" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
          <div className="beam absolute -top-10 right-[12%] h-[140%] w-48 bg-gradient-to-b from-[#F2A6D0]/15 to-transparent blur-md [animation-direction:alternate-reverse]" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
          <div className="pointer-events-none absolute inset-3 rounded-[calc(2rem-12px)] border border-white/10" />

          <div className="absolute inset-x-8 top-5 z-10 flex justify-between" onClick={() => setLit(!lit)} aria-hidden="true">{row(16)}</div>
          <div className="absolute inset-x-8 bottom-5 z-10 flex justify-between" onClick={() => setLit(!lit)} aria-hidden="true">{row(16, 1)}</div>

          <div className="relative z-10">
            <PhoenixWingEmblem className="mx-auto -mb-8 h-20 w-44 opacity-85 sm:-mb-10 sm:h-28 sm:w-64" />
            <div className="-mx-6 overflow-hidden border-y border-white/10 bg-black/30 py-2 text-xs text-zinc-300 sm:-mx-16" aria-hidden="true">
              <div className="marq flex w-max gap-10 whitespace-nowrap">
                {[0, 1, 2, 3].map((k) => TICKER.map((t) => <span key={`${k}-${t}`} className="flex items-center gap-10">{t}<Sparkles size={12} className="text-[#C4A3FF]" /></span>))}
              </div>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setLit(!lit)}
                aria-pressed={lit}
                className={`ez-btn ${lit ? "ez-btn-success" : "ez-btn-violet"} inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold`}
              >
                <Lightbulb size={14} className={lit ? "text-emerald-200" : "text-[#C4A3FF]"} /> {lit ? "✓ Lights on" : "Tap to switch the lights on"}
              </button>
              <span className="ez-label text-[#C4A3FF]/85" style={{ fontFamily: "var(--ez-font-mono)" }}>
                psst — try tapping the bulbs above
              </span>
            </div>
            <h2 className="ez-grad mt-6 text-[clamp(2.4rem,10vw,5.5rem)] font-extrabold leading-none tracking-tight">STAY TUNED!</h2>
            <p className="mx-auto mt-5 max-w-md text-zinc-200">Lineup drops, fixture brackets, and behind-the-scenes clips land on our Instagram first.</p>
            <a href={`https://instagram.com/${OFFICIAL.insta}`} target="_blank" rel="noreferrer" className={`${btnGold} mt-8`}><Instagram size={16} /> Follow @{OFFICIAL.insta}</a>
          </div>
        </div>
      </div>
    </div>
  );
}

function Logo({ className = "h-9", fallback = true }) {
  const [bad, setBad] = useState(false);
  if (bad) return fallback ? (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0] text-sm font-bold text-[#0B0B1A]">EZ</span>
  ) : null;
  return <img src={CONFIG.logoSrc} alt="Esplendidez logo" onError={() => setBad(true)} className={`${className} w-auto shrink-0 object-contain`} />;
}

/* ============ Theater modal with sound ============ */
function TeaserModal({ onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Teaser video">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md" onClick={onClose} />
      <button onClick={onClose} aria-label="Close teaser" className="absolute right-5 top-5 z-10 grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/10"><X size={20} /></button>
      <video src={CONFIG.videoSrc} controls autoPlay playsInline preload="auto" onLoadedMetadata={(e) => { e.currentTarget.volume = 1; }} className="relative max-h-[85vh] w-full max-w-5xl rounded-2xl border border-white/15 bg-black shadow-2xl" />
    </div>
  );
}

/* ============ Events & Live Pricing Helpers ============ */
const CAT = { Sports: ["#9BB4FF", "#C4A3FF"], Esports: ["#F2A6D0", "#C4A3FF"], Technical: ["#8FD3FF", "#9BB4FF"], Cultural: ["#C4A3FF", "#F2A6D0"], Literary: ["#8FD3FF", "#C4A3FF"] };
const CAT_ICON = { Sports: Dumbbell, Esports: Gamepad2, Technical: Cpu, Cultural: Music, Literary: Mic };
const CAT_TAG = { Sports: "Field, court and track", Esports: "Squads, screens and bragging rights", Technical: "Code, circuits and machines", Cultural: "Stage, style and spotlight", Literary: "Words, wit and quick minds" };
const CAT_SUB = {
  Sports: "Turf glory & trophies",
  Esports: "₹20K BGMI + RC24 Pool",
  Technical: "Code, circuits & bots",
  Cultural: "Lights, runway & music",
  Literary: "Fierce wit & buzzers",
};
const EV_ICON = {
  Futsal: Target, "Tug of War": Flag, Badminton: Zap, Volleyball: Medal, "Arm Wrestling": Swords, "Power Lifting": Dumbbell, Chess: Brain,
  BGMI: Crosshair, "Mobile Legends": Swords, RC24: Trophy, FIFA: Gamepad2, "E - Football": Gamepad2,
  Hackathon: Code, "Build-o-mania": Wrench, Ideathon: Lightbulb, "Circuit Building": Cpu, "Robo Soccer": Bot, "Robo Sumo": Swords, LFR: Zap,
  Debate: BookOpen, Quiz: Brain, "Dance Competition": Music, "Singing Competition": Mic, "Fashion Show": Shirt, Cosplay: Crown, "Golden Night": Sparkles,
};
const CAT_LIST = CATEGORIES.slice(1);
const evIcon = (e) => EV_ICON[e.name] || CAT_ICON[e.cat];
const catEvents = (c) => EVENTS.filter((e) => e.cat === c);

function liveFeeLabel(ev, liveMap) {
  const row = liveMap[ev.id];
  if (!row) return ev.note || ev.badge || "Registration open";
  if (!row.enabled) return "Opening soon";
  if (row.fee === 0) return "Free entry (₹0)";
  if (row.group_fee > 0) {
    return row.max_size === 2
      ? `Single ₹${row.fee} · Double ₹${row.group_fee}`
      : `Solo ₹${row.fee} · Group ₹${row.group_fee}`;
  }
  if (row.per_member) return `₹${row.fee} / player`;
  return row.max_size > 1 ? `Team fee ₹${row.fee}` : `Entry ₹${row.fee}`;
}

const RESOLVED_EVENT_SRC = new Map();
const INFLIGHT_EVENT_LOADS = new Map();

function bannerCandidates(image, name) {
  const base = image.replace(/\.[^/.]+$/, "");
  const list = [image];
  for (const ext of [".webp", ".jpg", ".jpeg", ".png"]) {
    const p = base + ext;
    if (!list.includes(p)) list.push(p);
  }
  const slug = `/events/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  if (slug !== base) {
    for (const ext of [".webp", ".jpg", ".jpeg", ".png"]) {
      const p = slug + ext;
      if (!list.includes(p)) list.push(p);
    }
  }
  return list;
}

function probeAndDecodeUrl(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().catch(() => {}).finally(() => resolve(url));
      } else {
        resolve(url);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function preloadEventImage(ev) {
  if (!ev) return Promise.resolve(null);
  if (RESOLVED_EVENT_SRC.has(ev.id)) {
    return Promise.resolve(RESOLVED_EVENT_SRC.get(ev.id));
  }
  if (INFLIGHT_EVENT_LOADS.has(ev.id)) {
    return INFLIGHT_EVENT_LOADS.get(ev.id);
  }
  const p = (async () => {
    const primaryHit = await probeAndDecodeUrl(ev.image);
    if (primaryHit) {
      RESOLVED_EVENT_SRC.set(ev.id, primaryHit);
      return primaryHit;
    }
    RESOLVED_EVENT_SRC.set(ev.id, null);
    return null;
  })().finally(() => {
    INFLIGHT_EVENT_LOADS.delete(ev.id);
  });
  INFLIGHT_EVENT_LOADS.set(ev.id, p);
  return p;
}

function preloadCategoryImages(cat) {
  for (const ev of catEvents(cat)) {
    void preloadEventImage(ev);
  }
}

const LazyCategory3D = lazy(() => import("./Category3D"));

function Arena3DVisual({ cat, c1, c2, pointerRef, paused = false }) {
  const stageRef = useRef(null);
  const lite = detectLowEnd();
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (lite) return undefined;
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setNear(true), 0);
      return () => clearTimeout(timer);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "320px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [lite]);

  const showWebgl = near && !lite;

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-10 right-1 z-0 h-32 w-32 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 sm:bottom-11 sm:right-2 sm:h-40 sm:w-40"
    >
      <Category3DLite
        cat={cat}
        c1={c1}
        c2={c2}
        className={`arena3d-lite h-full w-full drop-shadow-[0_6px_14px_rgba(155,180,255,0.2)] transition-opacity duration-500 ${
          showWebgl && ready ? "opacity-0" : "opacity-70 group-hover:opacity-95"
        }`}
      />
      {showWebgl && (
        <Suspense fallback={null}>
          <LazyCategory3D
            cat={cat}
            c1={c1}
            c2={c2}
            pointerRef={pointerRef}
            paused={paused}
            onReady={handleReady}
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
              ready ? "opacity-85 group-hover:opacity-100" : "opacity-0"
            }`}
          />
        </Suspense>
      )}
    </div>
  );
}

function CategoryTile({ cat, big, paused3d = false, onOpen }) {
  const list = catEvents(cat), [c1, c2] = CAT[cat], Icon = CAT_ICON[cat];
  const ref = useRef(null);
  const pointerRef = useRef({ hover: false, nx: 0, ny: 0 });
  const lite = detectLowEnd();
  const enter = () => {
    pointerRef.current.hover = true;
    preloadCategoryImages(cat);
  };
  const move = (e) => {
    if (lite) return;
    const r = ref.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    ref.current.style.setProperty("--cx", `${x}px`); ref.current.style.setProperty("--cy", `${y}px`);
    const nx = (x / r.width - 0.5) * 2;
    const ny = (y / r.height - 0.5) * 2;
    pointerRef.current.nx = nx;
    pointerRef.current.ny = ny;
    if (e.pointerType === "mouse") {
      ref.current.style.setProperty("--ry", `${nx * 3.5}deg`);
      ref.current.style.setProperty("--rx", `${-ny * 3.5}deg`);
    }
  };
  const leave = () => {
    pointerRef.current.hover = false;
    pointerRef.current.nx = 0;
    pointerRef.current.ny = 0;
    if (ref.current) {
      ref.current.style.setProperty("--rx", "0deg");
      ref.current.style.setProperty("--ry", "0deg");
    }
  };
  const shown = list.slice(0, big ? 7 : 4);
  return (
    <button
      ref={ref}
      onPointerEnter={enter}
      onFocus={() => preloadCategoryImages(cat)}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={() => { preloadCategoryImages(cat); onOpen(); }}
      aria-label={`Open ${cat} events`}
      className="tilt group relative block h-full w-full min-w-0 rounded-3xl p-px text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF6B2B] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]"
      style={{ background: `linear-gradient(135deg,${c1}88,rgba(196,163,255,0.2) 45%,${c2}77)` }}>
      <span className="relative flex h-full min-h-[16.5rem] w-full min-w-0 flex-col overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#0B1024]/88 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6">
        {/* Minimal side-by-side vertical glowing rim beams */}
        <span aria-hidden="true" className="edge-glow-l pointer-events-none absolute left-0 top-6 h-24 w-[2px] rounded-full blur-[0.5px]" style={{ background: `linear-gradient(to bottom, transparent, ${c1}, transparent)` }} />
        <span aria-hidden="true" className="edge-glow-r pointer-events-none absolute right-0 bottom-6 h-24 w-[2px] rounded-full blur-[0.5px]" style={{ background: `linear-gradient(to bottom, transparent, ${c2}, transparent)` }} />
        <span className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-500 group-hover:opacity-100" style={{ background: `radial-gradient(ellipse at 100% 0%, ${c1}30, transparent 60%), radial-gradient(ellipse at 0% 100%, ${c2}22, transparent 55%)` }} />
        {!lite && <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" style={{ background: "radial-gradient(260px circle at var(--cx,50%) var(--cy,50%), rgba(255,255,255,0.08), transparent 70%)" }} />}
        <Arena3DVisual cat={cat} c1={c1} c2={c2} pointerRef={pointerRef} paused={paused3d} />
        <span className="relative z-10 flex items-start justify-between gap-2">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/[0.06] sm:h-14 sm:w-14" style={{ color: c1, boxShadow: `0 0 30px -8px ${c1}` }}><Icon size={24} /></span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {list.length} open
          </span>
        </span>
        <span className={`relative z-10 mt-5 block pb-1 font-semibold tracking-tight ${silver} ${big ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}>{cat}</span>
        <span className="relative z-10 mt-1 block text-sm text-zinc-400">{CAT_TAG[cat]}</span>
        <span className="relative z-10 mt-4 flex flex-wrap gap-1.5 sm:gap-2">
          {shown.map((e) => <span key={e.id} className="rounded-full border border-white/10 bg-[#0B0D13]/75 px-2.5 py-1 text-xs text-zinc-300 backdrop-blur-sm">{e.name}</span>)}
          {list.length > shown.length && <span className="rounded-full border border-white/10 bg-[#0B0D13]/65 px-2.5 py-1 text-xs text-zinc-400 backdrop-blur-sm">+{list.length - shown.length} more</span>}
        </span>
        <span className="relative z-10 mt-auto flex items-end justify-between gap-3 pt-7">
          <span className="min-w-0">
            <span className="block text-xs text-zinc-400">{cat === "Esports" ? "Featured esports pool" : "Arena highlight"}</span>
            <span className="ez-static block truncate text-lg font-bold sm:text-xl">{CAT_SUB[cat]}</span>
          </span>
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-white/20 bg-[#0B0D13]/60 text-white backdrop-blur-sm transition-colors duration-300 group-hover:text-[#0B0B1A]">
            <span className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `linear-gradient(135deg,${c1},${c2})` }} />
            <ArrowUpRight size={18} className="relative" />
          </span>
        </span>
      </span>
    </button>
  );
}

function EventBanner({ ev }) {
  const [c1, c2] = CAT[ev.cat], Icon = evIcon(ev);
  const sources = useMemo(() => bannerCandidates(ev.image, ev.name), [ev.image, ev.name]);
  const cachedSrc = RESOLVED_EVENT_SRC.has(ev.id) ? RESOLVED_EVENT_SRC.get(ev.id) : undefined;
  const [idx, setIdx] = useState(0);
  const [ready, setReady] = useState(cachedSrc !== undefined);

  useEffect(() => {
    let alive = true;
    if (!RESOLVED_EVENT_SRC.has(ev.id)) {
      preloadEventImage(ev).then(() => {
        if (alive) setReady(true);
      });
    }
    return () => { alive = false; };
  }, [ev]);

  const src = cachedSrc !== undefined ? cachedSrc : idx < sources.length ? sources[idx] : null;
  return (
    <div
      className="relative flex min-h-[12rem] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-2 sm:min-h-[15rem] sm:p-3"
      style={{ background: `linear-gradient(135deg, ${c1}30, #0B0D14 55%, ${c2}28)` }}
    >
      {src ? (
        <>
          <img
            src={src}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <div className="pointer-events-none absolute inset-0 bg-[#090B11]/55" aria-hidden="true" />
          {!ready && (
            <div className="ez-skeleton pointer-events-none absolute inset-4 rounded-xl" aria-hidden="true" />
          )}
          <img
            src={src}
            alt={ev.name}
            decoding="async"
            fetchPriority="high"
            onLoad={() => {
              RESOLVED_EVENT_SRC.set(ev.id, src);
              setReady(true);
            }}
            onError={() => setIdx((i) => i + 1)}
            className={`relative z-10 h-auto max-h-[19rem] w-auto max-w-full rounded-xl object-contain shadow-[0_14px_40px_rgba(0,0,0,0.65)] transition-opacity duration-300 sm:max-h-[24rem] ${
              ready ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      ) : (
        <div className="grid h-44 w-full place-items-center" style={{ color: c1 }}>
          <Icon size={44} strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}

function EventSpotlight({ ev, c1, c2 }) {
  return (
    <div
      className="mt-6 rounded-2xl border p-5"
      style={{
        borderColor: `${c1}45`,
        background: `linear-gradient(135deg, ${c1}14, rgba(18,20,28,0.85) 55%, ${c2}12)`,
      }}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E9D5FF]">
        <Flame size={14} style={{ color: c1 }} /> Arena Spotlight
      </div>
      <p className="mt-2 text-base font-medium leading-relaxed text-white sm:text-lg">
        {ev.hype}
      </p>
      {ev.prizePool && (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200 shadow-[0_0_24px_-8px_rgba(52,211,153,0.7)]">
          <Trophy size={14} className="text-emerald-300" /> {ev.prizePool}
        </div>
      )}
    </div>
  );
}

function CategoryPanel({ cat, initialId, liveMap, onCat, onClose }) {
  const [sel, setSel] = useState(initialId || null);
  const navRef = useRef(null);
  const list = catEvents(cat);
  const ev = list.find((e) => e.id === sel) || list[0];
  const [c1, c2] = CAT[cat], Icon = CAT_ICON[cat], EvIcon = evIcon(ev);
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  const go = (c) => { setSel(null); onCat(c); };
  const feeText = liveFeeLabel(ev, liveMap);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center overflow-hidden p-2 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${cat} events`}>
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />
      <div className="pop relative flex h-[86dvh] w-full min-w-0 max-w-5xl flex-col rounded-3xl p-px shadow-2xl sm:h-[min(92vh,760px)]" style={{ background: `linear-gradient(135deg,${c1},#C4A3FF55,${c2})` }}>
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#0B0D13]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-48" style={{ background: `radial-gradient(ellipse at 20% 0%, ${c1}30, transparent 70%)` }} />
          <div className="relative mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/25 sm:hidden" aria-hidden="true" />
          <div className="relative flex items-center gap-4 px-5 pt-3 sm:px-8 sm:pt-7">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/[0.05]" style={{ color: c1, boxShadow: `0 0 30px -8px ${c1}` }}><Icon size={22} /></span>
            <div className="min-w-0">
              <h3 className={`pb-0.5 text-2xl font-semibold sm:text-3xl ${silver}`}>{cat}</h3>
              <p className="text-xs leading-snug text-zinc-400 sm:text-sm">{list.length} events · {CAT_TAG[cat]}</p>
            </div>
            <button onClick={onClose} aria-label="Close" className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-zinc-300 transition hover:bg-white/10 hover:text-white"><X size={18} /></button>
          </div>
          <div className="relative mt-4 flex max-w-full gap-2 overflow-x-auto px-5 pb-4 sm:px-8" role="tablist" aria-label="Event categories">
            {CAT_LIST.map((c) => {
              const I = CAT_ICON[c], on = c === cat;
              return (
                <button key={c} role="tab" aria-selected={on} onClick={() => go(c)} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-all duration-300 ${on ? "border-transparent font-medium text-[#0B0B1A]" : "border-white/15 text-zinc-300 hover:border-zinc-400/60"}`}
                  style={on ? { background: `linear-gradient(90deg,${c1},${c2})` } : undefined}><I size={14} />{c}</button>
              );
            })}
          </div>
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain border-t border-white/10 md:overflow-hidden md:grid md:grid-cols-[17rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
            <nav ref={navRef} className="relative flex max-w-full shrink-0 gap-2 overflow-x-auto border-b border-white/10 p-3 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:border-b-0 md:border-r md:p-4" aria-label={`${cat} events`}>
              {list.map((e) => {
                const I = evIcon(e), on = e.id === ev.id;
                return (
                  <button key={e.id} onClick={(evt) => { setSel(e.id); const n = navRef.current, b = evt.currentTarget; if (n) n.scrollTo({ left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }} aria-current={on} className={`flex shrink-0 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all duration-300 ${on ? "border-transparent text-white" : "border-white/10 text-zinc-300 hover:border-zinc-500/50"}`}
                    style={on ? { background: `linear-gradient(135deg,${c1}33,${c2}22)`, boxShadow: `inset 0 0 0 1px ${c1}88` } : undefined}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${c1}1f`, color: c1 }}><I size={16} /></span>
                    <span className="min-w-0">
                      <span className="block whitespace-nowrap text-sm font-medium md:whitespace-normal">{e.name}</span>
                      <span className="block whitespace-nowrap text-xs text-zinc-400">
                        {liveFeeLabel(e, liveMap)}{e.prizePool ? " · ₹20K Pool" : ""}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div key={ev.id} className="reveal min-w-0 flex-1 p-5 sm:p-8 md:min-h-0 md:overflow-y-auto">
              <EventBanner ev={ev} />
              <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: `${c1}1f`, color: c1 }}><EvIcon size={22} /></span>
                  <div>
                    <h4 className="text-2xl font-semibold text-white sm:text-3xl">{ev.name}</h4>
                    {ev.note && <p className="mt-1 text-sm text-zinc-400">{ev.note}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-emerald-200">
                    <Ticket size={12} /> {feeText}
                  </span>
                </div>
              </div>
              <EventSpotlight ev={ev} c1={c1} c2={c2} />
              <p className="mt-6 text-sm leading-relaxed text-zinc-400">Rules, team size and entry fee details calculate automatically in the form. Need clarification? Reach out directly on WhatsApp.</p>
              <div className="sticky bottom-0 -mx-5 mt-6 flex flex-col gap-3 border-t border-white/10 bg-[#0B0D13]/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:static sm:mx-0 sm:flex-row sm:border-0 sm:bg-transparent sm:p-0">
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: ev.id }))} className={`${btnGold} sm:flex-1`}>Register for {ev.name} <ArrowUpRight size={16} /></button>
                <a href={waLink(COORDINATORS[0].phone)} target="_blank" rel="noreferrer" className={btnGhost}><MessageCircle size={16} /> Ask on WhatsApp</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ Footer with Finale Stage ============ */
const STARS = Array.from({ length: 22 }, (_, i) => ({
  l: (i * 37 + 11) % 100, t: (i * 53 + 7) % 78, d: (i % 9) * 0.45, s: 1 + (i % 3),
}));

function Footer({ onOpenCat, onOpenLegal }) {
  const ref = useRef(null);
  const raf = useRef(0);
  useOffscreenPause(ref);
  const move = (e) => {
    if (raf.current) return;
    const { clientX: x, clientY: y } = e;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const r = ref.current?.getBoundingClientRect();
      if (!r || !ref.current) return;
      ref.current.style.setProperty("--fx", `${x - r.left}px`);
      ref.current.style.setProperty("--fy", `${y - r.top}px`);
    });
  };
  const socials = [
    { href: `https://instagram.com/${OFFICIAL.insta}`, label: "Instagram", el: <Instagram size={17} />, ext: true },
    { href: `mailto:${OFFICIAL.email}`, label: "Email", el: <Mail size={17} /> },
    { href: waLink(COORDINATORS[0].phone), label: "WhatsApp", el: <MessageCircle size={17} />, ext: true },
  ];

  return (
    <footer ref={ref} onPointerMove={move} className="relative mt-16 overflow-hidden pt-28">
      <div className="absolute inset-x-0 top-0 h-px ft-rail" aria-hidden="true">
        <span className="ft-spark" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,rgba(196,163,255,0.28),transparent_70%)]" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241A3D]/80 via-[#12152B]/35 to-transparent" aria-hidden="true" />
      <div className="beam pointer-events-none absolute -top-8 left-[10%] h-[70%] w-56 bg-gradient-to-b from-[#9BB4FF]/25 to-transparent blur-lg" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
      <div className="beam pointer-events-none absolute -top-8 left-1/2 h-[75%] w-64 -translate-x-1/2 bg-gradient-to-b from-white/15 to-transparent blur-lg [animation-direction:alternate-reverse]" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
      <div className="beam pointer-events-none absolute -top-8 right-[10%] h-[70%] w-56 bg-gradient-to-b from-[#F2A6D0]/25 to-transparent blur-lg" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 hidden md:block" style={{ background: "radial-gradient(420px circle at var(--fx,50%) var(--fy,30%), rgba(164,150,255,0.13), transparent 70%)" }} aria-hidden="true" />

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {STARS.map((s, i) => (
          <span key={i} className="ft-twk absolute rounded-full bg-white" style={{ left: `${s.l}%`, top: `${s.t}%`, width: s.s, height: s.s, "--d": `${s.d}s`, boxShadow: "0 0 8px 1px rgba(196,163,255,0.8)" }} />
        ))}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-[2rem] bg-gradient-to-r from-[#6D3DF2]/75 via-[#C4A3FF]/35 to-[#FF6B2B]/70 p-px shadow-[0_0_80px_-24px_rgba(109,61,242,0.75)]">
          <div className="relative flex flex-col items-start justify-between gap-8 overflow-hidden rounded-[calc(2rem-1px)] bg-[#0B1024]/92 px-6 py-8 sm:px-12 sm:py-12 lg:flex-row lg:items-center">
            <div className="flowbg pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(120deg,#0B1024,#2A1A5E 35%,#3C1E42 60%,#0B1024 85%)" }} aria-hidden="true" />
            <div className="relative max-w-xl">
              <span className="ez-label inline-block text-[#FF8E42]" style={{ fontFamily: "var(--ez-font-mono)" }}>see you at the arena —</span>
              <h3 className="ez-grad mt-2 pb-1 text-3xl font-bold leading-tight sm:text-5xl">The stage is set. Your team is next.</h3>
              <p className="ez-body mt-4 text-[#E2E8F0]">Pick an event, register your squad in under two minutes, and receive your QR Hall Ticket straight to your inbox.</p>
            </div>
            <div className="relative flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
              <a {...regProps} className={btnGold}>Register now <ArrowUpRight size={16} /></a>
              <a href={waLink(COORDINATORS[0].phone)} target="_blank" rel="noreferrer" className={btnGhost}><MessageCircle size={16} /> Ask a coordinator</a>
            </div>
          </div>
        </div>

        <div className="mt-16 grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <Logo className="h-14" fallback={false} />
              <p className="ez-static text-2xl font-extrabold tracking-wide">ESPLENDIDEZ '27</p>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-300">{CONFIG.tagline}</p>
            <p className="mt-4 text-xs uppercase tracking-[0.18em] text-[#C4A3FF]/85" style={{ fontFamily: "var(--ez-font-mono)" }}>
              built between late-night classes, chai runs &amp; loud speakers at USTM
            </p>
            <div className="mt-6 flex gap-4">
              {socials.map((s) => (
                <a key={s.label} href={s.href} aria-label={s.label} {...(s.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                  className="ez-btn ez-btn-violet group relative grid h-11 w-11 place-items-center rounded-full">
                  {s.el}
                </a>
              ))}
            </div>
          </div>

          <nav className="md:col-span-3" aria-label="Footer">
            <p className="text-sm font-semibold text-white">Explore</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {NAV.map((n) => (
                <li key={n}>
                  <a href={`#${n.toLowerCase()}`} className="ft-link inline-flex items-center gap-2 text-zinc-400 transition-colors hover:text-white">{n}</a>
                </li>
              ))}
              <li>
                <a href="#venue" className="ft-link inline-flex items-center gap-2 text-zinc-400 transition-colors hover:text-white">Venue Map</a>
              </li>
            </ul>
          </nav>

          <div className="md:col-span-4">
            <p className="text-sm font-semibold text-white">Arenas</p>
            <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              {CAT_LIST.map((c) => {
                const I = CAT_ICON[c], [c1] = CAT[c];
                return (
                  <li key={c}>
                    <button onClick={() => onOpenCat(c)} className="group flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-zinc-300 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:text-white" style={{ "--c": c1 }}>
                      <span className="grid h-7 w-7 place-items-center rounded-lg transition-shadow duration-300 group-hover:shadow-[0_0_16px_-2px_var(--c)]" style={{ background: `${c1}1f`, color: c1 }}><I size={14} /></span>
                      {c}
                      <span className="ml-auto text-xs text-zinc-500">{catEvents(c).length}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Bespoke Interactive Concert Finale Stage */}
      <FooterStage />

      <div className="relative border-t border-white/10 bg-black/45">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-6 text-xs text-zinc-500 md:flex-row">
          <p className="text-center md:text-left">© 2027 Esplendidez, Engineering Department, University of Science &amp; Technology Meghalaya</p>
          <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-zinc-400">
            Designed &amp; crafted with care by
            <span className="ez-static font-semibold text-zinc-200">EZ&apos;27 Team</span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400">
            <button type="button" onClick={() => onOpenLegal("terms")} className="underline decoration-white/20 underline-offset-4 transition hover:text-white">Terms &amp; Conditions</button>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <button type="button" onClick={() => onOpenLegal("privacy")} className="underline decoration-white/20 underline-offset-4 transition hover:text-white">Privacy Policy</button>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <button type="button" onClick={() => onOpenLegal("refund")} className="underline decoration-white/20 underline-offset-4 transition hover:text-white">Refund &amp; Payment Policy</button>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: 29 }))} className="text-zinc-500 underline decoration-white/15 underline-offset-4 transition hover:text-amber-300">Test ₹1</button>
            <a href="/admin" className="text-zinc-500 underline decoration-white/15 underline-offset-4 transition hover:text-zinc-200">Organiser Panel</a>
            <a href="#home" aria-label="Back to top" className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-4 py-2 text-zinc-300 backdrop-blur-md transition-all duration-400 hover:-translate-y-0.5 hover:border-[#C4A3FF]/70 hover:text-white hover:shadow-[0_0_28px_-6px_rgba(196,163,255,0.8)]">
              Back to top <ArrowUp size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

const LEGAL_SECTIONS = {
  terms: {
    title: "Terms & Conditions",
    updated: "Edition '27 · USTM",
    points: [
      {
        heading: "1. Eligibility & Gate Verification",
        body: "Participants must be bona fide college/university students (unless open category is stated) and must carry a valid student photo ID card along with their official QR Hall Ticket (printed or on phone) during entry and check-in.",
      },
      {
        heading: "2. Registration & Team Rules",
        body: "One participant email/phone may register across multiple different events, but only one active registration is permitted per event. Team names and member rosters submitted during registration are final once verified unless approved by the event coordinator.",
      },
      {
        heading: "3. Payment Authenticity & Fair Conduct",
        body: "All paid registrations require a genuine 12-digit UPI UTR matched against our official fest bank statement. Submitting dummy, falsified, or duplicate UTRs across multiple events leads to immediate rejection and disqualification. Coordinator and judge decisions are final.",
      },
      {
        heading: "4. Schedule & Force Majeure",
        body: "ESPLENDIDEZ '27 (21–23 Jan 2027) timings and venues at USTM may be adjusted by the Organising Committee due to operational or weather conditions, with updates announced through official channels.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    updated: "Data Security Notice",
    points: [
      {
        heading: "1. Information We Collect",
        body: "We collect only the registration details you submit: full name, email address, 10-digit mobile number, college/university, course, city/state, team member names, and UPI payment proof (12-digit UTR, payment app, and transaction date).",
      },
      {
        heading: "2. How Your Data Is Used",
        body: "Your information is used strictly to verify fest registrations, prevent duplicate or fraudulent payments, deliver status & Hall Ticket emails, generate entry passes, and coordinate event fixtures.",
      },
      {
        heading: "3. Storage, Security & Retention",
        body: "Data is stored in encrypted TLS PostgreSQL & Redis infrastructure with role-based organiser access controls, rate limiting, and audit logs. We never sell or share participant details with third-party advertisers.",
      },
      {
        heading: "4. Corrections & Inquiries",
        body: "For data updates, team corrections, or deletion requests, email the Organising Committee at esplendidez27@gmail.com with your Registration ID.",
      },
    ],
  },
  refund: {
    title: "Refund & Payment Policy",
    updated: "UPI Checkout Rules",
    points: [
      {
        heading: "1. Direct UPI Checkout & Verification",
        body: "Payments go directly to our official UPI ID (ESPLENDIDEZ 27). Each Dynamic QR session is single-use and valid for 5 minutes. Submitting a UTR locks checkout while an organiser reconciles it manually against the bank ledger.",
      },
      {
        heading: "2. Non-Refundable Registration Fees",
        body: "Once a registration payment is verified and your Hall Ticket is issued, entry fees are strictly non-refundable, including in cases of no-show, rule disqualification, or schedule clashes chosen by the participant.",
      },
      {
        heading: "3. Eligible Refunds (Double Payments & Event Cancellations)",
        body: "Full refunds are issued ONLY if: (a) you accidentally transferred money twice and both transactions are verified in our bank statement, or (b) an event is cancelled outright by the Organising Committee. Rejected/unmatched UTR submissions are not charged as verified passes—you can generate a fresh QR without double-registering.",
      },
      {
        heading: "4. Refund Processing Timeline",
        body: "Approved refunds are marked as REFUNDED in the Admin ledger and returned manually to the original UPI source within 5–7 working days. Email esplendidez27@gmail.com with both UTR numbers for duplicate-transfer claims.",
      },
    ],
  },
};

function LegalModal({ activeTab = "terms", onTabChange, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  const doc = LEGAL_SECTIONS[activeTab] || LEGAL_SECTIONS.terms;

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center p-2 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={doc.title}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />
      <div className="pop relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0B0D14]/95 shadow-[0_30px_90px_-18px_rgba(147,51,234,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#C4A3FF]/35 bg-[#C4A3FF]/15 text-[#D8B4FE]">
              <Scale size={17} />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold text-white sm:text-xl">{doc.title}</h3>
              <p className="text-[11px] text-zinc-400">{doc.updated} · Official Guidelines</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close policy dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 text-zinc-300 transition hover:bg-white/10 hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-white/10 px-5 py-3 sm:px-7">
          {[
            ["terms", "Terms & Conditions"],
            ["privacy", "Privacy Policy"],
            ["refund", "Refund & Payment"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => onTabChange(k)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === k
                  ? "border-transparent bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] text-[#0B0B1A]"
                  : "border-white/15 bg-white/[0.03] text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-sm leading-relaxed text-zinc-300 sm:p-7">
          {doc.points.map((item) => (
            <div key={item.heading} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <h4 className="font-semibold text-white">{item.heading}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PRIZE_SIGHTS = [
  {
    key: "overall",
    label: "Overall Pool",
    headline: "₹3,00,000",
    sub: "₹3 Lakhs+ combined prize pool, championships & trophies across all 26 events",
    pct: 100,
    highlights: ["26 Competitions", "5 Major Arenas", "Official Trophies & Honors"],
  },
  {
    key: "esports",
    label: "Esports · BGMI+RC24",
    headline: "₹20,000 Pool",
    sub: "Featured ₹20,000 BGMI + RC24 esports pool plus FIFA, ML & E-Football titles",
    pct: 78,
    highlights: ["BGMI & RC24 Featured Pool", "Free Entry Arenas", "Squad Showdowns"],
  },
  {
    key: "tech",
    label: "Tech & Robo",
    headline: "7 Tech Arenas",
    sub: "Hackathon, Robo Soccer, Robo Sumo, LFR, Build-o-mania, Ideathon & Circuit Building",
    pct: 84,
    highlights: ["Robotics Trio (₹400)", "Hackathon & Ideathon", "Hardware + Code"],
  },
  {
    key: "culture",
    label: "Sports & Stage",
    headline: "14 Fields & Stage",
    sub: "Trophies, honours & finals spanning 7 Sports, 5 Cultural showcases & 2 Literary battles",
    pct: 90,
    highlights: ["Floodlit Turf Sports", "Runway & Mainstage", "Debate & Quiz"],
  },
];

const VISITOR_WAVES = [
  {
    key: "total",
    label: "All 3 Days",
    count: "45,000+",
    tag: "45K+ Expected Campus Visitors",
    desc: "Students, gamers, engineers, performers, and festival guests from 40+ institutions across the Northeast.",
    bars: [72, 92, 100],
  },
  {
    key: "d1",
    label: "Day 1 · 12K+",
    count: "12,000+",
    tag: "Opening Day & Golden Night",
    desc: "Check-in rush, Hackathon & Chess kickoffs, Robotics arenas, and the Golden Night campus opener.",
    bars: [100, 42, 48],
  },
  {
    key: "d2",
    label: "Day 2 · 16K+",
    count: "16,000+",
    tag: "Arena Finals, Car Show & DJ Night",
    desc: "Esports & field finals, auto showcase crowds, Dance & Cosplay auditorium energy, and late-evening DJ set.",
    bars: [48, 100, 62],
  },
  {
    key: "d3",
    label: "Day 3 · 17K+",
    count: "17,000+",
    tag: "Main Artist Finale Night",
    desc: "Strength finals, Prize Distribution ceremony, and peak amphitheatre crowd for the headliner concert.",
    bars: [54, 66, 100],
  },
];

function FestivalScaleSight() {
  const [prizeTab, setPrizeTab] = useState("overall");
  const [visitorTab, setVisitorTab] = useState("total");
  const lite = detectLowEnd();

  const activePrize = PRIZE_SIGHTS.find((p) => p.key === prizeTab) || PRIZE_SIGHTS[0];
  const activeWave = VISITOR_WAVES.find((w) => w.key === visitorTab) || VISITOR_WAVES[0];

  const trackSpot = (e) => {
    if (lite) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`);
  };

  return (
    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      {/* Interactive Sight 1: Overall Prize Pool ₹3 Lakhs */}
      <div
        onPointerMove={trackSpot}
        className="ez-glass group relative overflow-hidden rounded-3xl p-4 sm:p-6 transition-all duration-300 hover:border-[#FF8E42]/50"
      >
        {!lite && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{ background: "radial-gradient(280px circle at var(--sx,50%) var(--sy,30%), rgba(255,107,43,0.14), transparent 70%)" }}
          />
        )}
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF8E42]/40 bg-[#FF6B2B]/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF8E42]">
              <Trophy size={12} /> Overall Prize Pool
            </span>
            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <span className="bg-gradient-to-r from-white via-[#FDE68A] to-[#FF8E42] bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-4xl">
                <CountUp value="₹3,00,000" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C4A3FF]">
                (₹3 Lakhs+)
              </span>
            </div>
          </div>
          <a
            href="#events"
            className="ez-btn ez-btn-cta inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs"
          >
            Compete <ArrowUpRight size={13} />
          </a>
        </div>

        {/* Interactive Focus Pills */}
        <div className="relative mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Prize pool breakdown">
          {PRIZE_SIGHTS.map((item) => {
            const on = item.key === prizeTab;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setPrizeTab(item.key)}
                className={`ez-btn rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                  on
                    ? "border-[#FF6B2B]/80 bg-[#FF6B2B]/20 text-white"
                    : "border-white/15 bg-white/[0.03] text-zinc-300 hover:border-[#C4A3FF]/50 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Interactive Readout + Gauge */}
        <div key={activePrize.key} className="reveal relative mt-4 rounded-2xl border border-white/10 bg-[#070B19]/75 p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#FF8E42]">{activePrize.headline}</span>
            <span className="font-mono text-[10px] text-zinc-400">2027 EDITION</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">{activePrize.sub}</p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6D3DF2] via-[#C4A3FF] to-[#FF6B2B] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${activePrize.pct}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {activePrize.highlights.map((h) => (
              <span key={h} className="rounded-full border border-[#C4A3FF]/25 bg-[#6D3DF2]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#E9D5FF]">
                {h}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Sight 2: 45K+ Campus Visitors */}
      <div
        onPointerMove={trackSpot}
        className="ez-glass group relative overflow-hidden rounded-3xl p-4 sm:p-6 transition-all duration-300 hover:border-[#C4A3FF]/60"
      >
        {!lite && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{ background: "radial-gradient(280px circle at var(--sx,50%) var(--sy,30%), rgba(109,61,242,0.18), transparent 70%)" }}
          />
        )}
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C4A3FF]/35 bg-[#6D3DF2]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#C4A3FF]">
              <Users size={12} /> Campus Footfall
            </span>
            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <span className="bg-gradient-to-r from-white via-[#D8B4FE] to-[#9BB4FF] bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-4xl">
                <CountUp value="45,000+" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FF8E42]">
                (45K+ Visitors)
              </span>
            </div>
          </div>
          <a
            href="#schedule"
            className="ez-btn ez-btn-violet inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            3-Day Pulse <ArrowUpRight size={13} />
          </a>
        </div>

        {/* Interactive Day Wave Tabs */}
        <div className="relative mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Visitor turnout by day">
          {VISITOR_WAVES.map((w) => {
            const on = w.key === visitorTab;
            return (
              <button
                key={w.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setVisitorTab(w.key)}
                className={`ez-btn rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                  on
                    ? "border-[#C4A3FF]/80 bg-[#6D3DF2]/30 text-white"
                    : "border-white/15 bg-white/[0.03] text-zinc-300 hover:border-[#C4A3FF]/50 hover:text-white"
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>

        {/* Interactive Crowd Pulse Meter */}
        <div key={activeWave.key} className="reveal relative mt-4 rounded-2xl border border-white/10 bg-[#070B19]/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#C4A3FF]">{activeWave.count} · {activeWave.tag}</span>
            <span className="font-mono text-[10px] text-zinc-400">40+ COLLEGES</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">{activeWave.desc}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {["Day 1", "Day 2", "Day 3"].map((dayLbl, i) => (
              <div key={dayLbl} className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-zinc-400">
                  <span>{dayLbl}</span>
                  <span className="font-mono text-zinc-300">{["12K+", "16K+", "17K+"][i]}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#9BB4FF] via-[#6D3DF2] to-[#FF6B2B] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${activeWave.bars[i]}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FestInsightsPanel({ liveMap, activeCat, freeOnly, onSelectCat, onToggleFree }) {
  const [estEventId, setEstEventId] = useState(1);
  const selectedEv = EVENTS.find((e) => e.id === estEventId) || EVENTS[0];
  const liveRow = liveMap[selectedEv.id];
  const minSize = liveRow?.min_size ?? (selectedEv.id === 1 ? 5 : selectedEv.id === 5 ? 2 : 1);
  const maxSize = liveRow?.max_size ?? (selectedEv.id === 1 ? 7 : selectedEv.id === 6 || selectedEv.id === 18 || selectedEv.id === 20 ? 12 : selectedEv.id === 5 || selectedEv.id === 28 ? 2 : 4);
  const [rawSquadSize, setRawSquadSize] = useState(minSize);
  const squadSize = Math.max(minSize, Math.min(maxSize, rawSquadSize));

  const feeEstimate = useMemo(() => {
    if (liveRow) {
      if (liveRow.fee === 0) return { amount: 0, text: "Free Entry (₹0)" };
      if (liveRow.group_fee > 0) {
        const amt = squadSize > 1 ? liveRow.group_fee : liveRow.fee;
        return { amount: amt, text: squadSize > 1 ? "Group / Double rate" : "Solo / Single rate" };
      }
      if (liveRow.per_member) {
        return { amount: liveRow.fee * squadSize, text: `₹${liveRow.fee} × ${squadSize} players` };
      }
      return { amount: liveRow.fee, text: maxSize > 1 ? "Flat team entry" : "Flat individual entry" };
    }
    return { amount: null, text: selectedEv.note };
  }, [liveRow, squadSize, maxSize, selectedEv.note]);

  const freeCount = useMemo(
    () => EVENTS.filter((e) => (liveMap[e.id] ? liveMap[e.id].fee === 0 : e.id === 10 || e.id === 11 || e.id === 30)).length,
    [liveMap],
  );

  return (
    <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-w-0">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.12] bg-white/[0.035] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_18px_50px_-24px_rgba(147,51,234,0.4)] backdrop-blur-xl sm:p-6">
        <span className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#C4A3FF]/60 to-transparent" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C4A3FF]">Fest Insights · Tap To Filter</p>
            <h3 className="mt-0.5 text-lg font-semibold text-white">26 Events Across 5 Arenas</h3>
          </div>
          <button
            type="button"
            onClick={onToggleFree}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-all duration-300 ${
              freeOnly
                ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-200 shadow-[0_0_20px_-6px_rgba(52,211,153,0.7)]"
                : "border-white/15 bg-white/[0.04] text-zinc-300 hover:border-emerald-400/40 hover:text-white"
            }`}
          >
            {freeOnly ? "Showing Free Entries ✓" : `${freeCount} Free Events`}
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {CAT_LIST.map((cat) => {
            const count = catEvents(cat).length;
            const pct = Math.round((count / EVENTS.length) * 100);
            const [c1, c2] = CAT[cat];
            const isSel = activeCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCat(isSel ? "All" : cat)}
                className={`block w-full rounded-xl border p-2.5 text-left transition-all duration-300 ${
                  isSel
                    ? "border-[#C4A3FF]/60 bg-white/[0.07]"
                    : "border-white/5 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">{cat}</span>
                  <span className="text-zinc-400">
                    {count} events{cat === "Esports" ? " · ₹20K BGMI+RC24" : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${Math.max(18, pct * 2.6)}%`, background: `linear-gradient(90deg, ${c1}, ${c2})` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-white/[0.12] bg-white/[0.035] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_18px_50px_-24px_rgba(143,211,255,0.3)] backdrop-blur-xl sm:p-6">
        <span className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#8FD3FF]/60 to-transparent" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8FD3FF]">Interactive Estimator</p>
            <h3 className="mt-0.5 text-lg font-semibold text-white">Squad &amp; Entry Fee Calculator</h3>
          </div>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/[0.05] text-[#C4A3FF]">
            <Calculator size={18} />
          </span>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block text-xs text-zinc-400">
            Choose an Event
            <select
              value={estEventId}
              onChange={(e) => setEstEventId(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#10121B] px-3 py-2.5 text-sm text-white focus:border-[#C4A3FF]/60 focus:outline-none"
            >
              {EVENTS.map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.cat})</option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
            <div>
              <span className="block text-xs text-zinc-400">Participants ({minSize === maxSize ? `Fixed ${minSize}` : `${minSize}–${maxSize} allowed`})</span>
              <span className="text-sm font-semibold text-white">{squadSize} {squadSize === 1 ? "Player" : "Players"}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease squad size"
                disabled={squadSize <= minSize}
                onClick={() => setRawSquadSize(Math.max(minSize, squadSize - 1))}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/[0.05] text-white transition hover:border-[#C4A3FF]/60 disabled:opacity-35"
              >
                <Minus size={14} />
              </button>
              <span className="w-6 text-center font-mono text-sm font-bold text-white">{squadSize}</span>
              <button
                type="button"
                aria-label="Increase squad size"
                disabled={squadSize >= maxSize}
                onClick={() => setRawSquadSize(Math.min(maxSize, squadSize + 1))}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/[0.05] text-white transition hover:border-[#C4A3FF]/60 disabled:opacity-35"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C4A3FF]/30 bg-gradient-to-r from-[#9BB4FF]/10 via-[#C4A3FF]/10 to-[#F2A6D0]/10 p-4">
            <div className="min-w-0">
              <div className="text-xs text-zinc-300">{feeEstimate.text}</div>
              <div className="mt-0.5 text-xl font-bold text-white">
                {feeEstimate.amount === null
                  ? "Live fee in form"
                  : feeEstimate.amount === 0
                  ? "Free (₹0)"
                  : `Total ₹${feeEstimate.amount}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: selectedEv.id }))}
              className={`${btnGold} !px-5 !py-2.5 text-xs`}
            >
              Register Now <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const HUB_CARDS = [
  { id: "events", label: "ARENAS & EVENTS", sub: "26 fest competitions", c1: "#9333EA", c2: "#E9A8D6", icon: Trophy, badge: "SIDE A · 01", href: "#events" },
  { id: "schedule", label: "3-DAY SCHEDULE", sub: "Stage & field timings", c1: "#2563EB", c2: "#8FD3FF", icon: Sunrise, badge: "SIDE A · 02", href: "#schedule" },
  { id: "about", label: "OUR STORY '11–'27", sub: "RIST to USTM batch", c1: "#D946EF", c2: "#C4A3FF", icon: Sparkles, badge: "SIDE B · 03", href: "#about" },
  { id: "contact", label: "COORDINATORS", sub: "Talk to student heads", c1: "#EC4899", c2: "#9BB4FF", icon: MessageCircle, badge: "SIDE B · 04", href: "#contact" },
];

/* Bespoke Full-Screen Winged Crest & Retro Cassette Navigation Drawer */
function CassetteHubModal({ onClose, onOpenCat }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-[#06060C]/95 p-4 backdrop-blur-lg sm:p-8" role="dialog" aria-modal="true" aria-label="Festival navigation mixtapes">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(147,51,234,0.22),transparent_70%)]" aria-hidden="true" />
      <FloatingPetals className="fixed inset-0 opacity-65" />
      <ClassicalPillar side="right" className="opacity-35" />

      <div className="relative mx-auto max-w-4xl space-y-8 pt-2">
        {/* Top Ornate Winged Crest Header matching fest ribbon bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F2A6D0]/50 bg-[#1B1228]/90 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#FBCFE8] shadow-[0_0_24px_-6px_rgba(242,166,208,0.65)] transition hover:scale-105"
          >
            <X size={13} /> Close
          </button>

          <FestCrest subtitle="21–23 JAN 2027 · USTM" />

          <a
            href="#events"
            onClick={onClose}
            className="ez-btn ez-btn-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider"
          >
            Register <ArrowUpRight size={13} />
          </a>
        </div>

        <p className="text-center text-xs uppercase tracking-[0.2em] text-[#C4A3FF]/90 sm:text-sm" style={{ fontFamily: "var(--ez-font-mono)" }}>
          pick a mixtape to jump right in — or spin an arena below
        </p>

        {/* Main Navigation Cassettes */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HUB_CARDS.map((c) => (
            <CassetteCard
              key={c.id}
              label={c.label}
              sub={c.sub}
              badge={c.badge}
              c1={c.c1}
              c2={c.c2}
              icon={c.icon}
              onClick={() => {
                onClose();
                document.getElementById(c.id)?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          ))}
        </div>

        {/* Arena Quick-Jump Cassettes */}
        <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-zinc-400" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              ARENA TAPES · 26 OPEN EVENTS
            </span>
            <PhoenixCrystal size={34} />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {CAT_LIST.map((cat) => {
              const [c1, c2] = CAT[cat];
              return (
                <CassetteCard
                  key={cat}
                  label={cat.toUpperCase()}
                  sub={CAT_SUB[cat]}
                  count={catEvents(cat).length}
                  badge="OPEN NOW"
                  c1={c1}
                  c2={c2}
                  icon={CAT_ICON[cat]}
                  onClick={() => {
                    onClose();
                    onOpenCat(cat);
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const HERITAGE_MILESTONES = [
  {
    year: "2011",
    campus: "RIST · Edition 01",
    tag: "The First Spark",
    title: "Where Esplendidez Was Born",
    summary: "Launched by engineering students at RIST with hand-painted banners, late-night lab builds, and an unshakable campus dream.",
    stat: "Est. 2011",
    accent: "#9BB4FF",
  },
  {
    year: "2018",
    campus: "RIST · Inter-College Wave",
    tag: "Across The Northeast",
    title: "Expanding Beyond Borders",
    summary: "Cross-college squads poured in for esports, robotics battles, turf football, and mainstage cultural showcases.",
    stat: "20+ Campuses",
    accent: "#C4A3FF",
  },
  {
    year: "2026",
    campus: "RIST · Edition 15 Finale",
    tag: "Sixteen Years Strong",
    title: "Sealing a 16-Year Legacy",
    summary: "Fifteen unforgettable editions forged an enduring standard of student grit, packed auditoriums, and unforgettable finale nights.",
    stat: "15 Editions",
    accent: "#E9A8D6",
  },
  {
    year: "2027",
    campus: "USTM · Inaugural Engineering Batch",
    tag: "A Brand New Horizon",
    title: "The Torch Passes to USTM '27",
    summary: "For the first time in history, USTM's founding B.Tech batch takes the reins—carrying every ounce of heritage forward.",
    stat: "26 Open Events",
    accent: "#8FD3FF",
  },
];

const SPONSOR_BUNDLED_LOGOS = import.meta.glob("./assets/sponsors/*.{png,jpg,jpeg,webp,svg}", {
  eager: true,
  import: "default",
});

function resolveSponsorLogo(slug, explicitLogo) {
  if (explicitLogo) return explicitLogo;
  for (const [filePath, url] of Object.entries(SPONSOR_BUNDLED_LOGOS)) {
    const base = filePath.split("/").pop()?.replace(/\.[^/.]+$/, "").toLowerCase();
    if (base === slug) return url;
  }
  return "";
}

const LEGACY_PARTNERS = [
  { slug: "meghalaya-tourism", name: "Meghalaya Tourism", role: "State Tourism Partner", cat: "Media & State", accent: "#34D399", short: "MEGHALAYA TOURISM", icon: Building2, tone: "glass" },
  { slug: "vivo", name: "vivo", role: "Smartphone Partner", cat: "Tech & Gaming", accent: "#60A5FA", short: "vivo", icon: Zap, tone: "glass" },
  { slug: "campa", name: "CAMPA", role: "Beverage Partner", cat: "Food & Vibe", accent: "#F43F5E", short: "CAMPA", icon: Flame, tone: "glass" },
  { slug: "ktm", name: "KTM", role: "Motorsport Partner", cat: "Auto & Racing", accent: "#FB923C", short: "KTM", icon: Car, tone: "glass" },
  { slug: "krafton", name: "KRAFTON", role: "Gaming & Esports Partner", cat: "Tech & Gaming", accent: "#C4A3FF", short: "KRAFTON", icon: Gamepad2, tone: "glass" },
  { slug: "amul", name: "Amul", role: "Refreshment Partner", cat: "Food & Vibe", accent: "#EF4444", short: "Amul", icon: Sparkles, tone: "glass" },
  { slug: "radio-gup-shup", name: "Radio Gup-Shup 94.3 FM", role: "Radio Partner", cat: "Media & State", accent: "#FACC15", short: "94.3 GUP-SHUP", icon: Mic, tone: "glass" },
  { slug: "bhaskars-gallery", name: "Bhaskar's Gallery", role: "Lifestyle Partner", cat: "Media & State", accent: "#F97316", short: "BHASKAR'S", icon: Crown, tone: "glass" },
  { slug: "digital-panda", name: "Digital Panda", role: "Creative Media Partner", cat: "Tech & Gaming", accent: "#93C5FD", short: "DIGITAL PANDA", icon: Cpu, tone: "glass" },
  { slug: "triumph", name: "TRIUMPH", role: "Legacy Motorcycle Partner", cat: "Auto & Racing", accent: "#E4E4E7", short: "TRIUMPH", icon: Trophy, tone: "glass" },
  { slug: "keeway", name: "KEEWAY", role: "Mobility Showcase", cat: "Auto & Racing", accent: "#A78BFA", short: "KEEWAY", icon: Car, tone: "glass" },
  { slug: "benelli", name: "Benelli", role: "Superbike Showcase", cat: "Auto & Racing", accent: "#86EFAC", short: "Benelli", icon: Medal, tone: "glass" },
  { slug: "break", name: "BREAK", role: "The Center of Good Energy", cat: "Food & Vibe", accent: "#FDBA74", short: "BREAK ENERGY", icon: Zap, tone: "glass" },
];

const PARTNER_FILTERS = ["All", "Auto & Racing", "Tech & Gaming", "Media & State", "Food & Vibe"];

function PartnerLogoFrame({ p }) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = resolveSponsorLogo(p.slug, p.logo);
  const Icon = p.icon || Star;
  const lightSurface = p.tone === "light";

  return (
    <div
      className={`flex h-16 w-full items-center justify-center overflow-hidden rounded-xl border px-3 py-2 sm:h-20 sm:px-4 sm:py-2.5 ${
        lightSurface
          ? "border-[#D4B475]/45 bg-[#FAF7F0] text-[#0B1024]"
          : "border-white/10 bg-[#0B1024]/75 text-white"
      }`}
    >
      {logoUrl && !imgFailed ? (
        <img
          src={logoUrl}
          alt={`${p.name} logo`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-auto max-h-full w-auto max-w-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex min-w-0 items-center justify-center gap-2">
          <span
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04]"
            style={{ color: p.accent }}
          >
            <Icon size={15} />
          </span>
          <span className="truncate text-xs font-bold tracking-[0.1em] text-zinc-100 sm:text-sm">
            {p.short}
          </span>
        </div>
      )}
    </div>
  );
}

function TrustedPartnersSection({ sectionClass }) {
  const [catFilter, setCatFilter] = useState("All");
  const visible = useMemo(
    () => (catFilter === "All" ? LEGACY_PARTNERS : LEGACY_PARTNERS.filter((p) => p.cat === catFilter)),
    [catFilter],
  );

  return (
    <section id="partners" className={`${sectionClass} cv relative isolate`}>
      <SectionGlow c1="196,163,255" c2="143,211,255" side="left" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          n="03"
          title="Trusted Partners"
          scribble="brands that backed previous editions"
          sub="From state tourism and motorsport icons to gaming & campus favorites—brands that powered earlier editions of Esplendidez."
        />
      </div>

      {/* Category Filter Bar */}
      <div className="mt-8 flex flex-wrap gap-2">
        {PARTNER_FILTERS.map((cat) => {
          const active = catFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`ez-btn rounded-full border px-4 py-1.5 text-xs font-medium ${
                active
                  ? "border-[#FF6B2B]/70 bg-gradient-to-r from-[#6D3DF2]/85 to-[#FF6B2B]/80 text-white shadow-[0_8px_24px_-8px_rgba(255,107,43,0.65)]"
                  : "border-white/15 bg-[#0B1024]/70 text-zinc-300 backdrop-blur-md hover:border-[#C4A3FF]/50 hover:text-white"
              }`}
            >
              {cat === "All" ? `All (${LEGACY_PARTNERS.length})` : cat}
            </button>
          );
        })}
      </div>

      {/* Symmetrical Zero-Crop Sponsor Grid (2-col Mobile -> 3-col Tablet -> 4-col Desktop) */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 [&>*]:min-w-0">
        {visible.map((p) => (
          <div
            key={p.name}
            className="ez-glass group relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-3.5 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#C4A3FF]/50 sm:p-5"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ background: `linear-gradient(90deg, transparent, ${p.accent}, transparent)` }}
            />
            <PartnerLogoFrame p={p} />
            <div className="mt-3 min-w-0">
              <p className="truncate text-xs font-semibold text-white sm:text-sm">{p.name}</p>
              <p className="truncate text-[11px] text-zinc-400">{p.role}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Smooth Continuous Legacy Marquee Ribbon */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#0B1024]/60 py-3 backdrop-blur-md" aria-hidden="true">
        <div className="marq flex w-max items-center gap-8 whitespace-nowrap text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">
          {[0, 1].map((loop) =>
            LEGACY_PARTNERS.map((p) => (
              <span key={`${loop}-${p.name}`} className="inline-flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.accent }} />
                <span className="text-zinc-200">{p.name}</span>
              </span>
            )),
          )}
        </div>
      </div>

      <div className="ez-glass mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <p className="text-xs text-zinc-300 sm:text-sm">
          Interested in partnering with <b className="text-white">ESPLENDIDEZ &apos;27</b> at USTM?
        </p>
        <a href={`mailto:${OFFICIAL.email}?subject=Partnership%20Inquiry%20-%20ESPLENDIDEZ%2027`} className={`${btnGhost} !px-4 !py-2 text-xs`}>
          Partner With Us <ArrowUpRight size={14} />
        </a>
      </div>
    </section>
  );
}

function HeritageTimelineSection({ sectionClass }) {
  const [activeIdx, setActiveIdx] = useState(3);
  const current = HERITAGE_MILESTONES[activeIdx];
  const progressPct = Math.round((activeIdx / (HERITAGE_MILESTONES.length - 1)) * 100);

  return (
    <section id="about" className={`${sectionClass} relative isolate cv`}>
      <SectionGlow c1="242,166,208" c2="155,180,255" />
      <ClassicalPillar side="right" />
      <FloatIcons show="block opacity-45 sm:opacity-100" items={[
        { Icon: Star, pos: "right-3 top-4 sm:right-[4%] sm:top-16", depth: 0, dur: 8 },
        { Icon: Sparkles, pos: "left-3 bottom-6 sm:left-[2%] sm:bottom-28", depth: 0, dur: 7, del: 1 },
      ]} />

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <Reveal>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <PhoenixCrystal size={52} />
              <FestCrest subtitle="HERITAGE CHAPTER · 2011 → 2027" />
            </div>
            <h2 className="text-4xl leading-[1.12] tracking-tight sm:text-6xl">
              <span className="block font-light text-zinc-200">The baton passes to</span>
              <span className={`block pb-1 font-extrabold ${silver}`} style={{ fontFamily: "var(--ez-font-sans)" }}>
                USTM&apos;s first engineering batch.
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="mt-6 max-w-xl space-y-4 font-light leading-relaxed text-zinc-200">
              <p className="ez-body">Esplendidez began in 2011 and, through 2026, was organised by the Engineering Department of RIST. Fifteen editions turned it into a proving ground where students test themselves on real problems in code, hardware, sport and performance.</p>
              <p className="text-base sm:text-lg text-zinc-300">In 2027, the fest enters a new chapter at the University of Science &amp; Technology Meghalaya — led completely by USTM&apos;s first engineering batch, carrying the legacy forward while building everything fresh with their own hands.</p>
            </div>
            <div className="ez-glass mt-6 max-w-xl rounded-2xl p-6">
              <p className="text-base font-medium leading-relaxed text-zinc-100" style={{ fontFamily: "var(--ez-font-sans)" }}>
                &quot;Every fixture sheet, extension cord, poster, and registration flow here came out of late-night batch meetings and stubborn pride in putting on something real.&quot;
              </p>
              <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[#FF8E42]" style={{ fontFamily: "var(--ez-font-mono)" }}>
                — Batch of &apos;27, Dept. of Engineering &amp; Technology, USTM
              </p>
            </div>
          </Reveal>
        </div>

        {/* Interactive Dual-Era Glowing Timeline Column */}
        <div className="lg:col-span-6">
          <Reveal delay={0.15}>
            <div className="relative space-y-4 pl-6 sm:pl-8">
              <span
                aria-hidden="true"
                className="absolute bottom-4 left-2.5 top-4 w-px bg-gradient-to-b from-[#9BB4FF] via-[#C4A3FF] to-[#8FD3FF] opacity-60 sm:left-3.5"
              />
              {HERITAGE_MILESTONES.map((m, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={m.year}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`group relative block w-full rounded-2xl border p-4 text-left backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-5 ${
                      active
                        ? "border-transparent bg-gradient-to-br from-white/[0.09] via-[#C4A3FF]/15 to-white/[0.04] shadow-[0_18px_50px_-18px_rgba(196,163,255,0.65)]"
                        : "border-white/10 bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.05]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[22px] top-6 h-3.5 w-3.5 rounded-full border-2 border-[#07080A] transition-all duration-500 sm:-left-[26px] ${
                        active ? "scale-125 shadow-[0_0_16px_currentColor]" : "opacity-60"
                      }`}
                      style={{ backgroundColor: m.accent, color: m.accent }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl" style={{ color: active ? "#fff" : "#d4d4d8" }}>
                          {m.year}
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium text-zinc-200">
                          {m.campus}
                        </span>
                      </div>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                        style={{ backgroundColor: `${m.accent}22`, color: m.accent }}
                      >
                        {m.stat}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-white">{m.title}</p>
                    <p className={`mt-1 text-xs leading-relaxed text-zinc-300 transition-all duration-300 ${active ? "opacity-100" : "line-clamp-2 opacity-75"}`}>
                      {m.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>
      </div>

      {/* Interactive 2011 — 2027 Chapter Scrub Showcase */}
      <Reveal delay={0.1}>
        <div className="mt-16 rounded-[2rem] bg-gradient-to-r from-[#9BB4FF]/70 via-[#C4A3FF]/45 to-[#F2A6D0]/70 p-px shadow-[0_24px_80px_-28px_rgba(196,163,255,0.55)]">
          <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-[#0A0C12]/95 px-6 py-12 text-center backdrop-blur-2xl sm:px-14 sm:py-16">
            <div className="flowbg absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(120deg,#12152B,#2A1F4D 30%,#3A1F44 55%,#12152B 80%)" }} aria-hidden="true" />
            <span className="pointer-events-none absolute -left-4 top-1/2 hidden -translate-y-1/2 select-none text-[9rem] font-extrabold leading-none lg:block" style={{ WebkitTextStroke: "1px rgba(255,255,255,0.08)", color: "transparent" }} aria-hidden="true">2011</span>
            <span className="pointer-events-none absolute -right-4 top-1/2 hidden -translate-y-1/2 select-none text-[9rem] font-extrabold leading-none lg:block" style={{ WebkitTextStroke: "1px rgba(255,255,255,0.08)", color: "transparent" }} aria-hidden="true">2027</span>

            <div className="relative mx-auto max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                <Flame size={14} style={{ color: current.accent }} />
                <span>{current.tag} · {current.year}</span>
              </div>

              <blockquote className="mt-6">
                <p className="ez-grad pb-1 text-3xl font-semibold leading-snug sm:text-5xl">
                  {activeIdx === 3 ? CONFIG.tagline : current.title}
                </p>
              </blockquote>
              <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-300 sm:text-base">{current.summary}</p>

              {/* Interactive Glowing Progress Scrub Rail */}
              <div className="mx-auto mt-9 max-w-lg">
                <div className="relative h-1.5 w-full rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${Math.max(6, progressPct)}%` }}
                  />
                  <span
                    className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#C4A3FF] shadow-[0_0_18px_3px_rgba(196,163,255,0.9)] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
                <div className="mt-4 flex justify-between gap-2">
                  {HERITAGE_MILESTONES.map((m, idx) => (
                    <button
                      key={m.year}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition duration-300 ${
                        idx === activeIdx
                          ? "bg-white text-[#0B0B1A]"
                          : "border border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {m.year}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ============ App ============ */
export default function App() {
  const [modalState, setModalState] = useState(null); // { cat, id? }
  const [menu, setMenu] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [legalTab, setLegalTab] = useState(null);
  const [day, setDay] = useState(0);
  const [lineupCat, setLineupCat] = useState("All");
  const [freeOnly, setFreeOnly] = useState(false);
  const [evSearch, setEvSearch] = useState("");
  const [liveMap, setLiveMap] = useState({});
  const progRef = useRef(null);
  const rootParallaxRef = useRef(null);
  const [teaser, setTeaser] = useState(false);
  const [preloaded, setPreloaded] = useState(false);
  const [regOpen, setRegOpen] = useState(false);

  const openCat = modalState?.cat || null;
  const openCategory = (cat, initialId = null) => {
    if (cat) preloadCategoryImages(cat);
    setModalState(cat ? { cat, id: initialId } : null);
  };

  useEffect(() => {
    if (shouldAvoidMediaPreload()) return undefined;
    const startWarm = () => {
      for (const ev of EVENTS) void preloadEventImage(ev);
    };
    const timer = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(startWarm, { timeout: 2500 })
      : setTimeout(startWarm, 1200);
    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(timer);
      else clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onLegal = (e) => setLegalTab(e.detail || "terms");
    const onRegModal = (e) => setRegOpen(Boolean(e.detail));
    window.addEventListener("ez-legal", onLegal);
    window.addEventListener("ez-modal-open", onRegModal);
    return () => {
      window.removeEventListener("ez-legal", onLegal);
      window.removeEventListener("ez-modal-open", onRegModal);
    };
  }, []);

  const groups = useMemo(() => SCHEDULE[day].items.reduce((acc, it) => {
    const last = acc[acc.length - 1];
    if (last && last.slot === it[0]) last.items.push(it); else acc.push({ slot: it[0], items: [it] });
    return acc;
  }, []), [day]);

  useEffect(() => {
    fetch(`${API}/api/events`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        const m = {};
        for (const r of rows) m[r.id] = r;
        setLiveMap(m);
      })
      .catch(() => {});
  }, []);

  const filteredEvents = useMemo(() => {
    const q = evSearch.trim().toLowerCase();
    return EVENTS.filter((e) => {
      if (lineupCat !== "All" && e.cat !== lineupCat) return false;
      if (freeOnly) {
        const isFree = liveMap[e.id] ? liveMap[e.id].fee === 0 : e.id === 10 || e.id === 11 || e.id === 30;
        if (!isFree) return false;
      }
      return !q || `${e.name} ${e.cat} ${e.note}`.toLowerCase().includes(q);
    });
  }, [lineupCat, freeOnly, evSearch, liveMap]);

  useEffect(() => {
    const lite = detectLowEnd();
    let raf;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
        if (progRef.current) progRef.current.style.transform = `scaleX(${ratio})`;
        if (!lite && rootParallaxRef.current) rootParallaxRef.current.style.setProperty("--ez-sy", ratio.toFixed(4));
      });
    };
    window.addEventListener("scroll", on, { passive: true }); on();
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `html{scroll-behavior:smooth;scroll-padding-top:96px}body{margin:0;background:#07080A}
      .ez-grad{background:linear-gradient(100deg,#fff 0%,#9BB4FF 25%,#C4A3FF 50%,#F2A6D0 75%,#fff 100%);background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:ezflow 9s ease-in-out infinite alternate}
      @keyframes ezflow{to{background-position:100% 0}}
      .bulb{width:8px;height:8px;border-radius:9999px;background:var(--c);opacity:.3;cursor:pointer;transition:transform .2s,opacity .2s;animation:bulb 2.6s ease-in-out infinite}
      @media (min-width:640px){.bulb{width:10px;height:10px}}
      .bulb:hover{transform:scale(1.8);opacity:1;box-shadow:0 0 12px 3px var(--c)}
      .lit .bulb{animation:none;opacity:1;box-shadow:0 0 10px 2px var(--c)}
      .lit h2{filter:drop-shadow(0 0 16px rgba(196,163,255,.45))}
      @keyframes bulb{0%,100%{opacity:.3;box-shadow:none}50%{opacity:1;box-shadow:0 0 10px 2px var(--c)}}
      .stub-notch{-webkit-mask:radial-gradient(circle 18px at 0 50%,#0000 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 18px at 100% 50%,#0000 98%,#000) right/51% 100% no-repeat;mask:radial-gradient(circle 18px at 0 50%,#0000 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 18px at 100% 50%,#0000 98%,#000) right/51% 100% no-repeat}
      .beam{transform-origin:top center;animation:sway 7s ease-in-out infinite alternate}@keyframes sway{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}
      .eq{width:4px;height:60%;border-radius:2px;background:linear-gradient(#9BB4FF,#F2A6D0);animation:eq 1.1s ease-in-out infinite}@keyframes eq{0%,100%{height:20%}50%{height:100%}}
      .marq{animation:marq 30s linear infinite}@keyframes marq{to{transform:translateX(-50%)}}
      .float{animation:floaty var(--dur,7s) ease-in-out var(--del,0s) infinite alternate}@keyframes floaty{from{transform:translateY(-8px) rotate(-4deg)}to{transform:translateY(10px) rotate(4deg)}}
      .rv{opacity:0;transform:translateY(24px);transition:opacity .75s cubic-bezier(.2,.7,.2,1) var(--d,0s),transform .75s cubic-bezier(.2,.7,.2,1) var(--d,0s)}.rv.in{opacity:1;transform:none}
      .travel{left:0;animation:travel 4.5s ease-in-out infinite alternate}@keyframes travel{to{left:calc(100% - 10px)}}
      .flowbg{background-size:300% 300%;animation:flowbg 14s ease infinite}@keyframes flowbg{50%{background-position:100% 50%}}
      .pop{animation:pop .35s cubic-bezier(.2,.7,.2,1) both}@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.98)}}
      .reveal{animation:rv .45s ease both}@keyframes rv{from{opacity:0;transform:translateY(10px)}}
      .ft-rail{background:linear-gradient(90deg,transparent,#9BB4FF 20%,#C4A3FF 50%,#F2A6D0 80%,transparent);box-shadow:0 0 18px 1px rgba(196,163,255,.55)}
      .ft-spark{position:absolute;top:-3px;left:0;width:140px;height:7px;border-radius:9999px;background:radial-gradient(closest-side,#fff,rgba(196,163,255,.6) 50%,transparent);animation:ftspark 7s ease-in-out infinite alternate}
      @keyframes ftspark{to{left:calc(100% - 140px)}}
      .ft-twk{opacity:.1;animation:fttwk 3.6s ease-in-out var(--d,0s) infinite}
      @keyframes fttwk{0%,100%{opacity:.08;transform:scale(.8)}50%{opacity:.9;transform:scale(1.4)}}
      .ft-link{position:relative}
      .ft-link::before{content:"";width:0;height:1px;background:linear-gradient(90deg,#9BB4FF,#F2A6D0);transition:width .3s ease}
      .ft-link:hover::before{width:14px}
      ::selection{background:#6D3DF266;color:#fff}
      html{scrollbar-width:thin;scrollbar-color:#6D3DF2 #0B1024}
      ::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:#0B1024}
      ::-webkit-scrollbar-thumb{background:linear-gradient(#6D3DF2,#C4A3FF,#FF6B2B);border-radius:9999px;border:2px solid #0B1024}
      .ez-static{background:linear-gradient(100deg,#fff,#C4A3FF 45%,#FF8E42);-webkit-background-clip:text;background-clip:text;color:transparent}
      .beam,.ft-spark,.float,.marq{will-change:transform}
      .cv{content-visibility:auto;contain-intrinsic-size:auto 900px}
      [data-off="1"] *{animation-play-state:paused!important}
      .edge-glow-l{animation:edgeSweep 4.8s ease-in-out infinite alternate;will-change:transform,opacity}
      .edge-glow-r{animation:edgeSweep 4.8s ease-in-out -2.4s infinite alternate;will-change:transform,opacity}
      @keyframes edgeSweep{0%{transform:translateY(-18%);opacity:.35}100%{transform:translateY(28%);opacity:.9}}
      .tilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.2,.7,.2,1);will-change:transform}
      .podium{display:grid;gap:.75rem}
      @media (min-width:640px){.podium{grid-template-columns:repeat(var(--n),minmax(0,1fr));align-items:end}}
      .rise-i{animation:rv .5s ease both;animation-delay:calc(var(--i,0)*70ms)}
      [data-perf="lite"] [class*="backdrop-blur"]{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      [data-perf="lite"] .beam,[data-perf="lite"] .ft-spark,[data-perf="lite"] .float,[data-perf="lite"] .tilt,[data-perf="lite"] .ft-twk{animation:none!important;transform:none!important;will-change:auto!important}
      [data-perf="lite"] .edge-glow-l,[data-perf="lite"] .edge-glow-r{animation:none!important;opacity:.75;filter:none!important}
      [data-perf="lite"] .rv{transition-duration:.25s!important}
      [data-perf="lite"] .arena3d-lite{transition:none!important}
      @media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.ez-grad,.bulb,.reveal,.beam,.eq,.marq,.float,.rise-i,.travel,.flowbg,.pop,.ft-spark,.ft-twk,.edge-glow-l,.edge-glow-r{animation:none}.rv{opacity:1;transform:none;transition:none}.bulb{opacity:.8}.tilt{transform:none}}`;
    document.head.append(style);
    return () => { style.remove(); };
  }, []);

  const section = "mx-auto w-full max-w-6xl overflow-x-clip px-4 py-12 sm:px-6 sm:py-16";

  return (
    <>
      <Preloader onComplete={() => setPreloaded(true)} />
      <SkyStage />
      <div
        ref={rootParallaxRef}
        className="relative z-10 min-h-screen overflow-x-clip text-[#F5F7FF] antialiased"
        style={{
          fontFamily: "var(--ez-font-sans)",
          background: "transparent",
        }}
      >
        <div ref={progRef} className="fixed left-0 top-0 z-[80] h-[3px] w-full origin-left bg-gradient-to-r from-[#6D3DF2] via-[#C4A3FF] to-[#FF6B2B]" style={{ transform: "scaleX(0)" }} aria-hidden="true" />

        {/* Navbar */}
        <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4 sm:pt-4">
          <nav className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-full border border-[#C4A3FF]/25 bg-[#0B1024]/82 py-2 pl-3 pr-2 shadow-[0_14px_40px_-14px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:px-5 sm:py-2.5 md:grid-cols-[1fr_auto_1fr]" aria-label="Main">
            <a href="#home" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <Logo className="h-9" />
              <span className="flex min-w-0 flex-col leading-none">
                <span className="ez-static truncate text-[15px] font-bold tracking-wide sm:text-lg">ESPLENDIDEZ '27</span>
                <span className="ez-static mt-1 truncate pb-0.5 text-[8.5px] font-medium tracking-wide sm:text-[9px]">
                  <span className="sm:hidden">Engineering &amp; Technology · USTM</span>
                  <span className="hidden sm:inline">Department of Engineering &amp; Technology - USTM</span>
                </span>
              </span>
            </a>
            <ul className="hidden items-center gap-1 md:flex">
              {NAV.map((n) => (
                <li key={n}><a href={`#${n.toLowerCase()}`} className="rounded-full px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white">{n}</a></li>
              ))}
            </ul>
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setHubOpen(true)}
                aria-label="Open quick arena console"
                className="ez-btn ez-btn-violet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#E9D5FF] sm:px-4 sm:py-2 sm:text-xs"
              >
                <Sparkles size={12} /> <span>Arenas</span>
              </button>
              <a {...regProps} className={`${btnGold} !px-5 !py-2 max-sm:hidden`}>Register <ArrowUpRight size={14} /></a>
              <button className="ez-btn ez-btn-violet grid h-11 w-11 shrink-0 place-items-center rounded-full md:hidden" onClick={() => setMenu(!menu)} aria-label="Toggle menu" aria-expanded={menu}>
                {menu ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </nav>
          <div className={`mx-auto max-w-6xl overflow-hidden rounded-3xl border border-[#C4A3FF]/25 bg-[#0B1024]/95 backdrop-blur-xl transition-all duration-300 md:hidden ${menu ? "mt-2 max-h-96 opacity-100" : "max-h-0 border-transparent opacity-0"}`}>
            <ul className="p-3">
              {NAV.map((n) => <li key={n}><a href={`#${n.toLowerCase()}`} onClick={() => setMenu(false)} className="block rounded-xl px-4 py-3 text-white hover:bg-white/5">{n}</a></li>)}
            </ul>
            <div className="flex gap-2 p-3 pt-0">
              <button type="button" onClick={() => { setMenu(false); setHubOpen(true); }} className={`${btnGhost} flex-1 !py-2.5 text-xs`}>Arena Hub</button>
              <a {...regProps} className={`${btnGold} flex-1 !py-2.5 text-xs`}>Register now</a>
            </div>
          </div>
        </header>

        {/* Hero with optimized cinema stage & video */}
        <Hero
          videoSrc={CONFIG.videoSrc}
          tagline={CONFIG.tagline}
          logo={<Logo className="h-12 sm:h-14" fallback={false} />}
          words={CAT_LIST}
          paused={!preloaded || teaser || Boolean(openCat) || hubOpen || regOpen}
          onTeaser={() => setTeaser(true)}
        />

        {/* Stats */}
        <div className="border-y border-white/10 bg-white/[0.02]">
          <div className="mx-auto max-w-6xl px-6 py-8">
            <div className="grid grid-cols-2 gap-y-6 md:grid-cols-4">
              {STATS.map(({ icon: Icon, value, label }) => (
                <div key={label} className="flex flex-col items-center gap-1 text-center">
                  <Icon size={16} className="text-[#FF8E42]" />
                  <span className={`text-2xl font-semibold ${silver}`}><CountUp value={value} /></span>
                  <span className="text-sm text-zinc-400">{label}</span>
                </div>
              ))}
            </div>
            <FestivalScaleSight />
            <div className="mt-6">
              <CrescentArchDivider />
            </div>
          </div>
        </div>

        {/* Events */}
        <section id="events" className={`${section} relative isolate`}>
          <SectionGlow />
          <ClassicalPillar side="right" />
          <SectionHead
            n="01"
            title="Events"
            scribble="spin a cassette or explore the arenas"
            sub={`${EVENTS.length} events across ${CAT_LIST.length} arenas. Spin any translucent arena tape or register directly below.`}
          />

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6 [&>*]:min-w-0">
            {CAT_LIST.map((c, i) => (
              <Reveal key={c} delay={i * 0.06} className={`h-full min-w-0 ${c === "Sports" ? "sm:col-span-2 lg:col-span-4" : "lg:col-span-2"}`}>
                <CategoryTile cat={c} big={c === "Sports"} paused3d={teaser || Boolean(openCat) || hubOpen || regOpen} onOpen={() => openCategory(c)} />
              </Reveal>
            ))}
          </div>

          {/* Interactive Fest Insights & Squad Fee Calculator */}
          <FestInsightsPanel
            liveMap={liveMap}
            activeCat={lineupCat}
            freeOnly={freeOnly}
            onSelectCat={(cat) => setLineupCat(cat)}
            onToggleFree={() => setFreeOnly((f) => !f)}
          />

          {/* Quick Glass Arena Console Decks */}
          <div className="mt-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FestCrest subtitle="QUICK ARENA CONSOLES" />
              </div>
              <button
                type="button"
                onClick={() => setHubOpen(true)}
                className="text-xs font-medium text-[#C4A3FF] underline decoration-[#C4A3FF]/40 underline-offset-4 hover:text-white"
              >
                Open Full Arena Hub →
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 [&>*]:min-w-0">
              {CAT_LIST.map((cat) => {
                const [c1, c2] = CAT[cat];
                return (
                  <CassetteCard
                    key={cat}
                    label={cat}
                    sub={CAT_SUB[cat]}
                    count={catEvents(cat).length}
                    badge="OPEN"
                    c1={c1}
                    c2={c2}
                    icon={CAT_ICON[cat]}
                    onClick={() => openCategory(cat)}
                  />
                );
              })}
            </div>
          </div>

          {/* Direct Event Lineup & 1-Click Registration Strip (Mobile-Safe) */}
          <div className="ez-glass mt-12 w-full min-w-0 overflow-hidden rounded-3xl p-4 sm:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <h3 className="text-xl font-semibold text-white">Direct Registration Directory</h3>
                <p className="text-xs text-zinc-400">Tap an event to inspect details, or hit Register right inside any card.</p>
              </div>
              <div className="relative w-full lg:max-w-xs">
                <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  value={evSearch}
                  onChange={(e) => setEvSearch(e.target.value)}
                  placeholder="Find an event (e.g. Futsal, Dance)..."
                  aria-label="Find an event"
                  className="w-full rounded-full border border-white/15 bg-white/[0.04] py-2 pl-9 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#C4A3FF]/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const active = lineupCat === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setLineupCat(c)}
                    className={`rounded-full border px-3.5 py-1 text-xs transition duration-300 ${
                      active
                        ? "border-transparent bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] font-semibold text-[#0B0B1A]"
                        : "border-white/15 bg-white/[0.03] text-zinc-300 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
              {freeOnly && (
                <button
                  type="button"
                  onClick={() => setFreeOnly(false)}
                  className="rounded-full border border-emerald-400/50 bg-emerald-400/15 px-3 py-1 text-xs font-medium text-emerald-200"
                >
                  Free Entries Only ✕
                </button>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
              {filteredEvents.map((e) => {
                const Icon = evIcon(e);
                const [c1] = CAT[e.cat];
                const feeText = liveFeeLabel(e, liveMap);
                return (
                  <div
                    key={e.id}
                    onPointerEnter={() => preloadEventImage(e)}
                    className="group flex w-full min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-2xl border border-white/[0.12] bg-white/[0.035] p-3 backdrop-blur-md transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#C4A3FF]/50 hover:bg-white/[0.07] sm:gap-3 sm:p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => openCategory(e.cat, e.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden text-left sm:gap-3"
                    >
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10" style={{ background: `${c1}1f`, color: c1 }}>
                        <Icon size={17} />
                        <img
                          src={e.image}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                          onError={(imgEvt) => { imgEvt.currentTarget.style.display = "none"; }}
                          className="absolute inset-0 h-full w-full object-cover opacity-85 transition duration-300 group-hover:scale-110"
                        />
                      </span>
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-[#E7D4FF]">
                          <span className="truncate">{e.name}</span>
                          {e.prizePool && (
                            <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                              ₹20K
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[11px] text-zinc-400">{e.cat} · {feeText}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: e.id }))}
                      className="shrink-0 rounded-full border border-[#C4A3FF]/45 bg-[#C4A3FF]/12 px-3 py-1.5 text-[11px] font-semibold text-[#E7D4FF] transition duration-300 hover:bg-gradient-to-r hover:from-[#B9C6FF] hover:to-[#E9A8D6] hover:text-[#0B0B1A]"
                    >
                      Register
                    </button>
                  </div>
                );
              })}
              {filteredEvents.length === 0 && (
                <p className="py-6 text-center text-sm text-zinc-500 sm:col-span-2 lg:col-span-3">
                  No matching events found. Try another keyword.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Stay tuned */}
        <section id="updates" className={`${section} relative isolate`}>
          <SectionGlow c1="196,163,255" c2="155,180,255" side="right" />
          <Reveal><UpdatesSign /></Reveal>
        </section>

        {/* Schedule */}
        <section id="schedule" className={`${section} cv relative isolate`}>
          <SectionGlow c1="143,211,255" c2="196,163,255" side="right" />
          <ClassicalPillar side="left" />
          <div className="relative flex items-start justify-between gap-4">
            <SectionHead n="02" title="Schedule" scribble="three days, five arenas" />
            <CelestialDial className="mt-2 shrink-0" />
          </div>
          <p className="mt-3 text-sm text-zinc-400">Timings are tentative and finalized directly with registered squads.</p>
          <div className="mt-8 grid grid-cols-3 gap-2 sm:gap-4" role="tablist">
            {SCHEDULE.map((d, i) => (
              <button key={d.day} role="tab" aria-selected={day === i} onClick={() => setDay(i)}
                className={`ez-btn rounded-2xl border p-3 sm:p-4 text-left ${day === i ? "border-[#FF6B2B]/70 bg-gradient-to-br from-[#6D3DF2]/25 via-[#0B1024]/90 to-[#FF6B2B]/15 shadow-[0_12px_28px_-14px_rgba(255,107,43,0.65)]" : "border-white/15 bg-[#0B1024]/70 hover:border-[#C4A3FF]/50"}`}>
                <span className={`block text-base font-bold sm:text-xl ${day === i ? silver : "text-zinc-200"}`}>{d.day}</span>
                <span className="mt-1 block text-[11px] text-zinc-300 sm:text-xs">{d.theme}</span>
                <span className="mt-2 hidden text-xs text-zinc-400 sm:block">{d.items.length} sessions</span>
              </button>
            ))}
          </div>

          <div key={day} className="reveal relative mt-12">
            <div className="absolute bottom-0 left-[22px] top-2 w-px bg-gradient-to-b from-[#8FD3FF] via-[#B4A4FF] to-[#9A7CFF]" aria-hidden="true" />
            {groups.map((g) => {
              const [SlotIcon, color] = SLOTS[g.slot];
              return (
                <div key={g.slot} className="relative pb-10 pl-16 last:pb-0">
                  <span className="absolute left-0 top-0 grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-[#0B0D12]" style={{ color, boxShadow: `0 0 0 5px ${color}1f` }}>
                    <SlotIcon size={18} />
                  </span>
                  <p className="pt-2.5 text-sm font-semibold" style={{ color }}>{g.slot}</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {g.items.map(([, label, Icon, hl], idx) => hl === "headliner" ? <Headliner key={label} /> : (
                      <div key={label} style={{ "--i": idx }} className={`rise-i flex items-center gap-3 rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-0.5 ${hl ? "border-[#C4A3FF]/50 bg-gradient-to-r from-[#9BB4FF]/10 to-[#F2A6D0]/10" : "border-white/10 bg-white/[0.035] hover:border-zinc-500/50"}`}>
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${color}1f`, color }}><Icon size={18} /></span>
                        <span className="text-white">{label}</span>
                        {hl && <span className="ml-auto shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-zinc-300">Highlight</span>}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <HeritageTimelineSection sectionClass={section} />

        <TrustedPartnersSection sectionClass={section} />

        {/* Contact & Interactive Venue Map */}
        <section id="contact" className={`${section} cv relative isolate`}>
          <SectionGlow c1="196,163,255" c2="143,211,255" side="right" />
          <div className="relative flex items-start justify-between gap-4">
            <SectionHead n="04" title="Contact" scribble="real humans reply here" />
            <StarCompass className="mt-2 shrink-0" />
          </div>

          <div id="venue" className="mt-8 rounded-3xl bg-gradient-to-br from-[#6D3DF2]/45 via-[#C4A3FF]/20 to-[#FF6B2B]/40 p-px">
            <div className="grid gap-6 overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#0B1024]/92 p-4 sm:p-8 lg:grid-cols-[1fr_1.45fr] lg:items-center">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#9BB4FF]/30 bg-[#9BB4FF]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9BB4FF]">
                  <MapPin size={13} /> Event Venue
                </span>
                <h3 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${silver}`}>
                  University of Science &amp; Technology Meghalaya (USTM)
                </h3>
                <p className="text-sm leading-relaxed text-zinc-300">
                  Techno City, Kling Road, Baridua, 9th Mile, Ri-Bhoi, Meghalaya 793101
                </p>
                <div className="flex flex-wrap gap-2 text-xs text-zinc-400">
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">21–23 Jan 2027</span>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">4R3W+6G Baridua, Meghalaya</span>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">School of Engineering &amp; Technology</span>
                </div>
                <div className="pt-1">
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=University+of+Science+and+Technology%2C+Meghalaya%2C+4R3W%2B6G+Baridua"
                    target="_blank"
                    rel="noreferrer"
                    className={btnGold}
                  >
                    <Navigation size={15} /> Open in Google Maps
                  </a>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#07080A]">
                <iframe
                  title="University of Science and Technology, Meghalaya — Esplendidez '27 Interactive Map"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3582.8740713390116!2d91.8463743!3d26.1030291!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x375af5ec820d8cdd%3A0x780f236aa96c8c46!2sUniversity%20of%20Science%20and%20Technology%2C%20Meghalaya!5e0!3m2!1sen!2sin!4v1798628617867!5m2!1sen!2sin"
                  className="h-[300px] w-full border-0 sm:h-[360px] lg:h-[380px]"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <a href={`mailto:${OFFICIAL.email}`} className={`${card} flex items-center gap-4 p-5`}><span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#9BB4FF]/25 to-[#F2A6D0]/25 text-[#C4A3FF]"><Mail size={20} /></span><div><p className="text-xs text-zinc-400">Official email</p><p className="text-white">{OFFICIAL.email}</p></div></a>
            <a href={`https://instagram.com/${OFFICIAL.insta}`} target="_blank" rel="noreferrer" className={`${card} flex items-center gap-4 p-5`}><span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#9BB4FF]/25 to-[#F2A6D0]/25 text-[#C4A3FF]"><Instagram size={20} /></span><div><p className="text-xs text-zinc-400">Instagram</p><p className="text-white">@{OFFICIAL.insta}</p></div></a>
          </div>
          <h3 className="mt-14 text-2xl font-semibold text-white">Student coordinators</h3>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {COORDINATORS.map((c) => (
              <div key={c.name} className={`${card} relative flex flex-col overflow-hidden p-6`}>
                <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C4A3FF] to-transparent" />
                <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0] font-semibold text-[#0B0B1A]">{c.name.split(" ").map((w) => w[0]).join("")}</span>
                <p className="text-lg font-semibold text-white">{c.name}</p>
                <p className="text-sm text-[#A9B6FF]">{c.role}</p>
                <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className={`${btnGold} mt-6`}><MessageCircle size={16} /> Message on WhatsApp</a>
              </div>
            ))}
          </div>
        </section>

        <Footer onOpenCat={(c) => openCategory(c)} onOpenLegal={(t) => setLegalTab(t)} />

        {teaser && <TeaserModal onClose={() => setTeaser(false)} />}
        {hubOpen && <CassetteHubModal onClose={() => setHubOpen(false)} onOpenCat={(c) => openCategory(c)} />}
        {legalTab && <LegalModal activeTab={legalTab} onTabChange={setLegalTab} onClose={() => setLegalTab(null)} />}
        {openCat && (
          <CategoryPanel
            cat={openCat}
            initialId={modalState?.id}
            liveMap={liveMap}
            onCat={(c) => openCategory(c)}
            onClose={() => openCategory(null)}
          />
        )}
      </div>
    </>
  );
}
