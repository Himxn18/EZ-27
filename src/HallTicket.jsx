import { useEffect, useState } from "react";
import { api, btn, btnGhost, font } from "./Register.jsx";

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

  const copyPassLink = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/?reg=${r.id}&ticket=1#${token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <section className="space-y-4 print:text-black" style={font}>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#9BB4FF] via-[#9333EA] to-[#F2A6D0] p-[1.5px] shadow-[0_24px_80px_-20px_rgba(147,51,234,0.65)]">
        <div className="relative overflow-hidden rounded-[calc(1.5rem-1.5px)] bg-[#090A10]">
          {/* Celestial violet glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 15% 0%, rgba(155,180,255,0.22), transparent 55%), radial-gradient(ellipse at 90% 10%, rgba(147,51,234,0.28), transparent 55%), radial-gradient(ellipse at 50% 100%, rgba(242,166,208,0.14), transparent 60%)",
            }}
          />

          {/* Top poster header */}
          <div className="relative border-b border-white/10 bg-gradient-to-r from-[#12152B]/90 via-[#1E1438]/90 to-[#291432]/90 px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img src="/ez-logo.png" alt="ESPLENDIDEZ '27" className="h-14 w-14 rounded-2xl border border-white/15 bg-black/40 object-contain p-1" />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C4A3FF]">
                    Department of Engineering &amp; Technology, USTM Presents
                  </p>
                  <h2 className="mt-0.5 bg-gradient-to-r from-white via-[#D8B4FE] to-[#F2A6D0] bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">
                    ESPLENDIDEZ &apos;27
                  </h2>
                  <p className="text-xs italic text-[#F2A6D0]">Where Excellence Meets Absolute Insanity</p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                  ✓ OFFICIAL HALL TICKET
                </span>
                <div className="mt-1.5 font-mono text-sm font-bold text-white">{passNo}</div>
              </div>
            </div>
          </div>

          {!flipped ? (
            <div className="relative grid gap-6 p-6 md:grid-cols-[1fr_13.5rem]">
              {/* Left: Event & Participant Info */}
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#C4A3FF]/25 bg-white/[0.03] p-4">
                  <div className="text-[11px] uppercase tracking-wider text-[#9BB4FF]">Admit Pass For Event</div>
                  <div className="mt-0.5 text-xl font-bold text-white">
                    {r.event_code ? <span className="mr-2 font-mono text-sm text-[#C4A3FF]">[{r.event_code}]</span> : null}
                    {r.event}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-zinc-300">
                    <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5 font-mono">{r.id}</span>
                    <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5">
                      {r.team ? `Team "${r.team}" (${r.size})` : "Individual Entry"}
                    </span>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-emerald-300">
                      {r.amount > 0 ? `Paid ₹${r.amount}` : "Free Entry (No Fee)"}
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                  {[
                    ["Participant", r.name],
                    ["College", r.college],
                    ["Course", r.course],
                    ["Mobile / Email", `${r.mobile} · ${r.email}`],
                    ["City / State", `${r.city}, ${r.state}`],
                    ["UTR Reference", r.utr || "—"],
                    ["Verified At", verifiedIst],
                    ["Venue", qr?.festVenue || "Department of Engineering & Technology, USTM"],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-white/10 bg-[#12141C]/80 px-3 py-2">
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">{k}</dt>
                      <dd className="mt-0.5 break-words font-medium text-white">{v}</dd>
                    </div>
                  ))}
                </dl>

                {membersList.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#12141C]/80 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Team Members</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="rounded-full border border-[#C4A3FF]/40 bg-[#C4A3FF]/15 px-2.5 py-0.5 text-xs text-white">
                        {r.name} (Lead)
                      </span>
                      {membersList.map((m, i) => (
                        <span key={i} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-200">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Scannable QR Pass Stub */}
              <div className="flex flex-col items-center justify-between rounded-2xl border border-[#C4A3FF]/35 bg-white p-4 text-center text-[#1E1035]">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6D28D9]">
                  Entry Verification QR
                </div>
                {qr?.qrDataUrl ? (
                  <button
                    type="button"
                    onClick={() => setZoomQr(true)}
                    title="Click to enlarge QR"
                    className="my-2 rounded-xl border border-purple-200 p-1.5 transition hover:scale-[1.03]"
                  >
                    <img src={qr.qrDataUrl} alt={`Hall Ticket QR for ${r.id}`} className="h-40 w-40 object-contain" />
                  </button>
                ) : (
                  <div className="my-4 grid h-40 w-40 place-items-center rounded-xl bg-purple-50 text-xs text-purple-700">
                    Generating QR…
                  </div>
                )}
                <div>
                  <div className="font-mono text-xs font-bold text-[#1E1035]">{r.id}</div>
                  <div className="text-[11px] text-zinc-600">{passNo}</div>
                  <div className="mt-1 text-[10px] font-medium text-[#7C3AED]">Tap QR to enlarge</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative space-y-4 p-6 text-sm text-zinc-300">
              <h3 className="text-lg font-semibold text-white">Welcome &amp; Entry Guidelines — ESPLENDIDEZ &apos;27</h3>
              <p className="text-zinc-300">
                Welcome from the <strong className="text-[#C4A3FF]">ESPLENDIDEZ &apos;27 Organising Committee</strong> at the University of Science &amp; Technology Meghalaya (USTM).
              </p>
              <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-zinc-300">
                <li>Present this interactive E-Pass QR or the attached PDF Hall Ticket at the event registration desk.</li>
                <li>All team members must carry a valid College / University Photo ID card for verification.</li>
                <li>Report to your event desk at least <strong>30 minutes before</strong> your scheduled slot.</li>
                <li>Edition &amp; Venue: <strong>{qr?.festDates || "2027"} · {qr?.festVenue || "Department of Engineering & Technology, USTM"}</strong>.</li>
                <li>Helpdesk: <strong>esplendidez27@gmail.com</strong> · Instagram: <strong>@esplendidez_27</strong>.</li>
              </ul>
            </div>
          )}

          {/* Tear-off style footer */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-white/15 bg-black/40 px-6 py-3 text-xs text-zinc-400">
            <span>Organising Committee · ESPLENDIDEZ &apos;27, USTM</span>
            <button type="button" onClick={() => setFlipped(!flipped)} className="text-[#C4A3FF] underline">
              {flipped ? "← Show Ticket & QR" : "View Entry Instructions & Rules →"}
            </button>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2.5 print:hidden">
        <button type="button" className={btn} onClick={() => onReceipt(false)}>Download PDF Hall Ticket</button>
        <button type="button" className={btnGhost} onClick={() => window.print()}>Print E-Pass</button>
        <button type="button" className={btnGhost} onClick={() => onReceipt(true)}>Open PDF</button>
        <button type="button" className={btnGhost} onClick={copyPassLink}>
          {copied ? "✓ Link Copied" : "Copy Pass Link"}
        </button>
      </div>

      {zoomQr && qr?.qrDataUrl && (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-black/85 p-4" onClick={() => setZoomQr(false)} role="dialog" aria-modal="true">
          <div className="rounded-3xl border border-[#C4A3FF]/40 bg-white p-6 text-center text-[#1E1035]" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs font-bold uppercase tracking-widest text-[#6D28D9]">ESPLENDIDEZ &apos;27 · {r.event}</p>
            <img src={qr.qrDataUrl} alt="Enlarged QR" className="mx-auto my-3 h-64 w-64" />
            <p className="font-mono text-sm font-bold">{r.id} · {passNo}</p>
            <button type="button" onClick={() => setZoomQr(false)} className="mt-4 rounded-full bg-[#1E1035] px-5 py-2 text-xs font-semibold text-white">
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
