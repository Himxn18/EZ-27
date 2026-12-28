import React, { useEffect, useMemo, useRef, useState } from "react";
import Hero from "./Hero";
import ThemeToggle from "./ThemeToggle";
import FooterStage from "./Footerstage";
import Preloader from "./Preloader";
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
  { icon: Users, value: "5,000+", label: "Visitors" },
  { icon: Trophy, value: "₹1.5 Lakh+", label: "Prize money" },
  { icon: Cpu, value: "24", label: "Open events" },
  { icon: Building2, value: "40+", label: "Universities" },
];

const CATEGORIES = ["All", "Sports", "Esports", "Technical", "Cultural", "Literary"];

const EVENTS = [
  { id: 1, cat: "Sports", name: "Futsal", image: "/events/futsal.webp", badge: "1st prize ₹7,500", p1: "₹7,500", p2: "₹4,000", p3: "₹2,500", note: "₹100 / player (5–7 players)" },
  { id: 4, cat: "Sports", name: "Tug of War", image: "/events/tug-of-war.jpg", badge: "1st prize ₹5,000", p1: "₹5,000", p2: "₹3,000", p3: "", note: "Whole team entry ₹700" },
  { id: 5, cat: "Sports", name: "Badminton", image: "/events/badminton.jpg", badge: "1st prize ₹3,500", p1: "₹3,500", p2: "₹2,500", p3: "₹1,500", note: "Doubles entry ₹400" },
  { id: 6, cat: "Sports", name: "Volleyball", image: "/events/volleyball.jpg", badge: "1st prize ₹5,000", p1: "₹5,000", p2: "₹3,000", p3: "₹2,000", note: "Whole team entry ₹700" },
  { id: 8, cat: "Sports", name: "Arm Wrestling", image: "/events/arm-wrestling.jpg", badge: "1st prize ₹2,500", p1: "₹2,500", p2: "₹1,500", p3: "", note: "Entry fee ₹300" },
  { id: 9, cat: "Sports", name: "Power Lifting", image: "/events/power-lifting.jpg", badge: "1st prize ₹3,000", p1: "₹3,000", p2: "₹2,000", p3: "", note: "Entry fee ₹500" },
  { id: 23, cat: "Sports", name: "Chess", image: "/events/chess.jpg", badge: "Entry fee ₹300", p1: "", p2: "", p3: "", note: "Entry fee ₹300" },
  { id: 10, cat: "Esports", name: "BGMI", image: "/events/bgmi.jpg", badge: "No entry fee", p1: "₹5,000", p2: "₹3,000", p3: "₹2,000", note: "No registration fee" },
  { id: 11, cat: "Esports", name: "Mobile Legends", image: "/events/ml.jpg", badge: "No entry fee", p1: "₹4,500", p2: "₹2,500", p3: "₹1,500", note: "No registration fee" },
  { id: 30, cat: "Esports", name: "RC24", image: "/events/rc24.webp", badge: "No entry fee", p1: "", p2: "", p3: "", note: "No registration fee" },
  { id: 12, cat: "Esports", name: "FIFA", image: "/events/fifa.webp", badge: "1st prize ₹2,000", p1: "₹2,000", p2: "₹1,500", p3: "₹500", note: "Entry fee ₹250" },
  { id: 24, cat: "Esports", name: "E - Football", image: "/events/efootball.webp", badge: "Entry fee ₹250", p1: "", p2: "", p3: "", note: "Entry fee ₹250" },
  { id: 13, cat: "Technical", name: "Coding Competition", image: "/events/coding.webp", badge: "1st prize ₹1,500", p1: "₹1,500", p2: "₹1,000", p3: "₹500", note: "Entry fee ₹300" },
  { id: 25, cat: "Technical", name: "Build-o-mania", image: "/events/build-o-mania.webp", badge: "Team fee ₹300", p1: "", p2: "", p3: "", note: "Team fee ₹300" },
  { id: 26, cat: "Technical", name: "Ideathon", image: "/events/ideathon.webp", badge: "Team fee ₹400", p1: "", p2: "", p3: "", note: "Team fee ₹400" },
  { id: 27, cat: "Technical", name: "Circuit Building", image: "/events/circuit-building.webp", badge: "Team fee ₹350", p1: "", p2: "", p3: "", note: "Team fee ₹350" },
  { id: 15, cat: "Technical", name: "Robotics", image: "/events/robot-war.webp", badge: "1st prize ₹5,500", p1: "₹5,500", p2: "₹4,500", p3: "", note: "" },
  { id: 16, cat: "Literary", name: "Debate", image: "/events/debate.webp", badge: "1st prize ₹4,000", p1: "₹4,000", p2: "₹2,000", p3: "", note: "Entry fee ₹300" },
  { id: 17, cat: "Literary", name: "Quiz", image: "/events/quiz.webp", badge: "1st prize ₹3,000", p1: "₹3,000", p2: "₹2,000", p3: "", note: "Entry fee ₹350 · 3rd place: certificate only" },
  { id: 18, cat: "Cultural", name: "Dance Competition", image: "/events/dance.webp", badge: "1st prize ₹4,000+ & momento", p1: "₹4,000+ & momento", p2: "₹3,000+ & momento", p3: "₹2,000+ & momento", note: "Solo ₹400 · Group ₹600" },
  { id: 19, cat: "Cultural", name: "Singing Competition", image: "/events/singing.webp", badge: "1st prize ₹3,000", p1: "₹3,000", p2: "₹2,000", p3: "₹1,000", note: "Entry fee ₹300" },
  { id: 20, cat: "Cultural", name: "Fashion Show", image: "/events/fashion-show.webp", badge: "Entry fee ₹500", p1: "", p2: "", p3: "", note: "Entry fee ₹500 · Prize details soon" },
  { id: 21, cat: "Cultural", name: "Cosplay", image: "/events/cosplay.webp", badge: "1st prize ₹5,500", p1: "₹5,500", p2: "₹3,500", p3: "", note: "Entry fee ₹400" },
  { id: 28, cat: "Cultural", name: "Golden Night", image: "/events/golden-night.webp", badge: "Single ₹150 · Double ₹200", p1: "", p2: "", p3: "", note: "Entry pass: Single ₹150, Double ₹200" },
];

