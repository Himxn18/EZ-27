import React, { useEffect, useRef } from "react";

/* The footer's giant ESPLENDIDEZ as a lit stage:
   - a projector hangs from a rail and glides left and right, throwing a cone of light; the letters under it
     burn in full colour with a glow, and the colours change as the light travels along the word
   - every letter is touchable: tap, click, hover or swipe across the word and the letters flicker like neon
     (blue, rose, white) with a ripple through the neighbours, a surge of light and a small buzz on phones
   - now and then a random letter flickers on its own
   The light moves with transforms only (the lit text is counter-moved inside a sliding window), so it stays smooth. */

const NAME = "ESPLENDIDEZ".split("");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const M = "linear-gradient(to bottom,rgba(0,0,0,.55),transparent 85%)";

const CSS = `
.fs-rig{animation:fssweep 9s ease-in-out infinite alternate;will-change:translate}
.fs-counter{animation:fscounter 9s ease-in-out infinite alternate;will-change:translate}
@keyframes fssweep{from{translate:0 0}to{translate:233.333% 0}}
@keyframes fscounter{from{translate:0 0}to{translate:-70% 0}}
.fs-lens{animation:fspulse 2.4s ease-in-out infinite alternate}@keyframes fspulse{from{opacity:.65}to{opacity:1}}
.fs-lit{background:linear-gradient(100deg,#fff 0%,#8FD3FF 18%,#9BB4FF 36%,#C4A3FF 58%,#F2A6D0 80%,#fff 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 20px rgba(196,163,255,.75))}
.fs-touch{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:pan-y;cursor:pointer}
.fs-hp{display:none}
@media (hover:hover) and (pointer:fine){.fs-hp{display:inline}.fs-ht{display:none}}
@media (prefers-reduced-motion:reduce){.fs-rig{animation:none;translate:116.667% 0}.fs-counter{animation:none;translate:-35% 0}.fs-lens{animation:none}}
`;

/* neon flicker: off, hot white, dip, rose, dip, sky blue, white surge, off */
const FRAMES = [
    { color: "rgba(255,255,255,0)", textShadow: "0 0 0 rgba(196,163,255,0)", transform: "translateY(0) scale(1)" },
    { color: "#fff", textShadow: "0 0 18px #C4A3FF,0 0 42px #9BB4FF", transform: "translateY(-6%) scale(1.06)", offset: 0.12 },
    { color: "rgba(255,255,255,.15)", textShadow: "0 0 6px rgba(196,163,255,.4)", offset: 0.22 },
    { color: "#F2A6D0", textShadow: "0 0 20px #F2A6D0,0 0 46px #C4A3FF", transform: "translateY(-3%) scale(1.03)", offset: 0.34 },
    { color: "rgba(255,255,255,.2)", textShadow: "0 0 6px rgba(196,163,255,.4)", offset: 0.46 },
    { color: "#8FD3FF", textShadow: "0 0 20px #8FD3FF,0 0 46px #9BB4FF", offset: 0.6 },
    { color: "#fff", textShadow: "0 0 26px #fff,0 0 60px #C4A3FF", transform: "translateY(-5%) scale(1.05)", offset: 0.78 },
    { color: "rgba(255,255,255,0)", textShadow: "0 0 0 rgba(196,163,255,0)", transform: "translateY(0) scale(1)" },
];

const Row = ({ style, className = "", children, ...p }) => (
    <div className={`whitespace-nowrap text-center text-[11.4vw] font-extrabold leading-[0.9] tracking-tighter ${className}`} style={style} {...p}>
        {children}
    </div>
);
const letters = (attr) => NAME.map((ch, i) => <span key={i} className="inline-block" {...(attr ? { "data-fsl": i } : {})}>{ch}</span>);
const outline = { WebkitTextStroke: "1px rgba(255,255,255,0.16)", color: "transparent" };

