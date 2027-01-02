import { useEffect, useState } from "react";
import { api, btn, btnGhost, font } from "./Register.jsx";

const EVENT_TAGLINES_BY_ID = {
  1: "Speed of thought, precision of footwork under the floodlights.",
  4: "Ten pairs of boots, one unyielding rope, united in grit.",
  5: "Crisp rallies, measured pace, and command of the court.",
  6: "Collective rhythm, towering reach, and decisive net play.",
  8: "Pure leverage, poised focus, and measured strength.",
  9: "Iron discipline, chalked resolve, and the measure of total strength.",
  10: "Tactical composure across shrinking zones and final standings.",
  11: "Coordinated drafts, lane mastery, and disciplined execution.",
  12: "Clean builds, composed finishing, and ninety minutes of poise.",
  13: "From problem statement to working prototype under strict deadlines.",
  16: "Reasoned argument, civic clarity, and command of the floor.",
  17: "Curiosity tested across science, letters, and contemporary lore.",
  18: "Discipline in motion, choreography shaped by rhythm and grace.",
  19: "Breath, tonal poise, and resonance across the amphitheatre.",
  20: "Tailored silhouettes, stage presence, and curated craftsmanship.",
  21: "Artisan costume craft and character embodiment on stage.",
  23: "Sixty-four squares of quiet foresight and deliberate calculation.",
  24: "Crisp possession, sharp transitions, and tactical duels.",
  25: "Rapid conception, structural integrity, and hands-on craft.",
  26: "From sharp inquiry to scalable engineering grounded in purpose.",
  27: "Steady tracing, clean logic, and current brought to life.",
  28: "One evening of campus resonance, spotlight, and shared celebration.",
  29: "End-to-end verification pass for Esplendidez ’27 systems.",
  30: "Timing, seamcraft, and nerve-steady chases to the final over.",
  31: "Precision driving, custom chassis work, and goals in the bot arena.",
  32: "Raw torque, balance, and mechanical dominance inside the dohyo ring.",
  33: "Calibrated optics, control logic, and swift autonomous pathfinding.",
};

function resolveEventTagline(r, qr) {
  if (qr?.eventTagline) return qr.eventTagline;
  const byId = EVENT_TAGLINES_BY_ID[Number(r?.event_id)];
  if (byId) return byId;
  const code = String(r?.event_code || "").toUpperCase();
  if (code.startsWith("SPORTS")) return "Skill, sportsmanship, and fair play across the USTM arena.";
  if (code.startsWith("ESPORTS")) return "Sharp coordination, reflexes, and bracket mastery.";
  if (code.startsWith("TECH")) return "Applied engineering, sharp logic, and inventive craft.";
  if (code.startsWith("LIT")) return "Clarity of thought, eloquence, and swift reasoning.";
  if (code.startsWith("CULT")) return "Artistry, presence, and expressive command of the main stage.";
  return "Official competitor credential for Esplendidez ’27 at USTM.";
}

