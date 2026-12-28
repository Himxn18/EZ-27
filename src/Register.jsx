import { useEffect, useState } from "react";
import { HallTicket } from "./HallTicket.jsx";

const API = import.meta.env.VITE_API_URL || "";
export const btn = "rounded-full bg-gradient-to-r from-[#B9C6FF] via-[#B4A4FF] to-[#E9A8D6] px-5 py-2.5 text-sm font-semibold text-[#0B0B1A] disabled:opacity-50 transition hover:opacity-95";
export const btnGhost = "rounded-full border border-white/20 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/5 disabled:opacity-50 transition";
export const input = "w-full rounded-xl border border-white/15 bg-[#12141C] px-3 py-2.5 text-sm text-white";
export const box = "rounded-2xl border border-white/10 bg-[#0B0D13] p-5";
export const font = { fontFamily: "'Poppins', system-ui, sans-serif" };
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

export async function api(path, { body, token, blob } = {}) {
  const r = await fetch(`${API}/api/${path}`, {
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
  }).catch(() => {
    throw new Error("Can't reach the registration server. Check your connection.");
  });
  if (r.ok && blob) return r.blob();
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "The registration server isn't responding.");
  return d;
}

export const save = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

const calcTotal = (ev, count) =>
  !ev ? 0 : ev.group_fee > 0 ? (count > 1 ? ev.group_fee : ev.fee) : ev.fee * (ev.per_member ? count : 1);

const feeLabel = (ev, count) => {
  if (!ev) return "";
  if (ev.fee === 0) return "Free entry (No registration fee)";
  if (ev.group_fee > 0) {
    if (ev.max_size === 2) {
      return count > 1
        ? `Double entry ₹${ev.group_fee} (Single ₹${ev.fee})`
        : `Single entry ₹${ev.fee} (Double ₹${ev.group_fee})`;
    }
    return count > 1
      ? `Group (${count} members) ₹${ev.group_fee} (Solo ₹${ev.fee})`
      : `Solo ₹${ev.fee} (Group ₹${ev.group_fee})`;
  }
  if (ev.per_member) return `Fee ₹${ev.fee} × ${count} participants`;
  return ev.max_size > 1 ? `Whole team fee ₹${ev.fee}` : `Entry fee ₹${ev.fee}`;
};

