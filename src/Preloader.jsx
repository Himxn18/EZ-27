import React, { memo, useEffect, useRef, useState } from "react";

const MIN_MS = 2400;
const MAX_MS = 6500;
const ONCE_PER_SESSION = false;
const KEY = "ez-preloaded";

/* Single unified title — no subheadings or other texts */
const TITLE = "ESPLENDIDEZ'27";
const LETTERS = TITLE.split("");

/* Optimized pure-CSS styles — zero universal :not() selectors to prevent style recalculation lag */
const CSS = `
html.pl-lock, html.pl-lock body {
  overflow: hidden !important;
}

/* Base outline characters (subtle chrome & glass reflection) */
.pl-char-ghost {
  -webkit-text-stroke: 1.4px rgba(255, 255, 255, 0.2);
  color: transparent;
  display: inline-block;
  user-select: none;
  transition: -webkit-text-stroke 0.4s ease;
}

/* Prismatic color fill — ignites with radiance per letter */
.pl-char-fill {
  position: absolute;
  inset: 0;
  display: inline-block;
  background: linear-gradient(115deg, #FFFFFF 0%, #9BB4FF 22%, #C4A3FF 50%, #F2A6D0 78%, #FFFFFF 100%);
  background-size: 800% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  opacity: 0;
  will-change: opacity, transform, filter;
  transition: opacity 0.4s ease;
  pointer-events: none;
}

.pl-char-fill.is-lit {
  opacity: 1;
  animation: plCharIgnite 0.95s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
}

@keyframes plCharIgnite {
  0% {
    filter: brightness(4.5) drop-shadow(0 0 40px #FFFFFF) drop-shadow(0 0 75px rgba(196,163,255,0.95));
    transform: translateY(-3px) scale(1.08);
  }
  45% {
    filter: brightness(1.7) drop-shadow(0 0 25px rgba(196,163,255,0.9)) drop-shadow(0 0 45px rgba(155,180,255,0.6));
    transform: translateY(-1px) scale(1.02);
  }
  100% {
    filter: brightness(1.05) drop-shadow(0 0 14px rgba(196,163,255,0.75)) drop-shadow(0 0 28px rgba(155,180,255,0.35));
    transform: translateY(0) scale(1);
  }
}

/* Master full-title shimmer once 100% is reached */
.pl-title-all-lit {
  animation: plTitlePulse 1.8s ease-in-out infinite alternate;
}

@keyframes plTitlePulse {
  0% {
    filter: drop-shadow(0 0 16px rgba(196,163,255,0.75)) drop-shadow(0 0 32px rgba(155,180,255,0.35));
  }
  100% {
    filter: brightness(1.2) drop-shadow(0 0 28px rgba(255,255,255,0.9)) drop-shadow(0 0 55px rgba(196,163,255,0.85));
  }
}

/* Realistic Theatrical Curtain Texture */
.pl-curtain-drape {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50.5vw;
  will-change: transform;
  contain: paint layout;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Vertical velvet fluting / pleats */
.pl-curtain-left {
  left: 0;
  background-color: #07080F;
  background-image: 
    repeating-linear-gradient(
      90deg,
      #030407 0px,
      #080913 14px,
      #131728 28px,
      #090B16 42px,
      #030407 56px
    );
  box-shadow: inset -15px 0 35px rgba(0, 0, 0, 0.85);
  border-right: 1.5px solid rgba(255, 255, 255, 0.28);
}

.pl-curtain-right {
  right: 0;
  background-color: #07080F;
  background-image: 
    repeating-linear-gradient(
      90deg,
      #030407 0px,
      #090B16 14px,
      #131728 28px,
      #080913 42px,
      #030407 56px
    );
  box-shadow: inset 15px 0 35px rgba(0, 0, 0, 0.85);
  border-left: 1.5px solid rgba(255, 255, 255, 0.28);
}

/* Stage spotlight beams */
.pl-stage-beam {
  position: absolute;
  top: -12%;
  width: 13rem;
  height: 85%;
  pointer-events: none;
  transform-origin: top center;
  filter: blur(4px);
  will-change: transform;
}

.pl-beam-left {
  left: 14%;
  background: linear-gradient(to bottom, rgba(255, 255, 255, 0.12), rgba(155, 180, 255, 0.04) 60%, transparent);
  clip-path: polygon(44% 0, 56% 0, 100% 100%, 0 100%);
  animation: plBeamSway1 11s ease-in-out infinite alternate;
}

.pl-beam-right {
  right: 14%;
  background: linear-gradient(to bottom, rgba(196, 163, 255, 0.16), rgba(242, 166, 208, 0.05) 60%, transparent);
  clip-path: polygon(44% 0, 56% 0, 100% 100%, 0 100%);
  animation: plBeamSway2 13s ease-in-out infinite alternate;
}

@keyframes plBeamSway1 {
  from { transform: rotate(-10deg); }
  to   { transform: rotate(11deg); }
}

@keyframes plBeamSway2 {
  from { transform: rotate(10deg); }
  to   { transform: rotate(-11deg); }
}

/* Central Seam Gold Glow & Anamorphic Bloom */
.pl-seam-glow {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(50% - 1.5px);
  width: 3px;
  background: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(255, 255, 255, 0.7) 25%,
    rgba(196, 163, 255, 0.95) 50%,
    rgba(255, 255, 255, 0.7) 75%,
    transparent 100%
  );
  box-shadow: 0 0 18px 2px rgba(196, 163, 255, 0.8), 0 0 35px 6px rgba(155, 180, 255, 0.4);
  pointer-events: none;
}
`;