export default function FooterStage() {
    const stage = useRef(null), top = useRef(null), surge = useRef(null), last = useRef(-1), live = useRef(true);

    useEffect(() => {
        if (document.getElementById("fs-style")) return;
        const s = document.createElement("style"); s.id = "fs-style"; s.textContent = CSS; document.head.appendChild(s);
    }, []);

    /* flicker letter i and ripple outwards; soft = only that one letter */
    const blink = (i, soft) => {
        if (reduced() || !top.current) return;
        [...top.current.querySelectorAll("[data-fsl]")].forEach((el, j) => {
            const d = Math.abs(j - i);
            if (soft && d) return;
            const a = el.animate(FRAMES, { duration: 950, delay: d * 70, easing: "linear" });
            el.style.opacity = String(Math.max(0.3, 1 - d * 0.13));
            a.onfinish = a.oncancel = () => { el.style.opacity = ""; };
        });
    };
    const flash = (e) => {
        if (reduced() || !surge.current) return;
        const r = stage.current.getBoundingClientRect();
        surge.current.style.left = `${e.clientX - r.left}px`;
        surge.current.animate([
            { opacity: 0, transform: "translate(-50%,-50%) scale(.4)" },
            { opacity: 0.75, transform: "translate(-50%,-50%) scale(1)", offset: 0.3 },
            { opacity: 0, transform: "translate(-50%,-50%) scale(1.5)" },
        ], { duration: 800, easing: "ease-out" });
    };
    /* finds the letter under the pointer (also works while a finger is dragging across the word) */
    const hit = (e, press) => {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const l = el && el.closest ? el.closest("[data-fsl]") : null;
        if (!l) { last.current = -1; return; }
        const i = Number(l.dataset.fsl);
        if (i === last.current && !press) return;
        last.current = i;
        blink(i);
        if (press) { flash(e); if (e.pointerType !== "mouse" && navigator.vibrate) navigator.vibrate(12); }
    };

    /* a random letter flickers on its own every few seconds while the stage is on screen */
    useEffect(() => {
        const io = new IntersectionObserver(([e]) => { live.current = e.isIntersecting; });
        io.observe(stage.current);
        const id = setInterval(() => { if (live.current && !document.hidden) blink(Math.floor(Math.random() * NAME.length), true); }, 4200);
        return () => { clearInterval(id); io.disconnect(); };
    }, []); // eslint-disable-line

    const win = "linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)";
    return (
        <div className="relative mt-16 w-full pb-4 pt-24" aria-label="ESPLENDIDEZ">
            <p className="absolute inset-x-0 top-0 text-center text-[10px] uppercase tracking-[0.3em] text-zinc-500" aria-hidden="true">
                <span className="fs-ht">Swipe or tap the letters</span><span className="fs-hp">Hover or click the letters</span>
            </p>
            {/* rail the projector hangs from, and a soft glow over the stage */}
            <div className="pointer-events-none absolute inset-x-6 top-8 h-px bg-gradient-to-r from-transparent via-[#C4A3FF]/50 to-transparent" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_70%,rgba(196,163,255,0.14),transparent_70%)]" aria-hidden="true" />

            <div ref={stage} className="relative">
                {/* the word, unlit */}
                <Row style={outline} aria-hidden="true">{letters(false)}</Row>

                {/* the projector and the part of the word it lights */}
                <div className="fs-rig pointer-events-none absolute -top-14 bottom-0 left-0 w-[30%]" aria-hidden="true">
                    <span className="absolute -top-2 left-1/2 h-2 w-px bg-white/25" />
                    <div className="absolute left-1/2 top-0 -ml-[18px] h-6 w-9 rounded-b-xl border border-white/15 bg-gradient-to-b from-zinc-600 to-zinc-900">
                        <span className="fs-lens absolute -bottom-1 left-1/2 -ml-3.5 h-2.5 w-7 rounded-full bg-white shadow-[0_0_24px_8px_rgba(196,163,255,0.9)]" />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 top-6" style={{ clipPath: "polygon(44% 0,56% 0,100% 100%,0 100%)", background: "linear-gradient(to bottom,rgba(255,255,255,.55),rgba(196,163,255,.22) 45%,rgba(196,163,255,.05))" }} />
                    <div className="absolute inset-x-0 bottom-0 top-14 overflow-hidden" style={{ WebkitMaskImage: win, maskImage: win }}>
                        <div className="fs-counter absolute left-0 top-0 w-[333.333%]">
                            <Row className="fs-lit">{letters(false)}</Row>
                        </div>
                    </div>
                    <div className="absolute -bottom-6 inset-x-0 h-12" style={{ background: "radial-gradient(ellipse at center top,rgba(196,163,255,.55),transparent 70%)" }} />
                </div>

                {/* touch layer: invisible until a letter is touched, then it flickers */}
                <Row ref={top} className="fs-touch absolute inset-0 z-20" style={{ color: "transparent" }}
                    onPointerDown={(e) => hit(e, true)} onPointerMove={(e) => hit(e, false)} onPointerLeave={() => { last.current = -1; }} onContextMenu={(e) => e.preventDefault()}>
                    {letters(true)}
                </Row>
                <div ref={surge} className="pointer-events-none absolute top-1/2 h-[28vw] w-[28vw] rounded-full opacity-0" style={{ left: "50%", background: "radial-gradient(closest-side,rgba(196,163,255,.8),rgba(143,211,255,.25) 55%,transparent)" }} aria-hidden="true" />
            </div>

            {/* stage floor and the word's reflection */}
            <div className="pointer-events-none relative" aria-hidden="true">
                <div className="h-px bg-gradient-to-r from-transparent via-[#C4A3FF] to-transparent shadow-[0_0_24px_2px_rgba(196,163,255,0.6)]" />
                <div className="overflow-hidden opacity-60" style={{ height: "4.5vw", WebkitMaskImage: M, maskImage: M }}>
                    <Row style={{ ...outline, transform: "scaleY(-1)" }}>{letters(false)}</Row>
                </div>
            </div>
        </div>
    );
}