export function HallTicket({ r, token, onReceipt, onError }) {
  const [qr, setQr] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [zoomQr, setZoomQr] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    api(`reg/${r.id}/qr`, { token })
      .then((d) => { if (alive) setQr(d); })
      .catch((x) => { if (alive && onError) onError(x.message); });
    return () => { alive = false; };
  }, [r.id, token]); // eslint-disable-line

  const passNo = r.receipt
    ? String(r.receipt).startsWith("EZ27-")
      ? r.receipt
      : `EZ27-R${String(r.receipt).padStart(5, "0")}`
    : r.id;
  const membersList = r.members ? r.members.split(",").map((m) => m.trim()).filter(Boolean) : [];
  const verifiedIst = r.paid_at || r.verified_at
    ? new Date(r.paid_at || r.verified_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST"
    : "Verified";
  const tagline = resolveEventTagline(r, qr);

  const copyPassLink = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/?reg=${r.id}&ticket=1#${token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <section className="space-y-4 print:text-black" style={font}>
      {/* Classical Outer Brass & Midnight Dusk Frame */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4B475]/45 bg-[#080C1B] p-[5px] shadow-[0_24px_70px_-22px_rgba(0,0,0,0.92)]">
        <div className="relative overflow-hidden rounded-[calc(1rem-4px)] border border-[#D4B475]/20 bg-gradient-to-b from-[#0E142D] via-[#0A0F22] to-[#080C1A]">
          {/* Subtle classical parchment radial depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 80% 45% at 15% 0%, rgba(212,180,117,0.09), transparent 65%), radial-gradient(ellipse 65% 40% at 95% 15%, rgba(109,61,242,0.12), transparent 60%)",
            }}
          />

          {/* Top Classical Header Crest */}
          <div className="relative border-b border-[#D4B475]/25 bg-[#0A0F23]/95 px-4 py-4 sm:px-7 sm:py-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src="/ez-logo.png"
                  alt="ESPLENDIDEZ '27"
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#D4B475]/40 bg-[#070A16] object-contain p-1.5 sm:h-14 sm:w-14"
                />
                <div className="min-w-0">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#D4B475] sm:text-[10px]">
                    School of Engineering &amp; Technology · USTM
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold tracking-[0.04em] text-[#FAF6EE] sm:text-2xl">
                    ESPLENDIDEZ &apos;27
                  </h2>
                  <p className="text-[11px] italic text-[#C4A3FF]/85">
                    Where Excellence Meets Absolute Insanity
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                <span className="inline-flex items-center gap-2 rounded-md border border-[#D4B475]/45 bg-[#121936] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F3E7C9]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Admit One · Official Pass
                </span>
                <div className="font-mono text-xs font-semibold tracking-wider text-[#D4B475] break-all sm:text-right">
                  {passNo}
                </div>
              </div>
            </div>
          </div>

          {!flipped ? (
            <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_16.75rem]">
              {/* Left: Event Banner & Structured Credential Ledger */}
              <div className="min-w-0 space-y-5 p-4 sm:p-6">
                {/* Featured Event Plate + Event-Specific Tagline */}
                <div className="rounded-xl border border-[#D4B475]/30 border-l-2 border-l-[#D4B475] bg-[#0D132B]/90 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D4B475]">
                      Official Event Admission
                    </span>
                    {r.event_code && (
                      <span className="rounded border border-[#D4B475]/40 bg-[#D4B475]/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#F3E7C9]">
                        {r.event_code}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1.5 break-words text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {r.event}
                  </h3>
                  <p className="mt-1 text-xs italic leading-relaxed text-[#E7D8B6] sm:text-sm">
                    &ldquo;{tagline}&rdquo;
                  </p>

                  {/* Non-overlapping 3-cell Event Meta Bar */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-3 sm:grid-cols-3 [&>*]:min-w-0">
                    <div>
                      <div className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-400">Entry Category</div>
                      <div className="mt-0.5 break-words text-xs font-semibold text-white">
                        {r.team ? `Team "${r.team}" (${r.size})` : "Individual Entry"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-400">Fee Status</div>
                      <div className="mt-0.5 text-xs font-semibold text-emerald-300">
                        {r.amount > 0 ? `Paid · ₹${r.amount}` : "Complimentary (₹0)"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-400">Festival Dates</div>
                      <div className="mt-0.5 text-xs font-semibold text-[#F3E7C9]">
                        {qr?.festDates || "21–23 Jan 2027"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Architectural Detail Ledger (Split fields eliminate email/ID collisions) */}
                <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 [&>*]:min-w-0">
                  <div className="sm:col-span-2 rounded-lg border border-[#D4B475]/25 bg-[#0B1024]/85 px-3.5 py-2.5">
                    <dt className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#D4B475]">
                      Registration ID
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs font-bold tracking-wide text-[#FAF6EE] [overflow-wrap:anywhere] sm:text-sm">
                      {r.id}
                    </dd>
                  </div>

                  {[
                    { label: "Participant", value: r.name, mono: false },
                    { label: "Verified On", value: verifiedIst, mono: false },
                    { label: "Mobile Number", value: r.mobile, mono: true },
                    { label: "Email Address", value: r.email, breakAll: true },
                    { label: "Institution", value: r.college, mono: false },
                    { label: "Programme / Dept.", value: r.course || "—", mono: false },
                    { label: "City & State", value: [r.city, r.state].filter(Boolean).join(", ") || "—", mono: false },
                    { label: "UTR Reference", value: r.utr || "—", mono: true, breakAll: true },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="min-w-0 rounded-lg border border-white/[0.08] bg-[#0B1024]/70 px-3.5 py-2.5"
                    >
                      <dt className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-400">
                        {item.label}
                      </dt>
                      <dd
                        className={`mt-0.5 font-medium text-white ${item.mono ? "font-mono" : ""} ${
                          item.breakAll ? "[overflow-wrap:anywhere]" : "break-words"
                        }`}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}

                  <div className="sm:col-span-2 rounded-lg border border-white/[0.08] bg-[#0B1024]/70 px-3.5 py-2.5">
                    <dt className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-400">Official Venue</dt>
                    <dd className="mt-0.5 break-words font-medium text-zinc-100">
                      {qr?.festVenue || "Department of Engineering & Technology, USTM, Baridua"}
                    </dd>
                  </div>
                </dl>

                {membersList.length > 0 && (
                  <div className="rounded-lg border border-white/[0.08] bg-[#0B1024]/70 p-3.5">
                    <div className="text-[9.5px] uppercase tracking-[0.16em] text-[#D4B475]">
                      Registered Squad Roster
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="max-w-full break-words rounded border border-[#D4B475]/45 bg-[#D4B475]/10 px-2.5 py-0.5 text-xs font-medium text-[#FAF6EE]">
                        {r.name} (Lead)
                      </span>
                      {membersList.map((m, i) => (
                        <span
                          key={i}
                          className="max-w-full break-words rounded border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-xs text-zinc-200"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right / Bottom Perforated Gate Verification Stub */}
              <div className="relative flex min-w-0 flex-col items-center justify-between gap-4 border-t border-dashed border-[#D4B475]/35 bg-[#070B1A]/90 p-5 text-center lg:border-l lg:border-t-0">
                <div className="space-y-0.5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D4B475]">
                    Gate Verification Stub
                  </div>
                  <div className="text-[10px] text-zinc-400">Scan QR at Arena Check-In</div>
                </div>

                {/* Warm Ivory Parchment QR Frame with generous vertical clearance */}
                <div className="w-full max-w-[13.5rem] rounded-xl border border-[#D4B475]/60 bg-[#FAF7F0] p-3.5 text-center shadow-inner">
                  {qr?.qrDataUrl ? (
                    <button
                      type="button"
                      onClick={() => setZoomQr(true)}
                      title="Click to enlarge QR"
                      className="mx-auto block rounded-lg border border-[#D4B475]/35 bg-white p-1.5 transition hover:scale-[1.02]"
                    >
                      <img
                        src={qr.qrDataUrl}
                        alt={`Hall Ticket QR for ${r.id}`}
                        className="h-36 w-36 object-contain"
                      />
                    </button>
                  ) : (
                    <div className="mx-auto grid h-36 w-36 place-items-center rounded-lg bg-[#EAE3D2] text-[11px] font-medium text-[#5B4622]">
                      Generating QR…
                    </div>
                  )}

                  <div className="mt-3 space-y-1 border-t border-[#D4B475]/30 pt-2.5">
                    <div className="font-mono text-[10.5px] font-bold leading-snug text-[#0B1024] [overflow-wrap:anywhere]">
                      {r.id}
                    </div>
                    <div className="font-mono text-[10px] font-semibold text-[#6B5022] [overflow-wrap:anywhere]">
                      {passNo}
                    </div>
                  </div>

                  {qr?.qrDataUrl && (
                    <div className="mt-2 text-[9.5px] font-semibold uppercase tracking-wider text-[#6D3DF2]">
                      Tap QR to Enlarge
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-[10px] text-zinc-400">
                  <div className="font-semibold uppercase tracking-[0.16em] text-[#F3E7C9]">
                    Carry Valid College ID
                  </div>
                  <div>Report 30 mins prior to slot</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative space-y-4 p-5 text-sm text-zinc-200 sm:p-7">
              <div className="border-b border-[#D4B475]/25 pb-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4B475]">
                  Competitor Guidelines &amp; Desk Verification
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">
                  Entry Instructions — ESPLENDIDEZ &apos;27
                </h3>
              </div>
              <ul className="list-disc space-y-2.5 pl-5 text-xs leading-relaxed text-zinc-300">
                <li>Present this digital QR Hall Ticket or the printed PDF copy at your respective arena check-in desk.</li>
                <li>Every registered participant must present a valid institutional Photo ID card at verification.</li>
                <li>Teams and solo contenders should check in at least <strong>30 minutes before</strong> scheduled fixtures.</li>
                <li>Venue &amp; Dates: <strong>{qr?.festDates || "21–23 Jan 2027"} · {qr?.festVenue || "Department of Engineering & Technology, USTM"}</strong>.</li>
                <li>Official Desk: <strong>esplendidez27@gmail.com</strong> · Instagram: <strong>@esplendidez_27</strong>.</li>
              </ul>
            </div>
          )}

          {/* Perforated Architectural Footer */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#D4B475]/30 bg-[#060914] px-4 py-3 text-[11px] text-zinc-400 sm:px-7">
            <span className="uppercase tracking-[0.14em] text-zinc-400">
              ESPLENDIDEZ &apos;27 · Organising Committee, USTM
            </span>
            <button
              type="button"
              onClick={() => setFlipped(!flipped)}
              className="font-medium text-[#D4B475] underline decoration-[#D4B475]/50 underline-offset-4 hover:text-[#FAF6EE]"
            >
              {flipped ? "← Back to Credential & QR" : "Entry Rules & Instructions →"}
            </button>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2.5 print:hidden">
        <button type="button" className={btn} onClick={() => onReceipt(false)}>Download PDF Hall Ticket</button>
        <button type="button" className={btnGhost} onClick={() => window.print()}>Print E-Pass</button>
        <button type="button" className={btnGhost} onClick={() => onReceipt(true)}>Open PDF</button>
        <button type="button" className={`${btnGhost} ${copied ? "ez-btn-success" : ""}`} onClick={copyPassLink}>
          {copied ? "✓ Link Copied" : "Copy Pass Link"}
        </button>
      </div>

      {zoomQr && qr?.qrDataUrl && (
        <div
          className="fixed inset-0 z-[95] grid place-items-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomQr(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#D4B475]/55 bg-[#FAF7F0] p-6 text-center text-[#0B1024] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6B5022]">
              ESPLENDIDEZ &apos;27 · {r.event}
            </p>
            <p className="mt-1 text-[11px] italic text-zinc-600">&ldquo;{tagline}&rdquo;</p>
            <img src={qr.qrDataUrl} alt="Enlarged QR" className="mx-auto my-4 h-60 w-60 rounded-lg border border-[#D4B475]/30 bg-white p-2" />
            <p className="font-mono text-xs font-bold [overflow-wrap:anywhere]">{r.id}</p>
            <p className="mt-0.5 font-mono text-[11px] text-[#6B5022]">{passNo}</p>
            <button
              type="button"
              onClick={() => setZoomQr(false)}
              className="mt-4 rounded-full bg-[#0B1024] px-6 py-2 text-xs font-semibold text-[#FAF7F0]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