export default function Preloader({ onComplete }) {
  const rootRef = useRef(null);
  const [phase, setPhase] = useState(() => {
    if (typeof window === "undefined") return "gone";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "gone";
    try {
      if (ONCE_PER_SESSION && sessionStorage.getItem(KEY)) return "gone";
    } catch (_) {}
    return "load";
  });

  const [p, setP] = useState(0);

  // If already gone on initial load, notify onComplete immediately
  useEffect(() => {
    if (phase === "gone") {
      onComplete?.();
    }
  }, []); // eslint-disable-line

  /* Inject CSS once */
  useEffect(() => {
    if (document.getElementById("pl-style-cinema")) return;
    const style = document.createElement("style");
    style.id = "pl-style-cinema";
    style.textContent = CSS;
    document.head.appendChild(style);
  }, []);

  /* Lock scrolling while preloader is active */
  useEffect(() => {
    if (phase === "gone") return;
    const doc = document.documentElement;
    doc.classList.add("pl-lock");
    return () => {
      doc.classList.remove("pl-lock");
    };
  }, [phase]);

  /* Progress ticker — smooth 60fps simulation based on real resources */
  useEffect(() => {
    if (phase !== "load") return;

    const t0 = performance.now();
    let raf;
    let fontsReady = false;
    let windowLoaded = document.readyState === "complete";
    let videoReady = false;
    let skipped = false;
    let displayedP = 0;
    let lastP = -1;
    let lastTick = 0;
    let videoElement = null;

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        fontsReady = true;
      });
    }

    const onLoad = () => {
      windowLoaded = true;
    };
    if (!windowLoaded) window.addEventListener("load", onLoad);

    // Any interaction speeds up to 100% — DOES NOT play video yet
    const onUserInteract = () => {
      skipped = true;
    };

    window.addEventListener("pointerdown", onUserInteract, { passive: true });
    window.addEventListener("keydown", onUserInteract, { passive: true });
    window.addEventListener("touchstart", onUserInteract, { passive: true });

    const loop = (now) => {
      raf = requestAnimationFrame(loop);

      if (!skipped && now - lastTick < 24) return;
      lastTick = now;

      const elapsed = now - t0;

      if (!videoElement) videoElement = document.querySelector("video");
      if (!videoReady) {
        videoReady = videoElement ? videoElement.readyState >= 2 : elapsed > 1200;
      }

      const realResourceProgress = (fontsReady ? 30 : 0) + (windowLoaded ? 40 : 0) + (videoReady ? 30 : 0);
      const timeProgress = Math.min(100, (elapsed / MIN_MS) * 100);
      const targetP = skipped
        ? 100
        : elapsed > MAX_MS
        ? 100
        : Math.min(realResourceProgress, timeProgress);

      displayedP += (targetP - displayedP) * (skipped ? 0.35 : 0.08) + 0.05;
      if (displayedP > targetP) displayedP = targetP;

      const rounded = Math.min(100, Math.round(displayedP));
      if (rounded !== lastP) {
        lastP = rounded;
        setP(rounded);
      }

      if (rounded >= 100) {
        cancelAnimationFrame(raf);
        setPhase("ready");
      }
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("pointerdown", onUserInteract);
      window.removeEventListener("keydown", onUserInteract);
      window.removeEventListener("touchstart", onUserInteract);
    };
  }, [phase]);

  /* Phase state transitions: ready (glow peak) -> open (curtains part) -> gone */
  useEffect(() => {
    if (phase === "ready") {
      // Glow settles for 820ms, then curtains open
      const timer = setTimeout(() => {
        setPhase("open");
      }, 820);
      return () => clearTimeout(timer);
    }

    if (phase === "open") {
      // Curtains start opening NOW: trigger main site and hero video
      onComplete?.();

      const timer = setTimeout(() => {
        try {
          if (ONCE_PER_SESSION) sessionStorage.setItem(KEY, "1");
        } catch (_) {}
        setPhase("gone");
      }, 1350);
      return () => clearTimeout(timer);
    }
  }, [phase, onComplete]);

  if (phase === "gone") return null;

  const isReady = phase === "ready" || phase === "open";
  const isOpen = phase === "open";

  // Check if character i is lit
  const isCharLit = (index) => {
    if (p >= 100) return true;
    const threshold = ((index + 0.6) / LETTERS.length) * 100;
    return p >= threshold;
  };

  // Subtle pointer spotlight interaction
  const onPointerMove = (e) => {
    if (!rootRef.current) return;
    const x = e.clientX;
    const y = e.clientY;
    rootRef.current.style.setProperty("--sx", `${x}px`);
    rootRef.current.style.setProperty("--sy", `${y}px`);
  };

  return (
    <div
      ref={rootRef}
      className="pre-root fixed inset-0 z-[120] overflow-hidden select-none"
      style={{ background: "#06070B" }}
      role="status"
      aria-live="polite"
      aria-label="Loading ESPLENDIDEZ '27"
      onPointerMove={onPointerMove}
    >
      {/* ─── 1. Left Movie Curtain ─── */}
      <div
        className="pl-curtain-drape pl-curtain-left"
        style={{
          transform: isOpen ? "translate3d(-102%, 0, 0)" : "translate3d(0, 0, 0)",
          transition: isOpen ? "transform 1.3s cubic-bezier(0.76, 0, 0.18, 1)" : "none",
        }}
      >
        {/* Soft fabric sheen gradient on left drape */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse 90% 70% at 30% 25%, rgba(155, 180, 255, 0.12), transparent 75%)",
          }}
        />
        {/* Top drapery shadow */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, rgba(0,0,0,0.7) 0%, transparent 22%, transparent 78%, rgba(0,0,0,0.85) 100%)",
          }}
        />
      </div>

      {/* ─── 2. Right Movie Curtain ─── */}
      <div
        className="pl-curtain-drape pl-curtain-right"
        style={{
          transform: isOpen ? "translate3d(102%, 0, 0)" : "translate3d(0, 0, 0)",
          transition: isOpen ? "transform 1.3s cubic-bezier(0.76, 0, 0.18, 1)" : "none",
        }}
      >
        {/* Soft fabric sheen gradient on right drape */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse 90% 70% at 70% 25%, rgba(242, 166, 208, 0.10), transparent 75%)",
          }}
        />
        {/* Top drapery shadow */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, rgba(0,0,0,0.7) 0%, transparent 22%, transparent 78%, rgba(0,0,0,0.85) 100%)",
          }}
        />
      </div>

      {/* ─── 3. Stage Lighting (Beams & Spotlights) ─── */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{
          opacity: isOpen ? 0 : 1,
          transition: "opacity 0.6s ease",
        }}
      >
        {/* Left Stage Beam */}
        <div className="pl-stage-beam pl-beam-left" aria-hidden="true" />
        {/* Right Stage Beam */}
        <div className="pl-stage-beam pl-beam-right" aria-hidden="true" />

        {/* Dynamic pointer spotlight */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(520px circle at var(--sx, 50vw) var(--sy, 50vh), rgba(196, 163, 255, 0.14), transparent 70%)",
          }}
        />
      </div>

      {/* ─── 4. Center Seam Line & Theatrical Light Flare ─── */}
      {/* Vertical Seam Line */}
      <div
        className="pl-seam-glow"
        style={{
          opacity: isOpen ? 0 : isReady ? 1 : 0.65,
          transition: "opacity 0.4s ease",
        }}
        aria-hidden="true"
      />

      {/* Horizontal Anamorphic Flare that expands when ready & parting */}
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: `translate(-50%, -50%) scaleX(${isOpen ? 2.5 : isReady ? 1 : 0})`,
          width: "min(90vw, 750px)",
          height: "3px",
          background: "linear-gradient(90deg, transparent 0%, rgba(196,163,255,0.6) 20%, #FFFFFF 50%, rgba(196,163,255,0.6) 80%, transparent 100%)",
          boxShadow: "0 0 25px 5px rgba(255, 255, 255, 0.95), 0 0 60px 15px rgba(196, 163, 255, 0.8)",
          opacity: isOpen ? 0 : isReady ? 0.95 : 0,
          transition: "transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.7s ease",
          pointerEvents: "none",
        }}
        aria-hidden="true"
      />

      {/* ─── 5. Title Stage: ESPLENDIDEZ'27 (All Together, Zero Other Text) ─── */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
        style={{
          opacity: isOpen ? 0 : 1,
          transform: isOpen ? "scale(1.06) translate3d(0, -14px, 0)" : "scale(1) translate3d(0, 0, 0)",
          transition: "opacity 0.65s cubic-bezier(0.4, 0, 0.2, 1), transform 0.65s cubic-bezier(0.4, 0, 0.2, 1)",
          willChange: "transform, opacity",
        }}
      >
        {/* Soft background bloom behind letters */}
        <div
          style={{
            position: "absolute",
            width: "min(92vw, 880px)",
            height: "clamp(5rem, 14vw, 11rem)",
            background: "radial-gradient(ellipse at center, rgba(196,163,255,0.32), rgba(155,180,255,0.12) 45%, transparent 72%)",
            opacity: p / 100,
            transition: "opacity 0.4s ease",
          }}
          aria-hidden="true"
        />

        {/* The Title: ESPLENDIDEZ'27 */}
        <div
          className={`inline-flex items-baseline justify-center relative ${isReady ? "pl-title-all-lit" : ""}`}
          style={{
            fontSize: "clamp(2.1rem, 9.6vw, 7.5rem)",
            fontWeight: 800,
            letterSpacing: "-0.025em",
            lineHeight: 1,
            fontFamily: "'Poppins', sans-serif",
          }}
        >
          {LETTERS.map((char, index) => {
            const lit = isCharLit(index);
            const posPercent = (index / (LETTERS.length - 1)) * 100;
            return (
              <span
                key={index}
                className="relative inline-block"
                style={{
                  padding: "0 0.015em",
                }}
              >
                {/* Ghost Outline */}
                <span className="pl-char-ghost">{char}</span>

                {/* Radiant Prismatic Fill */}
                <span
                  className={`pl-char-fill ${lit ? "is-lit" : ""}`}
                  style={{
                    backgroundPosition: `${posPercent}% 0`,
                  }}
                >
                  {char}
                </span>
              </span>
            );
          })}
        </div>

        {/* Minimalist Glowing Progress Line */}
        <div
          style={{
            marginTop: "2.4rem",
            position: "relative",
            width: "min(50vw, 18rem)",
            height: 2,
            background: "rgba(255, 255, 255, 0.08)",
            borderRadius: 9999,
            overflow: "visible",
            opacity: isReady ? 0 : 0.85,
            transition: "opacity 0.4s ease",
          }}
          aria-hidden="true"
        >
          {/* Progress fill */}
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: `${p}%`,
              background: "linear-gradient(90deg, #9BB4FF, #C4A3FF, #F2A6D0)",
              borderRadius: 9999,
              boxShadow: "0 0 10px 2px rgba(196, 163, 255, 0.6)",
              transition: "width 0.25s linear",
            }}
          />
          {/* Glowing tip indicator */}
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: `${p}%`,
              transform: "translate(-50%, -50%)",
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#FFFFFF",
              boxShadow: "0 0 10px 3px rgba(196, 163, 255, 0.9), 0 0 18px 5px rgba(255, 255, 255, 0.7)",
              transition: "left 0.25s linear",
            }}
          />
        </div>
      </div>
    </div>
  );
}