export function RegisterHost() {
  const [id, setId] = useState(null);
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [draft, setDraft] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const open = (e) => {
      setId(e.detail);
      setMembers([]);
      setDraft(null);
      setErr("");
      setBusy(false);
      api("events").then(setEvents).catch((x) => setErr(x.message));
    };
    window.addEventListener("ez-register", open);
    if (new URLSearchParams(location.search).has("test")) {
      open({ detail: 29 });
    }
    return () => window.removeEventListener("ez-register", open);
  }, []);

  if (!id) return null;
  const ev = events.find((e) => e.id === id);
  const open = ev?.enabled && ev.fee >= 0;
  const team = ev?.max_size > 1;
  const need = open ? Math.max(members.length, ev.min_size - 1) : 0;
  const list = Array.from({ length: need }, (_, i) => members[i] || "");
  const count = open ? 1 + list.length : 1;
  const total = open ? calcTotal(ev, count) : 0;

  const reviewForm = (e) => {
    e.preventDefault();
    setErr("");
    const data = Object.fromEntries(new FormData(e.target));
    if (!/^\S+@\S+\.\S+$/.test(String(data.email || "").trim())) {
      return setErr("Enter a valid email address.");
    }
    if (!/^[6-9]\d{9}$/.test(String(data.mobile || "").trim())) {
      return setErr("Enter a valid 10-digit mobile number.");
    }
    if (count > 1 && !String(data.team || "").trim()) {
      return setErr("Enter a team name.");
    }
    if (list.some((m) => !m.trim())) {
      return setErr("Enter names for all team members.");
    }
    setDraft({ ...data, members: list.map((m) => m.trim()) });
  };

  const confirmAndPay = async () => {
    if (busy || !draft) return;
    setBusy(true);
    setErr("");
    try {
      const r = await api("register", { body: { ...draft, eventId: id } });
      store.set(r.id, r.token);
      location.href = `/?reg=${r.id}&go=1#${r.token}`;
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => (
    <label className="text-xs text-zinc-400">
      {label}
      <input name={name} required maxLength={120} defaultValue={draft?.[name] || ""} className={`${input} mt-1`} {...props} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-black/85 p-3 text-zinc-300" role="dialog" aria-modal="true" style={font}>
      {draft ? (
        <div className={`${box} mx-auto max-w-xl space-y-4`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-white">Review Registration & Fee</h2>
            <button type="button" onClick={() => setId(null)} aria-label="Close">✕</button>
          </div>
          <dl className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#12141C] p-4 text-sm sm:grid-cols-2">
            {[
              ["Event", ev.name],
              ["Participant", draft.name],
              ["Email", draft.email],
              ["Mobile", draft.mobile],
              ["College", draft.college],
              ["Course", draft.course],
              ["Location", `${draft.city}, ${draft.state}`],
              ["Participation", count > 1 ? `Team "${draft.team}" (${count})` : "Individual"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-zinc-500">{k}</dt>
                <dd className="text-white break-words">{v}</dd>
              </div>
            ))}
            {draft.members.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-zinc-500">Team Members</dt>
                <dd className="text-white">{draft.members.join(", ")}</dd>
              </div>
            )}
          </dl>
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm">
            <span>{feeLabel(ev, count)}</span>
            <b className="text-base text-white">Total ₹{total}</b>
          </div>
          {err && <p role="alert" className="text-sm text-rose-300">{err}</p>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className={btnGhost} disabled={busy} onClick={() => setDraft(null)}>Back to edit</button>
            <button type="button" className={`${btn} flex-1`} disabled={busy} onClick={confirmAndPay}>
              {busy
                ? "Creating registration…"
                : total > 0
                ? `Proceed to pay ₹${total}`
                : "Complete Free Registration"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={reviewForm} className={`${box} mx-auto grid max-w-xl gap-3 sm:grid-cols-2`}>
          <div className="flex justify-between gap-3 sm:col-span-2">
            <div>
              <h2 className="text-xl font-semibold text-white">Register for {ev?.name || "event"}</h2>
              {ev?.id === 29 && (
                <p className="mt-1 inline-block rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  TEST MODE — ₹1 real payment, email &amp; Hall Ticket test (tagged TEST in Admin)
                </p>
              )}
            </div>
            <button type="button" onClick={() => setId(null)} aria-label="Close">✕</button>
          </div>
          {!ev && !err && <p className="sm:col-span-2">Loading event details…</p>}
          {ev && !open && <p className="sm:col-span-2">Registration for this event isn't open yet. Check back soon.</p>}
          {open && <>
            {field("name", "Full name")}
            {field("email", "Email", { type: "email" })}
            {field("mobile", "Mobile number", { inputMode: "numeric", pattern: "[6-9][0-9]{9}", title: "10-digit Indian mobile number" })}
            {field("college", "College/University")}
            {field("course", "Course and department")}
            {field("state", "State")}
            {field("city", "City")}
            <p className="text-xs text-zinc-400">
              Participation<br />
              <span className="text-sm text-white">{count > 1 ? `Team of ${count}` : "Individual"}</span>
            </p>
            {team && count > 1 && field("team", "Team name")}
            {list.map((m, i) => (
              <label key={i} className="text-xs text-zinc-400">
                Member {i + 2} name
                <input required value={m} onChange={(e) => setMembers(list.map((v, j) => (j === i ? e.target.value : v)))} className={`${input} mt-1`} />
              </label>
            ))}
            {team && (
              <div className="flex gap-4 text-sm sm:col-span-2">
                {count < ev.max_size && (
                  <button type="button" className="underline" onClick={() => setMembers([...list, ""])}>Add team member</button>
                )}
                {count > ev.min_size && (
                  <button type="button" className="underline" onClick={() => setMembers(list.slice(0, -1))}>Remove last member</button>
                )}
              </div>
            )}
            <p className="text-white sm:col-span-2">
              {feeLabel(ev, count)}. <b>Total ₹{total}</b>
            </p>
            <button className={`${btn} sm:col-span-2`} disabled={busy}>Review & continue</button>
          </>}
          {err && <p role="alert" className="text-sm text-rose-300 sm:col-span-2">{err}</p>}
        </form>
      )}
    </div>
  );
}

const STATUS_META = {
  PAID: { title: "✓ Registration Confirmed for ESPLENDIDEZ '27", tone: "text-emerald-300", label: "SUCCESSFUL" },
  REVIEW: { title: "Payment Submitted — Pending Verification", tone: "text-amber-300", label: "PENDING VERIFICATION" },
  FAILED: { title: "Payment Failed", tone: "text-rose-300", label: "FAILED" },
  CANCELLED: { title: "Payment Cancelled", tone: "text-zinc-200", label: "CANCELLED" },
  EXPIRED: { title: "Payment Session Expired", tone: "text-amber-300", label: "EXPIRED" },
  REFUNDED: { title: "Payment Refunded", tone: "text-sky-300", label: "REFUNDED" },
  PENDING: { title: "Payment Pending", tone: "text-white", label: "PENDING" },
};

export function Status() {
  const q = new URLSearchParams(location.search);
  const id = q.get("reg");
  const token = location.hash.slice(1) || store.get(id);
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = (verify = false) =>
    api(`reg/${id}${verify ? "/verify" : ""}`, { token, body: verify ? {} : undefined })
      .then(setR)
      .catch((x) => setErr(x.message));

  const pay = async () => {
    setBusy(true);
    setErr("");
    try {
      const res = await api(`reg/${id}/pay`, { body: {}, token });
      if (res.free) {
        if (res.registration) setR(res.registration);
        else await load(true);
        setBusy(false);
        return;
      }
      location.href = res.checkoutUrl;
    } catch (x) {
      setErr(x.message);
      setBusy(false);
      load(true);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setErr("");
    try {
      setR(await api(`reg/${id}/cancel`, { body: {}, token }));
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (new URLSearchParams(location.search).get("go")) {
      history.replaceState(null, "", `/?reg=${id}#${token}`);
      Promise.resolve().then(pay);
    } else {
      load(true);
    }
    const t = setInterval(() => load(true), 5000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line

  const stateKey = r?.status === "PAID" ? "PAID" : r?.status === "REFUNDED" ? "REFUNDED" : r?.payment_status || "PENDING";
  const meta = STATUS_META[stateKey] || STATUS_META.PENDING;
  const paid = stateKey === "PAID";
  const canPay = r && !paid && stateKey !== "REVIEW" && stateKey !== "REFUNDED";

  const receipt = async (print) => {
    const w = print && window.open();
    try {
      const b = await api(`reg/${id}/receipt`, { token, blob: true });
      if (w) w.location = URL.createObjectURL(b);
      else save(b, `${id}-receipt.pdf`);
    } catch (x) {
      w?.close();
      setErr(x.message);
    }
  };

  return (
    <main className="min-h-screen bg-[#07080A] p-4 text-zinc-300" style={font}>
      <div className={`${box} mx-auto ${paid ? "max-w-3xl" : "max-w-lg"} space-y-4`}>
        <h1 className={`text-xl font-semibold ${r ? meta.tone : "text-white"}`}>
          {r ? meta.title : busy ? "Opening secure payment checkout…" : "Verifying your registration…"}
        </h1>

        {paid && r ? (
          <HallTicket r={r} token={token} onReceipt={receipt} onError={setErr} />
        ) : (
          <>
            {stateKey === "REVIEW" && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-100 space-y-1">
                <div className="font-semibold text-amber-300">
                  ✓ UTR Submitted{r?.utr ? ` (${r.utr})` : ""} — Waiting for Organiser Verification
                </div>
                <p>
                  Do not pay again. This page checks automatically every 5 seconds — as soon as the organiser verifies your payment, your <strong>Interactive QR Hall Ticket</strong> will appear here and be sent to your email.
                </p>
              </div>
            )}
            {(stateKey === "FAILED" || stateKey === "CANCELLED" || stateKey === "EXPIRED") && (
              <p className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-xs text-rose-200">
                {r?.failure_reason || "Your registration is not confirmed yet. You can safely retry the payment below."}
              </p>
            )}

            {r && (
              <dl className="grid grid-cols-[8.5rem_1fr] gap-y-1.5 break-all text-sm">
                {[
                  ["Name", r.name],
                  ["Event", r.event],
                  ["Registration ID", r.id],
                  ["Order ID", r.order_id],
                  ["Team", r.team],
                  ["Members", r.members],
                  ["College", r.college],
                  ["Transaction (UTR)", r.utr],
                  ["Amount due", `₹${r.amount}`],
                  ["Registration", stateKey === "REFUNDED" ? "REFUNDED" : "PENDING"],
                  ["Payment status", meta.label],
                  ["Verified at", r.verified_at ? new Date(r.verified_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : ""],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-zinc-500">{k}</dt>
                      <dd className="text-white">{v}</dd>
                    </div>
                  ))}
              </dl>
            )}

            <div className="flex flex-wrap gap-3">
              {canPay && (
                <button className={btn} disabled={busy} onClick={pay}>
                  {busy ? "Opening payment…" : ["FAILED", "CANCELLED", "EXPIRED"].includes(stateKey) ? "Retry payment" : "Proceed to pay"}
                </button>
              )}
              {r && stateKey === "PENDING" && r.order_id && (
                <button className={btnGhost} disabled={busy} onClick={cancel}>Cancel payment</button>
              )}
              {r && (
                <button className={btnGhost} disabled={busy} onClick={() => load(true)}>Refresh status</button>
              )}
            </div>
          </>
        )}

        {err && <p role="alert" className="text-sm text-rose-300">{err}</p>}
        <p className="text-xs text-zinc-500 print:hidden">Bookmark this page to view your Hall Ticket anytime. Help: esplendidez27@gmail.com</p>
        <a href="/" className="inline-block text-sm underline print:hidden">Back to the festival site</a>
      </div>
    </main>
  );
}