const SCHEDULE = [
  {
    day: "Day 1", theme: "Opening", items: [
      ["Morning", "Opening Ceremony & Check-in", Sparkles, true], ["Forenoon", "Chess & Coding rounds", Code],
      ["Afternoon", "BGMI · Mobile Legends · RC24 · FIFA", Gamepad2],
      ["Evening", "Robotics · Build-o-mania · Circuit Building", Cpu], ["Evening", "Singing · Fashion selection", Mic],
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

const NAV = ["Home", "Events", "Updates", "Schedule", "About", "Contact"];
const waLink = (p) => `https://wa.me/${p}?text=${encodeURIComponent(CONFIG.waMessage)}`;
const regProps = CONFIG.registerUrl ? { href: CONFIG.registerUrl, target: "_blank", rel: "noreferrer" } : { href: "#events" };

/* ============ Style tokens ============ */
const silver = "bg-gradient-to-r from-white via-zinc-100 to-[#B8C2FF] bg-clip-text text-transparent";
const card = "rounded-2xl border border-white/10 bg-white/[0.035] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.02)] transition-all duration-300 hover:border-zinc-500/50";
const btnGold = "inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] px-6 py-3 text-sm font-semibold text-[#0B0B1A] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#A9A4FF]/25";
const btnGhost = "inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-medium text-white transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-zinc-400/60 hover:bg-white/5";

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
        <div className="relative flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className={`text-4xl font-semibold tracking-tight sm:text-5xl ${silver}`}>{title}</h2>
          {scribble && (
            <span className="rotate-[-2deg] text-xl text-[#C4A3FF]/85 sm:text-2xl" style={{ fontFamily: "'Caveat', cursive" }}>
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

function Headliner() {
  const [bad, setBad] = useState(false);
  return (
    <div className="rounded-3xl bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0] p-px shadow-[0_0_60px_-20px_rgba(196,163,255,0.6)] sm:col-span-2">
      <div className="relative min-h-[18rem] overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#0B0C12]">
        {!bad && <img src={CONFIG.artistImage} alt="" onError={() => setBad(true)} className="absolute inset-0 h-full w-full object-cover opacity-60" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C12] via-[#0B0C12]/60 to-[#0B0C12]/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C12]/90 via-[#0B0C12]/40 to-transparent" />
        <div className="beam absolute -top-6 left-[18%] h-[130%] w-44 bg-gradient-to-b from-white/25 to-transparent blur-md" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
        <div className="beam absolute -top-6 right-[14%] h-[130%] w-44 bg-gradient-to-b from-[#C4A3FF]/30 to-transparent blur-md [animation-direction:alternate-reverse]" style={{ clipPath: "polygon(42% 0,58% 0,100% 100%,0 100%)" }} aria-hidden="true" />
        <div className="relative flex min-h-[18rem] flex-col justify-end p-6 sm:p-10">
          <div className="absolute right-6 top-6 flex h-8 items-end gap-1 sm:right-10 sm:top-8" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => <span key={i} className="eq" style={{ animationDelay: `${i * 0.15}s` }} />)}
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-medium text-white"><Star size={12} className="text-[#F2A6D0]" /> Headliner</span>
          <h3 className="ez-grad mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">Main Artist Show</h3>
          <p className="mt-3 max-w-md text-sm text-zinc-200 sm:text-base">Day 3 closes with the headline performance. Keep an eye on our Instagram for the reveal.</p>
          <span className="mt-5 inline-flex w-fit items-center gap-2 text-sm text-zinc-300"><Moon size={14} className="text-[#9A7CFF]" /> Day 3 · Night</span>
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
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button onClick={() => setLit(!lit)} aria-pressed={lit} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-400/60">
                <Lightbulb size={14} className={lit ? "text-[#F2A6D0]" : "text-zinc-400"} /> {lit ? "Lights on" : "Tap to switch the lights on"}
              </button>
              <span className="rotate-[-2deg] text-base text-[#E7D4FF]/75" style={{ fontFamily: "'Caveat', cursive" }}>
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
const EV_ICON = {
  Futsal: Target, "Tug of War": Flag, Badminton: Zap, Volleyball: Medal, "Arm Wrestling": Swords, "Power Lifting": Dumbbell, Chess: Brain,
  BGMI: Crosshair, "Mobile Legends": Swords, RC24: Trophy, FIFA: Gamepad2, "E - Football": Gamepad2,
  "Coding Competition": Code, "Build-o-mania": Wrench, Ideathon: Lightbulb, "Circuit Building": Cpu, Robotics: Bot,
  Debate: BookOpen, Quiz: Brain, "Dance Competition": Music, "Singing Competition": Mic, "Fashion Show": Shirt, Cosplay: Crown, "Golden Night": Sparkles,
};
const CAT_LIST = CATEGORIES.slice(1);
const evIcon = (e) => EV_ICON[e.name] || CAT_ICON[e.cat];
const catEvents = (c) => EVENTS.filter((e) => e.cat === c);
const rupees = (str) => (String(str || "").match(/₹\s?[\d,]+/g) || []).map((m) => Number(m.replace(/[^\d]/g, "")));
const fmt = (n) => `₹${n.toLocaleString("en-IN")}`;
const topPrize = (c) => Math.max(0, ...catEvents(c).flatMap((e) => rupees(e.p1)));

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

function CategoryTile({ cat, big, onOpen }) {
  const list = catEvents(cat), [c1, c2] = CAT[cat], Icon = CAT_ICON[cat];
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    ref.current.style.setProperty("--cx", `${x}px`); ref.current.style.setProperty("--cy", `${y}px`);
    if (e.pointerType === "mouse") {
      ref.current.style.setProperty("--ry", `${(x / r.width - 0.5) * 6}deg`);
      ref.current.style.setProperty("--rx", `${-(y / r.height - 0.5) * 6}deg`);
    }
  };
  const leave = () => { ref.current.style.setProperty("--rx", "0deg"); ref.current.style.setProperty("--ry", "0deg"); };
  const shown = list.slice(0, big ? 7 : 4);
  return (
    <button ref={ref} onPointerMove={move} onPointerLeave={leave} onClick={onOpen} aria-label={`Open ${cat} events`}
      className="tilt group relative block h-full w-full rounded-3xl p-px text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C4A3FF]"
      style={{ background: `linear-gradient(135deg,${c1}99,rgba(255,255,255,0.08) 45%,${c2}88)` }}>
      <span className="relative flex h-full min-h-[17rem] flex-col overflow-hidden rounded-[calc(1.5rem-1px)] bg-[#0B0D13] p-7 sm:p-8">
        <span className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-500 group-hover:opacity-100" style={{ background: `radial-gradient(ellipse at 100% 0%, ${c1}30, transparent 60%), radial-gradient(ellipse at 0% 100%, ${c2}22, transparent 55%)` }} />
        <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: "radial-gradient(260px circle at var(--cx,50%) var(--cy,50%), rgba(255,255,255,0.08), transparent 70%)" }} />
        <Icon aria-hidden="true" size={220} strokeWidth={0.6} className="pointer-events-none absolute -bottom-10 -right-10 transition-transform duration-700 group-hover:-rotate-6 group-hover:scale-110" style={{ color: c1, opacity: 0.12 }} />
        <span className="relative flex items-start justify-between">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/[0.05]" style={{ color: c1, boxShadow: `0 0 30px -8px ${c1}` }}><Icon size={26} /></span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {list.length} open
          </span>
        </span>
        <span className={`relative mt-6 block pb-1 font-semibold tracking-tight ${silver} ${big ? "text-4xl sm:text-5xl" : "text-3xl"}`}>{cat}</span>
        <span className="relative mt-1 block text-sm text-zinc-400">{CAT_TAG[cat]}</span>
        <span className="relative mt-5 flex flex-wrap gap-2">
          {shown.map((e) => <span key={e.id} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-zinc-300">{e.name}</span>)}
          {list.length > shown.length && <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400">+{list.length - shown.length} more</span>}
        </span>
        <span className="relative mt-auto flex items-end justify-between pt-8">
          <span><span className="block text-xs text-zinc-400">Top prize up to</span><span className="ez-static text-2xl font-bold">{fmt(topPrize(cat))}</span></span>
          <span className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-full border border-white/20 text-white transition-colors duration-300 group-hover:text-[#0B0B1A]">
            <span className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `linear-gradient(135deg,${c1},${c2})` }} />
            <ArrowUpRight size={18} className="relative" />
          </span>
        </span>
      </span>
    </button>
  );
}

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

function EventBanner({ ev }) {
  const sources = useMemo(() => bannerCandidates(ev.image, ev.name), [ev.image, ev.name]);
  const [idx, setIdx] = useState(0);
  const [c1, c2] = CAT[ev.cat], Icon = evIcon(ev);
  const src = idx < sources.length ? sources[idx] : null;
  return (
    <div
      className="relative flex min-h-[12rem] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-2 sm:min-h-[15rem] sm:p-3"
      style={{ background: `linear-gradient(135deg, ${c1}30, #0B0D14 55%, ${c2}28)` }}
    >
      {src ? (
        <>
          {/* Soft ambient backdrop matching the poster's own colors so portrait/square posters never show empty black bars */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <div className="pointer-events-none absolute inset-0 bg-[#090B11]/55" aria-hidden="true" />
          {/* Complete uncropped artwork cleanly centered */}
          <img
            src={src}
            alt={ev.name}
            onError={() => setIdx((i) => i + 1)}
            className="relative z-10 h-auto max-h-[19rem] w-auto max-w-full rounded-xl object-contain shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:max-h-[24rem]"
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

function Podium({ ev, c1, c2 }) {
  const list = [[1, "1st prize", ev.p1], [2, "2nd prize", ev.p2], [3, "3rd prize", ev.p3]].filter(([, , v]) => v);
  const col = { 1: "sm:col-start-2", 2: "sm:col-start-1", 3: "sm:col-start-3" };
  const h = { 1: "sm:min-h-[8.5rem]", 2: "sm:min-h-[7rem]", 3: "sm:min-h-[6rem]" };
  return (
    <dl className="podium mt-6 text-sm" style={{ "--n": list.length }}>
      {list.map(([r, k, v]) => (
        <div key={r} className={`flex flex-col justify-end rounded-2xl border p-4 sm:row-start-1 ${col[r]} ${h[r]} ${r === 1 ? "border-transparent text-[#0B0B1A]" : "border-white/10 bg-white/[0.03]"}`}
          style={r === 1 ? { background: `linear-gradient(135deg,${c1},${c2})`, boxShadow: `0 18px 40px -18px ${c1}` } : undefined}>
          <dt className={`flex items-center gap-1.5 ${r === 1 ? "text-[#0B0B1A]/70" : "text-zinc-400"}`}>{r === 1 ? <Crown size={14} /> : <Medal size={14} />}{k}</dt>
          <dd className={`mt-1 font-semibold ${r === 1 ? "" : "text-white"}`}>{v}</dd>
        </div>
      ))}
    </dl>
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
                const I = evIcon(e), on = e.id === ev.id, top = Math.max(0, ...rupees(e.p1));
                return (
                  <button key={e.id} onClick={(evt) => { setSel(e.id); const n = navRef.current, b = evt.currentTarget; if (n) n.scrollTo({ left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }} aria-current={on} className={`flex shrink-0 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all duration-300 ${on ? "border-transparent text-white" : "border-white/10 text-zinc-300 hover:border-zinc-500/50"}`}
                    style={on ? { background: `linear-gradient(135deg,${c1}33,${c2}22)`, boxShadow: `inset 0 0 0 1px ${c1}88` } : undefined}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${c1}1f`, color: c1 }}><I size={16} /></span>
                    <span className="min-w-0">
                      <span className="block whitespace-nowrap text-sm font-medium md:whitespace-normal">{e.name}</span>
                      <span className="block whitespace-nowrap text-xs text-zinc-400">{liveFeeLabel(e, liveMap)}{top ? ` · Top ${fmt(top)}` : ""}</span>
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
              {ev.p1 ? <Podium ev={ev} c1={c1} c2={c2} />
                : <p className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-300">Registration is live for {ev.name} ({feeText}). Prize details will be shared by the coordinators.</p>}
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

function Footer({ onOpenCat }) {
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

      <div className="relative mx-auto max-w-6xl px-6">
        <div className="rounded-[2rem] bg-gradient-to-r from-[#9BB4FF]/70 via-white/10 to-[#F2A6D0]/70 p-px shadow-[0_0_80px_-24px_rgba(196,163,255,0.7)]">
          <div className="relative flex flex-col items-start justify-between gap-8 overflow-hidden rounded-[calc(2rem-1px)] bg-[#0B0C12]/95 px-7 py-10 sm:px-12 sm:py-12 lg:flex-row lg:items-center">
            <div className="flowbg pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(120deg,#12152B,#2A1F4D 30%,#3A1F44 55%,#12152B 80%)" }} aria-hidden="true" />
            <div className="relative max-w-xl">
              <span className="inline-block rotate-[-1.5deg] text-xl text-[#E9A8D6]" style={{ fontFamily: "'Caveat', cursive" }}>see you at the arena —</span>
              <h3 className="ez-grad mt-1 pb-1 text-3xl font-bold leading-tight sm:text-5xl">The stage is set. Your team is next.</h3>
              <p className="mt-3 text-zinc-300">Pick an event, register your squad in under two minutes, and receive your QR Hall Ticket straight to your inbox.</p>
            </div>
            <div className="relative flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <a {...regProps} className={btnGold}>Register now <ArrowUpRight size={16} /></a>
              <a href={waLink(COORDINATORS[0].phone)} target="_blank" rel="noreferrer" className={btnGhost}><MessageCircle size={16} /> Ask a coordinator</a>
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <Logo className="h-14" fallback={false} />
              <p className="ez-static text-2xl font-extrabold tracking-wide">ESPLENDIDEZ '27</p>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400">{CONFIG.tagline}</p>
            <p className="mt-3 text-lg text-[#C4A3FF]/85" style={{ fontFamily: "'Caveat', cursive" }}>
              built between late-night classes, chai runs &amp; loud speakers at USTM
            </p>
            <div className="mt-6 flex gap-3">
              {socials.map((s) => (
                <a key={s.label} href={s.href} aria-label={s.label} {...(s.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                  className="group relative grid h-11 w-11 place-items-center rounded-full border border-white/15 text-zinc-300 transition-all duration-300 hover:-translate-y-1 hover:border-[#C4A3FF]/70 hover:text-white hover:shadow-[0_0_28px_-4px_rgba(196,163,255,0.8)]">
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
            <a href="https://himankashyap.vercel.app" target="_blank" rel="noreferrer" className="ez-static font-semibold underline decoration-white/20 underline-offset-4 transition hover:decoration-[#C4A3FF]">Himan Kashyap</a>
          </p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: 29 }))} className="text-zinc-500 underline decoration-white/15 underline-offset-4 transition hover:text-amber-300">Test ₹1</button>
            <a href="/admin" className="text-zinc-500 underline decoration-white/15 underline-offset-4 transition hover:text-zinc-200">Organiser Panel</a>
            <a href="#home" aria-label="Back to top" className="group inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-zinc-300 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C4A3FF]/70 hover:text-white hover:shadow-[0_0_28px_-6px_rgba(196,163,255,0.8)]">
              Back to top <ArrowUp size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

const HUB_CARDS = [
  { id: "events", label: "ARENAS & EVENTS", sub: "24 fest competitions", c1: "#9333EA", c2: "#E9A8D6", icon: Trophy, badge: "SIDE A · 01", href: "#events" },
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
            className="inline-flex items-center gap-1.5 rounded-full border border-[#9BB4FF]/55 bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0B0B1A] shadow-[0_0_24px_-6px_rgba(196,163,255,0.7)] transition hover:scale-105"
          >
            Register <ArrowUpRight size={13} />
          </a>
        </div>

        <p className="text-center text-lg text-[#D8B4FE]/90 sm:text-xl" style={{ fontFamily: "'Caveat', cursive" }}>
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
              ARENA TAPES · 24 OPEN EVENTS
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
                  sub={`Top ${fmt(topPrize(cat))}`}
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

/* ============ App ============ */
export default function App() {
  const [modalState, setModalState] = useState(null); // { cat, id? }
  const [menu, setMenu] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [day, setDay] = useState(0);
  const [lineupCat, setLineupCat] = useState("All");
  const [evSearch, setEvSearch] = useState("");
  const [liveMap, setLiveMap] = useState({});
  const progRef = useRef(null);
  const rootParallaxRef = useRef(null);
  const [teaser, setTeaser] = useState(false);
  const [preloaded, setPreloaded] = useState(false);

  const openCat = modalState?.cat || null;
  const openCategory = (cat, initialId = null) => setModalState(cat ? { cat, id: initialId } : null);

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
    return EVENTS.filter((e) => (lineupCat === "All" || e.cat === lineupCat) && (!q || `${e.name} ${e.cat} ${e.note}`.toLowerCase().includes(q)));
  }, [lineupCat, evSearch]);

  useEffect(() => {
    let raf;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
        if (progRef.current) progRef.current.style.transform = `scaleX(${ratio})`;
        if (rootParallaxRef.current) rootParallaxRef.current.style.setProperty("--ez-sy", ratio.toFixed(4));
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
      ::selection{background:#C4A3FF55;color:#fff}
      html{scrollbar-width:thin;scrollbar-color:#6a5fb5 #07080A}
      ::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:#07080A}
      ::-webkit-scrollbar-thumb{background:linear-gradient(#9BB4FF,#C4A3FF,#F2A6D0);border-radius:9999px;border:2px solid #07080A}
      .ez-static{background:linear-gradient(100deg,#fff,#9BB4FF 35%,#C4A3FF 65%,#F2A6D0);-webkit-background-clip:text;background-clip:text;color:transparent}
      .beam,.ft-spark,.float,.marq{will-change:transform}
      .cv{content-visibility:auto;contain-intrinsic-size:auto 900px}
      [data-off="1"] *{animation-play-state:paused!important}
      .tilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.2,.7,.2,1);will-change:transform}
      .podium{display:grid;gap:.75rem}
      @media (min-width:640px){.podium{grid-template-columns:repeat(var(--n),minmax(0,1fr));align-items:end}}
      .rise-i{animation:rv .5s ease both;animation-delay:calc(var(--i,0)*70ms)}
      @media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.ez-grad,.bulb,.reveal,.beam,.eq,.marq,.float,.rise-i,.travel,.flowbg,.pop,.ft-spark,.ft-twk{animation:none}.rv{opacity:1;transform:none;transition:none}.bulb{opacity:.8}.tilt{transform:none}}`;
    document.head.append(style);
    return () => { style.remove(); };
  }, []);

  const section = "mx-auto w-full max-w-6xl overflow-x-clip px-6 py-24";

  return (
    <>
      <Preloader onComplete={() => setPreloaded(true)} />
      <div
        ref={rootParallaxRef}
        className="relative min-h-screen text-zinc-300 antialiased"
        style={{
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
          background: "radial-gradient(900px 500px at 15% -5%, rgba(143,156,255,0.09), transparent 60%), radial-gradient(800px 500px at 100% 30%, rgba(242,166,208,0.05), transparent 60%), linear-gradient(#07080A, #0D0F14 60%, #07080A)",
        }}
      >
        <div ref={progRef} className="fixed left-0 top-0 z-[80] h-[3px] w-full origin-left bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0]" style={{ transform: "scaleX(0)" }} aria-hidden="true" />

        {/* Navbar */}
        <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4 sm:pt-4">
          <nav className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-full border border-white/10 bg-[#07080A]/80 py-2 pl-3 pr-2 shadow-lg shadow-black/40 backdrop-blur-md sm:px-5 sm:py-2.5 md:grid-cols-[1fr_auto_1fr]" aria-label="Main">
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
                aria-label="Open mixtapes hub"
                className="inline-flex items-center gap-1 rounded-full border border-[#C4A3FF]/40 bg-[#C4A3FF]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#E9D5FF] transition hover:border-[#C4A3FF] hover:bg-[#C4A3FF]/20 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs"
              >
                <Sparkles size={12} /> <span className="sm:hidden">Tapes</span><span className="hidden sm:inline">Mixtapes</span>
              </button>
              <a {...regProps} className={`${btnGold} !px-5 !py-2 max-sm:hidden`}>Register <ArrowUpRight size={14} /></a>
              <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 md:hidden" onClick={() => setMenu(!menu)} aria-label="Toggle menu" aria-expanded={menu}>
                {menu ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </nav>
          <div className={`mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-[#07080A]/95 transition-all duration-300 md:hidden ${menu ? "mt-2 max-h-96 opacity-100" : "max-h-0 border-transparent opacity-0"}`}>
            <ul className="p-3">
              {NAV.map((n) => <li key={n}><a href={`#${n.toLowerCase()}`} onClick={() => setMenu(false)} className="block rounded-xl px-4 py-3 text-white hover:bg-white/5">{n}</a></li>)}
            </ul>
            <div className="flex gap-2 p-3 pt-0">
              <button type="button" onClick={() => { setMenu(false); setHubOpen(true); }} className={`${btnGhost} flex-1 !py-2.5 text-xs`}>Mixtapes Hub</button>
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
          paused={!preloaded || teaser}
          onTeaser={() => setTeaser(true)}
        />

        {/* Stats */}
        <div className="border-y border-white/10 bg-white/[0.02]">
          <div className="mx-auto max-w-6xl px-6 py-8">
            <div className="grid grid-cols-2 gap-y-6 md:grid-cols-4">
              {STATS.map(({ icon: Icon, value, label }) => (
                <div key={label} className="flex flex-col items-center gap-1 text-center">
                  <Icon size={16} className="text-[#A9B6FF]" />
                  <span className={`text-2xl font-semibold ${silver}`}><CountUp value={value} /></span>
                  <span className="text-sm text-zinc-400">{label}</span>
                </div>
              ))}
            </div>
            <div className="mt-5">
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

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {CAT_LIST.map((c, i) => (
              <Reveal key={c} delay={i * 0.06} className={`h-full ${c === "Sports" ? "sm:col-span-2 lg:col-span-4" : "lg:col-span-2"}`}>
                <CategoryTile cat={c} big={c === "Sports"} onOpen={() => openCategory(c)} />
              </Reveal>
            ))}
          </div>

          {/* Translucent Retro Cassette Mixtapes Strip */}
          <div className="mt-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FestCrest subtitle="ARENA MIXTAPES · SIDE A" />
              </div>
              <button
                type="button"
                onClick={() => setHubOpen(true)}
                className="text-xs font-medium text-[#C4A3FF] underline decoration-[#C4A3FF]/40 underline-offset-4 hover:text-white"
              >
                Open Full Cassette Hub →
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {CAT_LIST.map((cat) => {
                const [c1, c2] = CAT[cat];
                return (
                  <CassetteCard
                    key={cat}
                    label={cat}
                    sub={`Top ${fmt(topPrize(cat))}`}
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

          {/* Direct Event Lineup & 1-Click Registration Strip */}
          <div className="mt-14 rounded-3xl border border-white/10 bg-[#0A0C12]/90 p-5 sm:p-7">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-xl font-semibold text-white">Direct Registration Directory</h3>
                <p className="text-xs text-zinc-400">Pick any event directly — live fees calculate automatically in the form.</p>
              </div>
              <div className="relative w-full max-w-xs">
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
                    className={`rounded-full border px-3.5 py-1 text-xs transition ${
                      active
                        ? "border-transparent bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] font-semibold text-[#0B0B1A]"
                        : "border-white/15 bg-white/[0.03] text-zinc-300 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((e) => {
                const Icon = evIcon(e);
                const [c1] = CAT[e.cat];
                const feeText = liveFeeLabel(e, liveMap);
                return (
                  <div
                    key={e.id}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 transition hover:border-[#C4A3FF]/45 hover:bg-white/[0.05]"
                  >
                    <button
                      type="button"
                      onClick={() => openCategory(e.cat, e.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${c1}1f`, color: c1 }}>
                        <Icon size={17} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-white group-hover:text-[#E7D4FF]">{e.name}</span>
                        <span className="block truncate text-[11px] text-zinc-400">{e.cat} · {feeText}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent("ez-register", { detail: e.id }))}
                      className="shrink-0 rounded-full border border-[#C4A3FF]/40 bg-[#C4A3FF]/10 px-3 py-1.5 text-[11px] font-semibold text-[#E7D4FF] transition hover:bg-gradient-to-r hover:from-[#B9C6FF] hover:to-[#E9A8D6] hover:text-[#0B0B1A]"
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
          <div className="mt-8 grid grid-cols-3 gap-3" role="tablist">
            {SCHEDULE.map((d, i) => (
              <button key={d.day} role="tab" aria-selected={day === i} onClick={() => setDay(i)}
                className={`rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5 ${day === i ? "border-[#A9B6FF]/60 bg-gradient-to-br from-[#9BB4FF]/15 to-[#F2A6D0]/10" : "border-white/10 hover:border-zinc-500/50"}`}>
                <span className={`block text-xl font-semibold ${day === i ? silver : "text-zinc-300"}`}>{d.day}</span>
                <span className="mt-1 block text-xs text-zinc-400">{d.theme}</span>
                <span className="mt-2 hidden text-xs text-zinc-500 sm:block">{d.items.length} sessions</span>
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

        {/* About */}
        <section id="about" className={`${section} relative isolate cv`}>
          <SectionGlow c1="242,166,208" c2="155,180,255" />
          <ClassicalPillar side="right" />
          <FloatIcons show="block opacity-45 sm:opacity-100" items={[
            { Icon: Star, pos: "right-3 top-4 sm:right-[4%] sm:top-16", depth: 0, dur: 8 },
            { Icon: Sparkles, pos: "left-3 bottom-6 sm:left-[2%] sm:bottom-28", depth: 0, dur: 7, del: 1 },
          ]} />
          <div className="grid gap-14 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <Reveal>
                <div className="mb-3 flex items-center gap-3">
                  <PhoenixCrystal size={52} />
                  <FestCrest subtitle="HERITAGE CHAPTER · 2011 → 2027" />
                </div>
                <h2 className="text-4xl leading-[1.12] tracking-tight sm:text-6xl">
                  <span className="block font-light text-zinc-300">The baton passes to</span>
                  <span className={`block pb-1 italic font-semibold ${silver}`} style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "1.12em" }}>
                    USTM's first engineering batch.
                  </span>
                </h2>
              </Reveal>
              <Reveal delay={0.1}>
                <div className="mt-8 max-w-xl space-y-5 text-lg font-light leading-relaxed text-zinc-300">
                  <p>Esplendidez began in 2011 and, through 2026, was organised by the Engineering Department of RIST. Fifteen editions turned it into a proving ground where students test themselves on real problems in code, hardware, sport and performance.</p>
                  <p>In 2027, the fest enters a new chapter at the University of Science &amp; Technology Meghalaya — led completely by USTM's first engineering batch, carrying the legacy forward while building everything fresh with their own hands.</p>
                </div>
                <div className="mt-7 max-w-xl rounded-2xl border border-[#C4A3FF]/25 bg-[#0C0E16]/80 p-5">
                  <p className="text-base italic leading-relaxed text-zinc-200" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                    "Every fixture sheet, extension cord, poster, and registration flow here came out of late-night batch meetings and stubborn pride in putting on something real."
                  </p>
                  <p className="mt-2 text-lg text-[#C4A3FF]" style={{ fontFamily: "'Caveat', cursive" }}>
                    — Batch of '27, Dept. of Engineering &amp; Technology, USTM
                  </p>
                </div>
              </Reveal>
            </div>
            <div className="lg:col-span-5">
              <Reveal delay={0.15}>
                <div className="space-y-4">
                  <div className={`${card} p-6`}>
                    <p className="text-3xl font-bold text-zinc-200">2011–2026</p>
                    <p className="mt-1 text-lg font-medium text-white">RIST</p>
                    <p className="mt-2 text-sm text-zinc-400">Sixteen years of engineering spirit, late-night builds, and stage legends at RIST.</p>
                  </div>
                  <div className="ml-8 flex items-center gap-3" aria-hidden="true"><span className="h-10 w-px bg-gradient-to-b from-[#9BB4FF] to-[#F2A6D0]" /><Sparkles size={14} className="text-[#C4A3FF]" /></div>
                  <div className="rounded-2xl bg-gradient-to-br from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0] p-px shadow-[0_0_50px_-18px_rgba(196,163,255,0.6)]">
                    <div className="rounded-[calc(1rem-1px)] bg-[#0C0E14] p-6">
                      <p className="ez-static text-4xl font-extrabold">2027</p>
                      <p className="mt-1 text-lg font-medium text-white">USTM</p>
                      <p className="mt-2 text-sm text-zinc-300">Where Excellence Meets Absolute Insanity — hosted by the first engineering batch of USTM.</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>

          <Reveal delay={0.1}>
            <div className="mt-20 rounded-[2rem] bg-gradient-to-r from-[#9BB4FF]/60 via-white/10 to-[#F2A6D0]/60 p-px">
              <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-[#0B0C12] px-6 py-16 text-center sm:px-14 sm:py-24">
                <div className="flowbg absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(120deg,#12152B,#2A1F4D 30%,#3A1F44 55%,#12152B 80%)" }} aria-hidden="true" />
                <span className="pointer-events-none absolute -left-4 top-1/2 hidden -translate-y-1/2 select-none text-[9rem] font-extrabold leading-none lg:block" style={{ WebkitTextStroke: "1px rgba(255,255,255,0.09)", color: "transparent" }} aria-hidden="true">2011</span>
                <span className="pointer-events-none absolute -right-4 top-1/2 hidden -translate-y-1/2 select-none text-[9rem] font-extrabold leading-none lg:block" style={{ WebkitTextStroke: "1px rgba(255,255,255,0.09)", color: "transparent" }} aria-hidden="true">2027</span>
                <div className="relative">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-[#C4A3FF] shadow-[0_0_40px_-8px_rgba(196,163,255,0.7)]"><Flame size={22} /></span>
                  <blockquote className="mx-auto mt-8 max-w-3xl">
                    <p className="ez-grad pb-1 text-3xl font-semibold leading-snug sm:text-5xl">{CONFIG.tagline}</p>
                  </blockquote>
                  <div className="mx-auto mt-10 flex max-w-sm items-center gap-4 text-sm text-zinc-400">
                    <span>2011</span>
                    <span className="relative h-px flex-1 bg-gradient-to-r from-[#9BB4FF] via-[#C4A3FF] to-[#F2A6D0]" aria-hidden="true"><span className="travel absolute -top-1 h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_14px_3px_rgba(196,163,255,0.8)]" /></span>
                    <span>2027</span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Contact */}
        <section id="contact" className={`${section} cv relative isolate`}>
          <SectionGlow c1="196,163,255" c2="143,211,255" side="right" />
          <div className="relative flex items-start justify-between gap-4">
            <SectionHead n="03" title="Contact" scribble="real humans reply here" />
            <StarCompass className="mt-2 shrink-0" />
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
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

        <Footer onOpenCat={(c) => openCategory(c)} />

        {teaser && <TeaserModal onClose={() => setTeaser(false)} />}
        {hubOpen && <CassetteHubModal onClose={() => setHubOpen(false)} onOpenCat={(c) => openCategory(c)} />}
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
