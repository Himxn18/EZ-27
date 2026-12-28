import { useEffect, useRef, useState } from "react";
import { api, save, btn, btnGhost, input, box, font } from "./Register.jsx";

const ADMIN_KEY = "ez_admin_token";
const BADGE = {
  PAID: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  REVIEW: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  PENDING: "border-zinc-400/30 bg-white/5 text-zinc-200",
  FAILED: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-zinc-300",
  EXPIRED: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  REFUNDED: "border-sky-400/30 bg-sky-400/10 text-sky-300",
};

const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "—";

const receiptCode = (no) => (no ? `EZ27-R${String(no).padStart(5, "0")}` : "—");
const rowStatus = (r) =>
  r.status === "PAID" ? "PAID" : r.status === "REFUNDED" ? "REFUNDED" : r.payment_status || "PENDING";

export function Admin() {
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(ADMIN_KEY) || ""; } catch { return ""; }
  });
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("payments");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [find, setFind] = useState("");
  const [ev, setEv] = useState("");
  const [st, setSt] = useState("");
  const [scope, setScope] = useState("all");
  const [logFilter, setLogFilter] = useState("");
  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(null); // { type: 'verify'|'reject'|'refund', row }
  const seenReviewsRef = useRef(null);
  const seenRegsRef = useRef(null);

  const beepAlert = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {}
  };

  const notifyDesktop = (title, body) => {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(title, { body });
      }
    } catch {}
  };

  const persistToken = (t) => {
    setToken(t);
    try {
      if (t) sessionStorage.setItem(ADMIN_KEY, t);
      else sessionStorage.removeItem(ADMIN_KEY);
    } catch {}
  };

  const load = async (t = token) => {
    if (!t) return;
    try {
      const data = await api("admin/data", { token: t });
      const reviewRows = data.rows.filter((x) => rowStatus(x) === "REVIEW");
      const curReviews = new Set(reviewRows.map((x) => `${x.id}:${x.utr || ""}`));
      const curRegs = new Set(data.rows.map((x) => x.id));

      if (seenReviewsRef.current) {
        const freshReviews = reviewRows.filter((x) => !seenReviewsRef.current.has(`${x.id}:${x.utr || ""}`));
        const freshRegs = data.rows.filter((x) => !seenRegsRef.current.has(x.id));
        if (freshReviews.length > 0) {
          const r = freshReviews[0];
          beepAlert();
          notifyDesktop("Payment UTR Ready to Verify", `${r.name} · ${r.event} · ₹${r.amount} (UTR: ${r.utr || "—"})`);
          setNotice(`New UTR submitted by ${r.name} (${r.event}, ₹${r.amount}) — ready to verify.`);
        } else if (freshRegs.length > 0) {
          const r = freshRegs[0];
          beepAlert();
          notifyDesktop("New Registration", `${r.name} registered for ${r.event} (₹${r.amount})`);
        }
      }
      seenReviewsRef.current = curReviews;
      seenRegsRef.current = curRegs;

      setD(data);
      const reviewParam = new URLSearchParams(location.search).get("review");
      if (reviewParam) {
        const target = data.rows.find((x) => x.id === reviewParam);
        history.replaceState(null, "", "/admin");
        if (target && rowStatus(target) !== "PAID" && rowStatus(target) !== "REFUNDED") {
          setModal({ type: "verify", row: target });
        }
      }
      if (detail) {
        const refreshed = data.rows.find((x) => x.id === detail.id);
        if (refreshed) setDetail(refreshed);
      }
    } catch (x) {
      if (/sign in/i.test(x.message)) {
        persistToken("");
        setD(null);
      }
      throw x;
    }
  };

  const act = async (fn) => {
    setErr("");
    setNotice("");
    setBusy(true);
    try {
      await fn();
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (token && !d) load(token).catch(() => {});
  }, []); // eslint-disable-line

  useEffect(() => {
    if (!d || !autoRefresh || !token) return;
    const t = setInterval(() => load(token).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [d, autoRefresh, token]); // eslint-disable-line

  const login = (e) => {
    e.preventDefault();
    act(async () => {
      const r = await api("admin/login", { body: Object.fromEntries(new FormData(e.target)) });
      persistToken(r.token);
      await load(r.token);
    });
  };

  const openReceipt = (r, print = false) =>
    act(async () => {
      const w = print ? window.open() : null;
      try {
        const b = await api(`reg/${r.id}/receipt`, { token, blob: true });
        if (w) w.location = URL.createObjectURL(b);
        else save(b, `${receiptCode(r.receipt)}-${r.id}.pdf`);
      } catch (x) {
        w?.close();
        throw x;
      }
    });

  if (!d) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#07080A] p-4 text-white" style={font}>
        <form onSubmit={login} className={`${box} grid w-full max-w-sm gap-3`}>
          <h1 className="text-lg font-semibold">ESPLENDIDEZ '27 — Organiser Panel</h1>
          <p className="text-xs text-zinc-400">Sign in to manage registrations, UPI payments, receipts, and event fees.</p>
          <input name="user" required placeholder="Username" className={input} />
          <input name="password" type="password" required placeholder="Password" className={input} />
          <button className={btn} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          {err && <p className="text-sm text-rose-300">{err}</p>}
          <a href="/" className="text-center text-xs text-zinc-400 underline">Back to festival site</a>
        </form>
      </main>
    );
  }

  const liveRows = d.rows.filter((r) => !r.is_test);
  const testRows = d.rows.filter((r) => r.is_test);
  const cleanupCount = d.rows.filter((r) => !!r.is_test || ["FAILED", "CANCELLED", "EXPIRED"].includes(rowStatus(r))).length;
  const paid = liveRows.filter((r) => rowStatus(r) === "PAID");
  const sum = (a) => a.reduce((n, r) => n + r.amount, 0);
  const countStatus = (s) => liveRows.filter((r) => rowStatus(r) === s).length;
  const rows = d.rows.filter((r) => {
    const q = find.trim().toLowerCase();
    const hay = `${r.name} ${r.mobile} ${r.email} ${r.college} ${r.course} ${r.city} ${r.id} ${r.order_id || ""} ${r.gateway_id || ""} ${r.utr || ""} ${receiptCode(r.receipt)}`.toLowerCase();
    const scopeOk = scope === "all" || (scope === "live" && !r.is_test) || (scope === "test" && !!r.is_test);
    return scopeOk && (!q || hay.includes(q)) && (!ev || r.event_id === +ev) && (!st || rowStatus(r) === st);
  });

  const logs = d.logs.filter((l) => {
    const q = logFilter.trim().toLowerCase();
    return !q || `${l.reg_id || ""} ${l.action} ${l.detail}`.toLowerCase().includes(q);
  });

  const submitModal = (e) => {
    e.preventDefault();
    if (!modal) return;
    const f = Object.fromEntries(new FormData(e.target));
    act(async () => {
      const { type, row } = modal;
      if (type === "verify") {
        await api("admin/review", { token, body: { orderId: row.order_id, approve: true, utr: f.utr, amount: f.amount } });
        setNotice(`Payment verified and receipt issued for ${row.id}.`);
      } else if (type === "reject") {
        await api("admin/review", { token, body: { orderId: row.order_id, approve: false, reason: f.reason } });
        setNotice(`Payment rejected for ${row.id}.`);
      } else if (type === "refund") {
        await api("admin/refund", { token, body: { orderId: row.order_id, reason: f.reason } });
        setNotice(`Marked ${row.id} as refunded.`);
      }
      setModal(null);
      await load();
    });
  };

  const syncAll = () =>
    act(async () => {
      const res = await api("admin/sync-all", { token, body: {} });
      await load();
      setNotice(`Synced ${res.synced} of ${res.checked} pending/review session(s) with YouPI-PG.`);
    });

  const previewEmail = (r) =>
    act(async () => {
      const w = window.open();
      try {
        const b = await api(`admin/email-preview/${r.id}`, { token, blob: true });
        if (w) w.location = URL.createObjectURL(b);
      } catch (x) {
        w?.close();
        throw x;
      }
    });

  const syncRow = (r) =>
    act(async () => {
      await api("admin/sync", { token, body: { orderId: r.order_id } });
      await load();
      setNotice(`Synced ${r.order_id} with YouPI-PG.`);
    });

  const resendEmail = (r, kind) =>
    act(async () => {
      const res = await api("admin/resend-email", { token, body: { regId: r.id, kind } });
      await load();
      if (res.mode === "smtp" && res.ok) {
        setNotice(`Sent ${kind === "hall_ticket" ? "Hall Ticket" : "Welcome"} email to ${r.email}.`);
      } else if (res.mode === "preview") {
        setNotice(`Saved local ${kind} email preview for ${r.email} (set SMTP_PASS in server/.env to send live Gmail).`);
      } else {
        throw new Error(res.error || "Email dispatch failed.");
      }
    });

  const deleteRow = (r) => {
    const s = rowStatus(r);
    const msg =
      s === "PAID"
        ? `Delete PAID registration ${r.id} (${r.name}, ₹${r.amount})? This permanently removes its payment and receipt record.`
        : `Delete registration ${r.id} (${r.name}, ${r.event}, ${s})?`;
    if (!window.confirm(msg)) return;
    act(async () => {
      await api("admin/delete", { token, body: { regId: r.id } });
      if (detail?.id === r.id) setDetail(null);
      await load();
      setNotice(`Deleted registration ${r.id}.`);
    });
  };

  const cleanupRows = (count) => {
    if (!window.confirm(`Delete ${count} failed, cancelled, expired, and test registration(s)? Paid and active pending live entries are kept.`)) {
      return;
    }
    act(async () => {
      const res = await api("admin/cleanup", { token, body: {} });
      setDetail(null);
      await load();
      setNotice(`Removed ${res.deleted} unnecessary registration(s).`);
    });
  };

  const saveEvent = (e) => {
    e.preventDefault();
    const f = e.target;
    act(async () => {
      await api("admin/event", {
        token,
        body: {
          id: f.dataset.id,
          fee: f.fee.value,
          group_fee: f.group_fee.value,
          min_size: f.min.value,
          max_size: f.max.value,
          per_member: +f.per.checked,
          enabled: +f.on.checked,
        },
      });
      await load();
      setNotice(`Saved event settings for ${f.dataset.name}.`);
    });
  };

  return (
    <main className="min-h-screen space-y-5 bg-[#07080A] p-4 sm:p-6 text-sm text-zinc-200" style={font}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white">ESPLENDIDEZ '27 — Admin & Payment Tracker</h1>
          <p className="text-xs text-zinc-400">All registrations, participant profiles, UPI payments, timestamps & receipts in one place.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            Live (5s)
          </label>
          {typeof Notification !== "undefined" && Notification.permission === "default" && (
            <button className={btnGhost} onClick={() => Notification.requestPermission()}>
              Enable Desktop Alerts
            </button>
          )}
          <button className={btnGhost} disabled={busy} onClick={syncAll}>Sync Gateway</button>
          <button className={btn} disabled={busy} onClick={() => act(() => load())}>Refresh</button>
          <button className={btnGhost} onClick={() => act(async () => save(await api("admin/csv", { token, blob: true }), "registrations.csv"))}>
            Export CSV
          </button>
          <a href="/?test=1" target="_blank" rel="noreferrer" className={btnGhost}>Run ₹1 Test</a>
          <a href="/" className={btnGhost}>Site</a>
          <button className={btnGhost} onClick={() => { persistToken(""); setD(null); }}>Sign out</button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          ["Live Regs", liveRows.length],
          ["Confirmed (PAID)", paid.length],
          ["Live Collected", `₹${sum(paid)}`],
          ["Needs Review", countStatus("REVIEW")],
          ["Pending Pay", countStatus("PENDING")],
          ["Failed / Exp", countStatus("FAILED") + countStatus("EXPIRED") + countStatus("CANCELLED")],
          ["Receipts Issued", liveRows.filter((r) => r.receipt).length],
          ["Test Runs", testRows.length],
        ].map(([k, v]) => (
          <div key={k} className={box}>
            <div className="text-xs text-zinc-400">{k}</div>
            <div className="mt-1 text-lg font-semibold text-white">{v}</div>
          </div>
        ))}
      </div>

      {err && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-rose-200">{err}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-emerald-200">{notice}</p>}

      {d.rows.some((r) => rowStatus(r) === "REVIEW") && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-amber-300">
              ⚠ {d.rows.filter((r) => rowStatus(r) === "REVIEW").length} Payment(s) Waiting for Bank Verification
            </b>
            <span className="text-xs text-amber-200/80">Check the UTR in your Abhi Classes UPI app and click Verify Now</span>
          </div>
          <div className="space-y-1.5">
            {d.rows.filter((r) => rowStatus(r) === "REVIEW").map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-black/30 px-3 py-2 text-xs">
                <div>
                  <b className="text-white">{r.name}</b> ({r.mobile}) · {r.event}
                  {!!r.is_test && <span className="ml-2 rounded-full border border-amber-400/40 bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">TEST</span>}
                  {" · "}
                  <b className="text-emerald-300">₹{r.amount}</b> · UTR: <span className="font-mono text-amber-200">{r.utr || "—"}</span>
                </div>
                <button
                  className="rounded-full bg-emerald-400 px-3 py-1 font-semibold text-[#07150f] hover:bg-emerald-300"
                  onClick={() => setModal({ type: "verify", row: r })}
                >
                  Verify Now
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          ["payments", `Registrations & Payments (${d.rows.length})`],
          ["events", `Events & Revenue (${d.events.length})`],
          ["logs", `Activity Logs (${d.logs.length})`],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={tab === k ? btn : btnGhost}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "payments" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              placeholder="Search name, mobile, email, college, Reg ID, UTR, Receipt #"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              className={`${input} max-w-md`}
            />
            <select value={ev} onChange={(e) => setEv(e.target.value)} className={`${input} max-w-52`}>
              <option value="">All events</option>
              {d.events.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
            <select value={st} onChange={(e) => setSt(e.target.value)} className={`${input} max-w-44`}>
              <option value="">All statuses</option>
              {["PAID", "REVIEW", "PENDING", "FAILED", "CANCELLED", "EXPIRED", "REFUNDED"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select value={scope} onChange={(e) => setScope(e.target.value)} className={`${input} max-w-36`}>
              <option value="all">All (Live + Test)</option>
              <option value="live">Live Only</option>
              <option value="test">Test Only</option>
            </select>
            {cleanupCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => cleanupRows(cleanupCount)}
                className="rounded-full border border-rose-400/35 bg-rose-400/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-400/20"
              >
                Delete Failed/Test ({cleanupCount})
              </button>
            )}
            <span className="self-center text-xs text-zinc-400">Showing {rows.length} of {d.rows.length}</span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0D13]">
            <table className="w-full text-left">
              <thead className="border-b border-white/10 text-xs text-zinc-400">
                <tr>
                  <th className="p-3">User Details</th>
                  <th className="p-3">Registered Event & Team</th>
                  <th className="p-3">Payment & Timestamps</th>
                  <th className="p-3">Receipt</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-zinc-400">No registrations match your filter.</td>
                  </tr>
                )}
                {rows.map((r) => {
                  const s = rowStatus(r);
                  return (
                    <tr key={r.id} className="border-t border-white/10 align-top hover:bg-white/[0.02]">
                      <td className="p-3">
                        <b className="text-white">{r.name}</b>
                        <div className="text-xs text-zinc-300">{r.mobile} · {r.email}</div>
                        <div className="text-xs text-zinc-400">{r.college} ({r.course})</div>
                        <div className="text-xs text-zinc-500">{r.city}, {r.state}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <b className="text-white">{r.event}</b>
                          {!!r.is_test && (
                            <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              TEST
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">Reg: {r.id}</div>
                        <div className="text-xs text-zinc-400">
                          {r.team ? `Team "${r.team}" (${r.size})` : `Individual (${r.size})`}
                          {r.members ? ` · ${r.members}` : ""}
                        </div>
                        <div className="text-xs text-zinc-500">Registered: {fmtTime(r.created)}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <b className="text-white">₹{r.amount}</b>
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE[s] || BADGE.PENDING}`}>{s}</span>
                        </div>
                        <div className="mt-1 text-xs text-zinc-300">
                          UTR: <span className="font-mono text-white">{r.utr || "—"}</span>
                          {r.method ? ` · ${r.method}` : ""}
                        </div>
                        <div className="text-xs text-zinc-400">Order: {r.order_id || "—"}</div>
                        <div className="text-xs text-zinc-500">
                          {r.paid_at ? `Paid: ${fmtTime(r.paid_at)}` : r.payment_created ? `Initiated: ${fmtTime(r.payment_created)}` : "Checkout not opened"}
                        </div>
                        {r.failure_reason && <div className="text-xs text-rose-300">Note: {r.failure_reason}</div>}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {r.receipt ? (
                          <div className="space-y-1">
                            <div className="font-mono text-xs text-emerald-300">{receiptCode(r.receipt)}</div>
                            <div className="text-[11px] text-zinc-500">{fmtTime(r.receipt_created)}</div>
                            <div className="flex gap-2 text-xs">
                              <button className="underline text-white" onClick={() => openReceipt(r, false)}>Download</button>
                              <button className="underline text-zinc-300" onClick={() => openReceipt(r, true)}>Print</button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap space-x-2 text-xs">
                        <button className="underline text-zinc-200" onClick={() => setDetail(r)}>Details</button>
                        {s === "PAID" ? (
                          <button className="text-amber-300 underline" onClick={() => setModal({ type: "refund", row: r })}>Refund</button>
                        ) : (
                          r.order_id && s !== "REFUNDED" && (
                            <>
                              <button className="underline" onClick={() => syncRow(r)}>Sync</button>
                              <button className="text-emerald-300 underline" onClick={() => setModal({ type: "verify", row: r })}>Verify</button>
                              <button className="text-rose-300 underline" onClick={() => setModal({ type: "reject", row: r })}>Reject</button>
                            </>
                          )
                        )}
                        <button className="text-rose-300/80 underline hover:text-rose-200" onClick={() => deleteRow(r)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "events" && (
        <section className="space-y-2">
          <p className="text-xs text-zinc-400">Configure per-person fees, whole-team fees, or Solo/Single (`Fee ₹`) + Group/Double (`Group ₹`) tiers.</p>
          <div className="space-y-1">
            {d.events.map((e) => {
              const evAll = d.rows.filter((r) => r.event_id === e.id);
              const evPaid = paid.filter((r) => r.event_id === e.id);
              return (
                <form key={e.id} data-id={e.id} data-name={e.name} onSubmit={saveEvent} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0B0D13] px-4 py-2.5">
                  <b className="w-44 text-white">{e.name}</b>
                  {[["fee", "Fee ₹", e.fee], ["group_fee", "Group ₹", e.group_fee || 0], ["min", "Min", e.min_size], ["max", "Max", e.max_size]].map(([n, l, v]) => (
                    <label key={n} className="text-xs text-zinc-400">
                      {l} <input name={n} type="number" min="0" defaultValue={v} className="ml-1 w-20 rounded border border-white/15 bg-[#12141C] p-1 text-white" />
                    </label>
                  ))}
                  <label className="text-xs"><input name="per" type="checkbox" defaultChecked={!!e.per_member} /> Per person</label>
                  <label className="text-xs"><input name="on" type="checkbox" defaultChecked={!!e.enabled} /> Open</label>
                  <button className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10">Save</button>
                  {e.fee === 0 && (
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-200">Free (₹0)</span>
                  )}
                  <span className="ml-auto text-xs text-zinc-400">
                    {evAll.length} registered · {evPaid.length} paid · <b className="text-white">₹{sum(evPaid)}</b>
                  </span>
                </form>
              );
            })}
          </div>
        </section>
      )}

      {tab === "logs" && (
        <section className="space-y-3">
          <input
            placeholder="Filter logs by Reg ID, action, or detail"
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className={`${input} max-w-md`}
          />
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0D13]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="p-3">Time (IST)</th>
                  <th className="p-3">Reg ID</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l, i) => (
                  <tr key={i} className="border-t border-white/10 align-top">
                    <td className="p-3 whitespace-nowrap text-zinc-400">{fmtTime(l.at)}</td>
                    <td className="p-3 whitespace-nowrap font-mono text-white">{l.reg_id || "—"}</td>
                    <td className="p-3 whitespace-nowrap font-medium text-[#C4A3FF]">{l.action}</td>
                    <td className="p-3 break-all text-zinc-300">{l.detail || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <div className={`${box} max-h-[90vh] w-full max-w-2xl overflow-y-auto space-y-4`}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">{detail.name} — {detail.id}</h2>
              <button type="button" onClick={() => setDetail(null)} className="text-zinc-400 hover:text-white">✕</button>
            </div>
            <dl className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#12141C] p-4 text-xs sm:grid-cols-2">
              {[
                ["Event", detail.event],
                ["Status", rowStatus(detail)],
                ["Amount", `₹${detail.amount}`],
                ["Receipt #", receiptCode(detail.receipt)],
                ["Participant", detail.name],
                ["Mobile / Email", `${detail.mobile} · ${detail.email}`],
                ["College / Course", `${detail.college} (${detail.course})`],
                ["Location", `${detail.city}, ${detail.state}`],
                ["Team", detail.team ? `${detail.team} (${detail.size})` : `Individual (${detail.size})`],
                ["Members", detail.members || "—"],
                ["Order ID", detail.order_id || "—"],
                ["Gateway Payment ID", detail.gateway_id || "—"],
                ["Gateway Status", detail.gateway_status || "—"],
                ["UTR / Reference", detail.utr || "—"],
                ["Payment Method", detail.method || "—"],
                ["Verification Source", detail.verification_source || "—"],
                ["Registered At", fmtTime(detail.created)],
                ["Checkout Created", fmtTime(detail.payment_created)],
                ["Paid At", fmtTime(detail.paid_at)],
                ["Verified At", fmtTime(detail.verified_at)],
                ["Receipt Issued", fmtTime(detail.receipt_created)],
                ["Notes / Failure", detail.failure_reason || "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="break-words text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Audit Timeline</h3>
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#12141C] p-3 text-xs">
                {d.logs.filter((l) => l.reg_id === detail.id).map((l, i) => (
                  <div key={i} className="border-b border-white/5 pb-1 last:border-0 last:pb-0">
                    <span className="text-zinc-400">{fmtTime(l.at)}</span> · <b className="text-[#C4A3FF]">{l.action}</b>
                    {l.detail && <div className="break-all text-zinc-300">{l.detail}</div>}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button className={btnGhost} disabled={busy} onClick={() => resendEmail(detail, rowStatus(detail) === "PAID" ? "hall_ticket" : "welcome")}>
                {rowStatus(detail) === "PAID" ? "Send / Resend Hall Ticket Mail" : "Resend Welcome Mail"}
              </button>
              <button className={btnGhost} disabled={busy} onClick={() => previewEmail(detail)}>Preview Email</button>
              {detail.receipt && (
                <>
                  <button className={btn} onClick={() => openReceipt(detail, false)}>Download PDF Hall Ticket</button>
                  <button className={btnGhost} onClick={() => openReceipt(detail, true)}>Print Receipt</button>
                </>
              )}
              <button className="rounded-full border border-rose-400/35 px-4 py-2 text-xs text-rose-300 hover:bg-rose-400/10" disabled={busy} onClick={() => deleteRow(detail)}>
                Delete Registration
              </button>
              <button className={btnGhost} onClick={() => setDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitModal} className={`${box} w-full max-w-md space-y-3`}>
            <h2 className="text-lg font-semibold text-white">
              {modal.type === "verify" ? `Verify Payment — ${modal.row.id}` : modal.type === "reject" ? `Reject Payment — ${modal.row.id}` : `Refund — ${modal.row.id}`}
            </h2>
            <p className="text-xs text-zinc-400">
              {modal.row.name} · {modal.row.event} · ₹{modal.row.amount}
            </p>
            {modal.type === "verify" ? (
              <>
                <label className="block text-xs text-zinc-400">
                  12-digit UTR from bank statement
                  <input name="utr" required pattern="\d{12}" defaultValue={modal.row.utr || ""} placeholder="12-digit UTR" className={`${input} mt-1`} />
                </label>
                <label className="block text-xs text-zinc-400">
                  Exact amount credited (₹)
                  <input name="amount" type="number" required defaultValue={modal.row.amount} className={`${input} mt-1`} />
                </label>
              </>
            ) : (
              <label className="block text-xs text-zinc-400">
                Reason
                <input
                  name="reason"
                  required
                  defaultValue={modal.type === "reject" ? "Bank credit not found" : ""}
                  placeholder="Enter reason"
                  className={`${input} mt-1`}
                />
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={btnGhost} onClick={() => setModal(null)}>Cancel</button>
              <button className={btn} disabled={busy}>
                {modal.type === "verify" ? "Confirm & Issue Receipt" : modal.type === "reject" ? "Reject Payment" : "Mark Refunded"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
