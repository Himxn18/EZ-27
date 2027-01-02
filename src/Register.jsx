import { lazy, Suspense, useEffect, useRef, useState } from "react";
const HallTicket = lazy(() => import("./HallTicket.jsx").then((m) => ({ default: m.HallTicket })));

const API = import.meta.env.VITE_API_URL || "";
export const btn = "ez-btn ez-btn-cta inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm disabled:opacity-50";
export const btnGhost = "ez-btn ez-btn-violet inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium disabled:opacity-50";
export const input = "w-full rounded-xl border border-white/15 bg-[#12141C] px-3 py-2.5 text-sm text-white";
export const box = "ez-glass rounded-2xl p-5";
export const font = { fontFamily: "var(--ez-font-sans)" };
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

export async function api(path, { body, method, token, blob, headers = {}, signal: extSignal } = {}) {
  const signal =
    extSignal ||
    (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined);
  const r = await fetch(`${API}/api/${path}`, {
    method: method || (body !== undefined ? "POST" : "GET"),
    body: body !== undefined ? JSON.stringify(body) : undefined,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}`, ...headers },
    signal,
  }).catch((err) => {
    if (err?.name === "AbortError") throw err;
    if (err?.name === "TimeoutError") {
      throw new Error("Request timed out on a slow connection. Please try again.");
    }
    throw new Error("Can't reach the registration server. Check your connection.");
  });
  if (r.ok && blob) return r.blob();
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(d.error || "The registration server isn't responding.");
    err.status = r.status;
    if (d.details) err.details = d.details;
    throw err;
  }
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

const DUMMY_UTRS = new Set(["123456789012", "012345678901", "987654321098", "123456123456"]);
const isDummyUtr = (utr) => /^(\d)\1{11}$/.test(utr) || DUMMY_UTRS.has(utr);

function CaptchaField({
  challenge,
  answer,
  onAnswerChange,
  onRefresh,
  onChallengeReplace,
  externalMismatch = null,
  onClearExternalMismatch,
  disabled = false,
}) {
  const [status, setStatus] = useState({ id: null, ok: false, checking: false });
  const [localMismatch, setLocalMismatch] = useState(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const isVerified = Boolean(challenge?.captcha_id && status.id === challenge.captcha_id && status.ok);
  const activeMismatch = externalMismatch?.msg ? externalMismatch : localMismatch?.msg ? localMismatch : null;

  const runVerify = async (rawCode, targetId) => {
    const clean = String(rawCode || "").trim();
    if (disabled || !targetId) return;
    if (!clean) {
      setLocalMismatch((prev) => ({ seq: (prev?.seq || 0) + 1, msg: "Enter the 5-character code first." }));
      return;
    }

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    setLocalMismatch(null);
    onClearExternalMismatch?.();
    setStatus({ id: targetId, ok: false, checking: true });

    try {
      await api("captcha/verify", {
        body: { captcha_id: targetId, captcha_answer: clean },
        signal: ac.signal,
      });
      if (ac.signal.aborted) return;
      setStatus({ id: targetId, ok: true, checking: false });
      setLocalMismatch(null);
    } catch (x) {
      if (x?.name === "AbortError" || ac.signal.aborted) return;
      setStatus({ id: null, ok: false, checking: false });
      setLocalMismatch((prev) => ({
        seq: (prev?.seq || 0) + 1,
        msg: x.message || "CAPTCHA didn't match — loaded a new code.",
      }));
      onAnswerChange("");
      if (x.details?.next_challenge && onChallengeReplace) {
        onChallengeReplace(x.details.next_challenge);
      } else {
        onRefresh();
      }
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleChange = (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    setLocalMismatch(null);
    onClearExternalMismatch?.();
    if (status.id || status.ok) {
      setStatus({ id: null, ok: false, checking: false });
    }
    onAnswerChange(clean);
    if (clean.length === 5 && challenge?.captcha_id && !disabled) {
      runVerify(clean, challenge.captcha_id);
    }
  };

  return (
    <div
      className={`rounded-xl border p-3 space-y-2 transition-colors duration-200 ${
        activeMismatch
          ? "border-rose-500/80 bg-rose-500/[0.06] ring-2 ring-rose-500/20"
          : isVerified
          ? "border-emerald-400/50 bg-emerald-400/[0.05]"
          : "border-[#C4A3FF]/20 bg-[#0B1024]/85"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <span>Human Verification (CAPTCHA)</span>
          {activeMismatch && (
            <span
              key={`badge-${activeMismatch.seq}`}
              className="ez-shake inline-flex items-center gap-1 rounded-full border border-rose-400/60 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200"
            >
              ✕ Mismatch
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            abortRef.current?.abort();
            setStatus({ id: null, ok: false, checking: false });
            setLocalMismatch(null);
            onClearExternalMismatch?.();
            onRefresh();
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          disabled={disabled || status.checking}
          className="text-[#C4A3FF] underline hover:text-white disabled:opacity-50"
        >
          ↻ New code
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {challenge?.image_data_url ? (
          <img
            src={challenge.image_data_url}
            alt="Security verification code"
            className={`h-14 w-44 rounded-lg border bg-[#0B1024] object-contain ${
              activeMismatch ? "border-rose-400/70" : "border-white/15"
            }`}
          />
        ) : (
          <div className="ez-skeleton h-14 w-44 rounded-lg" aria-label="Loading security code" />
        )}
        <input
          ref={inputRef}
          type="text"
          maxLength={5}
          autoComplete="off"
          value={answer}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="5-char code"
          aria-label="Enter security verification code"
          aria-invalid={Boolean(activeMismatch)}
          className={`${input} flex-1 min-w-32 font-mono uppercase tracking-widest ${
            activeMismatch ? "border-rose-400/80 ring-1 ring-rose-400/30" : ""
          }`}
        />
        {isVerified ? (
          <span className="ez-btn-success inline-flex shrink-0 items-center rounded-xl border px-3 py-2 text-xs font-semibold">
            ✓ Verified
          </span>
        ) : (
          <button
            type="button"
            onClick={() => runVerify(answer, challenge?.captcha_id)}
            disabled={disabled || status.checking || !challenge?.captcha_id}
            className={`${btnGhost} shrink-0 px-4 py-2.5 text-xs`}
          >
            {status.checking ? "Checking…" : "Verify"}
          </button>
        )}
      </div>
      {activeMismatch ? (
        <p key={`err-${activeMismatch.seq}`} role="status" className="ez-shake text-[11px] font-medium text-rose-300">
          ✗ {activeMismatch.msg}
        </p>
      ) : (
        <p className="text-[11px] text-zinc-400">
          {isVerified
            ? "✓ Security code verified — ready to submit."
            : status.checking
            ? "Verifying security code…"
            : "Type all 5 characters to auto-verify instantly."}
        </p>
      )}
    </div>
  );
}

export function RegisterHost() {
  const [id, setId] = useState(null);
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [draft, setDraft] = useState(null);
  const [regCaptcha, setRegCaptcha] = useState(null);
  const [regCaptchaAns, setRegCaptchaAns] = useState("");
  const [regCapMismatch, setRegCapMismatch] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadRegCaptcha = () =>
    api("captcha/challenge")
      .then((c) => {
        setRegCaptcha(c);
        setRegCaptchaAns("");
      })
      .catch(() => {});

  useEffect(() => {
    window.__ezRegReady = true;
    const open = (e) => {
      setId(e.detail);
      setMembers([]);
      setDraft(null);
      setRegCaptcha(null);
      setRegCaptchaAns("");
      setRegCapMismatch(null);
      setErr("");
      setBusy(false);
      api("events").then(setEvents).catch((x) => setErr(x.message));
    };
    window.addEventListener("ez-register", open);
    if (window.__ezPendingReg) {
      open({ detail: window.__ezPendingReg });
      window.__ezPendingReg = null;
    } else if (new URLSearchParams(location.search).has("test")) {
      open({ detail: 29 });
    }
    return () => {
      window.__ezRegReady = false;
      window.removeEventListener("ez-register", open);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("ez-modal-open", { detail: Boolean(id) }));
    return () => {
      if (id) window.dispatchEvent(new CustomEvent("ez-modal-open", { detail: false }));
    };
  }, [id]);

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
    setRegCapMismatch(null);
    loadRegCaptcha();
  };

  const confirmAndPay = async () => {
    if (busy || !draft) return;
    if (!regCaptcha?.captcha_id || !regCaptchaAns.trim()) {
      setRegCapMismatch((p) => ({ seq: (p?.seq || 0) + 1, msg: "Enter the 5-character code shown above." }));
      return setErr("Please enter the security verification code before continuing.");
    }
    setBusy(true);
    setErr("");
    setRegCapMismatch(null);
    try {
      const r = await api("registrations", {
        body: {
          ...draft,
          event_id: id,
          captcha_id: regCaptcha.captcha_id,
          captcha_answer: regCaptchaAns.trim(),
        },
      });
      const regNumber = r.registration_number || r.id;
      const accessToken = r.access_token || r.token;
      store.set(regNumber, accessToken);
      location.href = `/?reg=${encodeURIComponent(regNumber)}#${encodeURIComponent(accessToken)}`;
    } catch (x) {
      setErr(x.message);
      setBusy(false);
      const isCapErr = x.details?.captcha_mismatch || /verification code|security code/i.test(x.message || "");
      if (isCapErr) {
        setRegCapMismatch((p) => ({ seq: (p?.seq || 0) + 1, msg: x.message || "CAPTCHA didn't match — loaded a new code." }));
      }
      if (x.details?.next_challenge) {
        setRegCaptcha(x.details.next_challenge);
        setRegCaptchaAns("");
      } else {
        loadRegCaptcha();
      }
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
          <CaptchaField
            challenge={regCaptcha}
            answer={regCaptchaAns}
            onAnswerChange={setRegCaptchaAns}
            onRefresh={loadRegCaptcha}
            onChallengeReplace={(next) => { setRegCaptcha(next); setRegCaptchaAns(""); }}
            externalMismatch={regCapMismatch}
            onClearExternalMismatch={() => setRegCapMismatch(null)}
            disabled={busy}
          />
          {err && (
            <p role="alert" className="text-sm text-rose-300">{err}</p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className={btnGhost} disabled={busy} onClick={() => setDraft(null)}>Back to edit</button>
            <button
              type="button"
              className={`${btn} flex-1`}
              disabled={busy}
              onClick={confirmAndPay}
            >
              {busy
                ? "Creating registration…"
                : total > 0
                ? `Verify & Proceed to Pay ₹${total}`
                : "Verify & Complete Free Registration"}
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
          {!ev && !err && (
            <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2" aria-label="Loading event details">
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton h-12 rounded-xl" />
              <div className="ez-skeleton sm:col-span-2 h-11 rounded-full" />
            </div>
          )}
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
            <p className="text-center text-[11px] text-zinc-500 sm:col-span-2">
              By continuing, you agree to our{" "}
              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-legal", { detail: "terms" }))} className="underline hover:text-zinc-300">Terms</button>,{" "}
              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-legal", { detail: "privacy" }))} className="underline hover:text-zinc-300">Privacy</button> &amp;{" "}
              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ez-legal", { detail: "refund" }))} className="underline hover:text-zinc-300">Refund Policy</button>.
            </p>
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

const todayIsoIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const getRemainingSeconds = (expiresAt) =>
  expiresAt ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)) : 0;
const getUnlockWaitSeconds = (qrGeneratedAt) => {
  if (!qrGeneratedAt) return 0;
  const elapsed = Math.floor((Date.now() - new Date(qrGeneratedAt).getTime()) / 1000);
  return Math.max(0, 10 - elapsed);
};
const formatCountdown = (secs) =>
  `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

export function Status() {
  const q = new URLSearchParams(location.search);
  const id = q.get("reg");
  const token = location.hash.slice(1) || store.get(id);
  const [r, setR] = useState(null);
  const [qrSession, setQrSession] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [unlockWaitSecs, setUnlockWaitSecs] = useState(10);
  const [paymentStepUnlocked, setPaymentStepUnlocked] = useState(false);
  const [utrInput, setUtrInput] = useState("");
  const [confirmAmount, setConfirmAmount] = useState("");
  const [paymentApp, setPaymentApp] = useState("Google Pay");
  const [declarationChecked, setDeclarationChecked] = useState(false);
  const [utrCaptcha, setUtrCaptcha] = useState(null);
  const [utrCaptchaAns, setUtrCaptchaAns] = useState("");
  const [utrCapMismatch, setUtrCapMismatch] = useState(null);
  const [txDate, setTxDate] = useState(todayIsoIst);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);

  const loadUtrCaptcha = () =>
    api("captcha/challenge")
      .then((c) => {
        setUtrCaptcha(c);
        setUtrCaptchaAns("");
      })
      .catch(() => {});

  const load = () => {
    if (!id || !token) {
      return Promise.resolve().then(() =>
        setErr("Missing registration access token. Please use your registration confirmation link."),
      );
    }
    return api(`registrations/${encodeURIComponent(id)}`, { token })
      .then((data) => {
        setErr("");
        setR(data);
      })
      .catch((x) => setErr(x.message));
  };

  const generateQr = async () => {
    if (!id || !token || qrBusy) return;
    setQrBusy(true);
    setErr("");
    try {
      const session = await api("payments/generate-qr", {
        token,
        body: { registration_id: id },
      });
      setQrSession(session);
      setSecondsLeft(getRemainingSeconds(session.expires_at));
      setUnlockWaitSecs(getUnlockWaitSeconds(session.qr_generated_at));
      setPaymentStepUnlocked(false);
      setDeclarationChecked(false);
      setConfirmAmount("");
      setUtrInput("");
      await load();
    } catch (x) {
      setErr(x.message);
    } finally {
      setQrBusy(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line

  const stateKey =
    r?.registration_status === "CONFIRMED" || r?.status === "PAID"
      ? "PAID"
      : r?.raw_payment_status === "REFUNDED" || r?.status === "REFUNDED"
      ? "REFUNDED"
      : r?.payment_status || "PENDING";
  const meta = STATUS_META[stateKey] || STATUS_META.PENDING;
  const paid = stateKey === "PAID";

  useEffect(() => {
    if (!r || r.registration_status !== "PENDING_PAYMENT" || Number(r.amount) <= 0) return;
    if (stateKey !== "PENDING" || qrSession || qrBusy) return;
    const timer = setTimeout(() => {
      generateQr();
    }, 0);
    return () => clearTimeout(timer);
  }, [r?.registration_number, r?.registration_status, r?.amount, stateKey]); // eslint-disable-line

  useEffect(() => {
    if (!qrSession?.expires_at || stateKey === "PAID" || stateKey === "REVIEW") return;
    const tick = () => {
      setSecondsLeft(getRemainingSeconds(qrSession.expires_at));
      setUnlockWaitSecs(getUnlockWaitSeconds(qrSession.qr_generated_at));
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qrSession?.expires_at, qrSession?.qr_generated_at, stateKey]);

  const unlockPaymentForm = () => {
    if (unlockWaitSecs > 0 || secondsLeft === 0) return;
    setErr("");
    setUtrCapMismatch(null);
    setPaymentStepUnlocked(true);
    loadUtrCaptcha();
  };

  const submitUtr = async (e) => {
    e.preventDefault();
    if (busy || !qrSession || !paymentStepUnlocked) return;
    const cleanUtr = utrInput.replace(/\D/g, "");
    if (!/^\d{12}$/.test(cleanUtr)) {
      return setErr("Enter the exact 12-digit UPI UTR / Reference number from your payment app.");
    }
    if (isDummyUtr(cleanUtr)) {
      return setErr("Enter your genuine 12-digit bank UPI UTR number (dummy patterns are blocked).");
    }
    if (Number(confirmAmount) !== Number(qrSession.expected_amount)) {
      return setErr(`Confirm Paid Amount must match exact fee ₹${qrSession.expected_amount}.`);
    }
    if (!declarationChecked) {
      return setErr("Confirm the payment declaration checkbox before submitting your UTR.");
    }
    if (!utrCaptcha?.captcha_id || !utrCaptchaAns.trim()) {
      setUtrCapMismatch((p) => ({ seq: (p?.seq || 0) + 1, msg: "Enter the 5-character security code above." }));
      return setErr("Enter the security verification code.");
    }
    setBusy(true);
    setErr("");
    setUtrCapMismatch(null);
    try {
      const updated = await api(`registrations/${encodeURIComponent(id)}/submit-payment`, {
        token,
        body: {
          payment_reference: qrSession.payment_reference,
          upi_transaction_id: cleanUtr,
          submitted_amount: Number(confirmAmount),
          payment_app: paymentApp,
          transaction_date: txDate,
          confirmed_payment: true,
          captcha_id: utrCaptcha.captcha_id,
          captcha_answer: utrCaptchaAns.trim(),
        },
      });
      setR(updated);
      setQrSession(null);
      setPaymentStepUnlocked(false);
      setUtrInput("");
      setConfirmAmount("");
      setDeclarationChecked(false);
    } catch (x) {
      setErr(x.message);
      const isCapErr = x.details?.captcha_mismatch || /verification code|security code/i.test(x.message || "");
      if (isCapErr) {
        setUtrCapMismatch((p) => ({ seq: (p?.seq || 0) + 1, msg: x.message || "CAPTCHA didn't match — loaded a new code." }));
      }
      if (x.details?.next_challenge) {
        setUtrCaptcha(x.details.next_challenge);
        setUtrCaptchaAns("");
      } else {
        loadUtrCaptcha();
      }
    } finally {
      setBusy(false);
    }
  };

  const copyUpi = () => {
    if (!qrSession?.payee_upi_id) return;
    navigator.clipboard?.writeText(qrSession.payee_upi_id).then(() => {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    }).catch(() => {});
  };

  const receipt = async (print) => {
    const w = print && window.open();
    try {
      const b = await api(`reg/${encodeURIComponent(id)}/receipt`, { token, blob: true });
      if (w) w.location = URL.createObjectURL(b);
      else save(b, `${id}-receipt.pdf`);
    } catch (x) {
      w?.close();
      setErr(x.message);
    }
  };

  const showPaymentPanel =
    r &&
    r.registration_status === "PENDING_PAYMENT" &&
    Number(r.amount) > 0 &&
    stateKey !== "REVIEW" &&
    stateKey !== "PAID";

  return (
    <main className="min-h-screen bg-[#0B1024] p-4 text-zinc-300" style={font}>
      <div className={`${box} mx-auto ${paid ? "max-w-3xl" : "max-w-xl"} space-y-4`}>
        {!r && !err ? (
          <div className="space-y-4" aria-label="Loading registration">
            <div className="ez-skeleton h-7 w-3/4 rounded-xl" />
            <div className="ez-skeleton h-52 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-3">
              <div className="ez-skeleton h-10 rounded-xl" />
              <div className="ez-skeleton h-10 rounded-xl" />
              <div className="ez-skeleton h-10 rounded-xl" />
              <div className="ez-skeleton h-10 rounded-xl" />
            </div>
            <div className="ez-skeleton h-11 w-40 rounded-full" />
          </div>
        ) : (
          <>
            <h1 className={`text-xl font-semibold ${r ? meta.tone : "text-white"}`}>
              {r ? meta.title : "Registration Unavailable"}
            </h1>

            {paid && r ? (
              <Suspense
                fallback={
                  <div className="space-y-3" aria-label="Loading Interactive Hall Ticket">
                    <div className="ez-skeleton h-56 w-full rounded-2xl" />
                    <div className="ez-skeleton h-11 w-44 rounded-full" />
                  </div>
                }
              >
                <HallTicket r={r} token={token} onReceipt={receipt} onError={setErr} />
              </Suspense>
            ) : (
              <>
                {showPaymentPanel && qrBusy && !qrSession && (
                  <section className="rounded-2xl border border-[#C4A3FF]/25 bg-[#121A36]/75 p-4 space-y-4" aria-label="Generating dynamic UPI QR">
                    <div className="flex items-center justify-between gap-2">
                      <div className="ez-skeleton h-5 w-48 rounded-lg" />
                      <div className="ez-skeleton h-6 w-28 rounded-full" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-[12.5rem_1fr] items-center">
                      <div className="ez-skeleton mx-auto h-48 w-48 rounded-2xl" />
                      <div className="space-y-2.5">
                        <div className="ez-skeleton h-4 w-44 rounded" />
                        <div className="ez-skeleton h-4 w-56 rounded" />
                        <div className="ez-skeleton h-4 w-40 rounded" />
                        <div className="ez-skeleton h-14 w-full rounded-xl" />
                      </div>
                    </div>
                  </section>
                )}
            {stateKey === "REVIEW" && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-100 space-y-1">
                <div className="font-semibold text-amber-300">
                  ✓ Checkout Submitted &amp; QR Invalidated{r?.utr ? ` (UTR ${r.utr})` : ""} — Awaiting Verification
                </div>
                <p>
                  This registration&apos;s payment QR has been <strong>permanently invalidated &amp; locked</strong> to prevent duplicate or double payments. Do not pay again. This page refreshes automatically every 5 seconds — once verified, your <strong>Interactive QR Hall Ticket</strong> will unlock here and arrive by email.
                </p>
              </div>
            )}
            {(stateKey === "FAILED" || stateKey === "CANCELLED" || stateKey === "EXPIRED") && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-400/10 p-3.5 text-xs text-rose-200 space-y-2">
                <p>{r?.failure_reason || "Previous payment attempt was rejected or expired."}</p>
                {showPaymentPanel && !qrSession && (
                  <button type="button" className={btn} disabled={qrBusy} onClick={generateQr}>
                    {qrBusy ? "Generating fresh QR…" : "Generate Fresh 5-Minute UPI QR"}
                  </button>
                )}
              </div>
            )}

            {showPaymentPanel && qrSession && (
              <section className="rounded-2xl border border-[#C4A3FF]/30 bg-[#12141C] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-[#C4A3FF]">Single-Use Dynamic UPI QR Checkout</div>
                    <div className="text-base font-semibold text-white">
                      Pay Exact Fee: <span className="text-emerald-300">₹{qrSession.expected_amount}</span>
                    </div>
                  </div>
                  <div
                    className={`rounded-full border px-3 py-1 text-xs font-mono font-semibold ${
                      secondsLeft > 0
                        ? secondsLeft <= 60
                          ? "border-rose-400/40 bg-rose-400/10 text-rose-300"
                          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                        : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                    }`}
                  >
                    {secondsLeft > 0 ? `Expires in ${formatCountdown(secondsLeft)}` : "QR Invalidated (Expired)"}
                  </div>
                </div>

                {!paymentStepUnlocked ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-[12.5rem_1fr] items-center">
                      <div className="relative mx-auto w-48 rounded-2xl bg-white p-2.5 shadow-lg">
                        <img
                          src={qrSession.qr_data_url}
                          alt={`UPI QR code for ${qrSession.payment_reference}`}
                          className={`h-full w-full rounded-lg transition ${secondsLeft === 0 ? "opacity-25 blur-[1px]" : ""}`}
                        />
                        {secondsLeft === 0 && (
                          <div className="absolute inset-0 grid place-items-center p-3 text-center">
                            <button type="button" className={`${btn} text-xs px-3 py-2`} disabled={qrBusy} onClick={generateQr}>
                              {qrBusy ? "Refreshing…" : "Refresh 5m QR"}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 text-xs text-zinc-300">
                        <div>
                          <span className="text-zinc-500">Payee Display Name:</span>{" "}
                          <b className="text-white">{qrSession.payee_name}</b>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span>
                            <span className="text-zinc-500">UPI ID:</span>{" "}
                            <b className="font-mono text-white">{qrSession.payee_upi_id}</b>
                          </span>
                          <button type="button" onClick={copyUpi} className={`ez-btn rounded-md border px-2.5 py-1 text-[11px] font-medium ${copiedUpi ? "ez-btn-success" : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"}`}>
                            {copiedUpi ? "✓ Copied" : "Copy"}
                          </button>
                        </div>
                        <div>
                          <span className="text-zinc-500">Payment Ref:</span>{" "}
                          <span className="font-mono text-white">{qrSession.payment_reference}</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1 pt-1 text-zinc-400">
                          <li>Scan this single-use QR with GPay, PhonePe, Paytm, or BHIM.</li>
                          <li>Pay exact amount <b className="text-zinc-200">₹{qrSession.expected_amount}</b> (banking app may also show the verified account name).</li>
                          <li>Click the button below only <b>after</b> completing UPI transfer.</li>
                        </ol>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-3.5 space-y-2.5 text-xs">
                      <div className="font-semibold text-amber-200">
                        Step 2: UTR Entry Locked Until Payment Is Complete
                      </div>
                      <p className="text-zinc-400">
                        Do not pay twice or reuse a UTR across events — each UTR can only verify one registration and becomes locked immediately on submit.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={unlockPaymentForm}
                          disabled={unlockWaitSecs > 0 || secondsLeft === 0}
                          className={btn}
                        >
                          {secondsLeft === 0
                            ? "QR Expired — Refresh Above First"
                            : unlockWaitSecs > 0
                            ? `Scan & Pay First (Unlocks in ${unlockWaitSecs}s)`
                            : `I Have Completed ₹${qrSession.expected_amount} Payment → Enter UTR`}
                        </button>
                        {secondsLeft === 0 && (
                          <button type="button" className={btnGhost} disabled={qrBusy} onClick={generateQr}>
                            {qrBusy ? "Refreshing…" : "Generate Fresh QR"}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <form onSubmit={submitUtr} noValidate className="grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-300">
                        Step 2: Submit Verified Transfer Proof (Ref {qrSession.payment_reference})
                      </span>
                      <button
                        type="button"
                        onClick={() => setPaymentStepUnlocked(false)}
                        className="text-zinc-400 underline hover:text-white"
                      >
                        ← Back to QR
                      </button>
                    </div>
                    <label className="block text-xs text-zinc-400">
                      12-Digit UPI UTR / Reference No.
                      <input
                        name="utr"
                        inputMode="numeric"
                        maxLength={12}
                        value={utrInput}
                        onChange={(e) => { setErr(""); setUtrInput(e.target.value.replace(/\D/g, "").slice(0, 12)); }}
                        placeholder="Enter 12-digit UTR number"
                        className={`${input} mt-1 font-mono`}
                      />
                      {utrInput && utrInput.length !== 12 && (
                        <span className="mt-1 block text-[11px] text-amber-300">
                          Enter all 12 digits ({utrInput.length}/12)
                        </span>
                      )}
                      {utrInput.length === 12 && isDummyUtr(utrInput) && (
                        <span className="mt-1 block text-[11px] text-rose-300">
                          Dummy UTR patterns are blocked.
                        </span>
                      )}
                      {utrInput.length === 12 && !isDummyUtr(utrInput) && (
                        <span className="mt-1 block text-[11px] text-emerald-300">
                          ✓ 12-digit UTR format valid
                        </span>
                      )}
                    </label>
                    <label className="block text-xs text-zinc-400">
                      Confirm Paid Amount (₹)
                      <input
                        name="submitted_amount"
                        type="number"
                        min={1}
                        step="1"
                        value={confirmAmount}
                        onChange={(e) => { setErr(""); setConfirmAmount(e.target.value); }}
                        placeholder={`Type ${qrSession.expected_amount}`}
                        className={`${input} mt-1 font-mono ${
                          confirmAmount !== "" && Number(confirmAmount) !== Number(qrSession.expected_amount)
                            ? "border-rose-400/70"
                            : ""
                        }`}
                      />
                      {confirmAmount !== "" && Number(confirmAmount) !== Number(qrSession.expected_amount) ? (
                        <span className="mt-1 block text-[11px] text-rose-300">
                          Must match exact fee ₹{qrSession.expected_amount} (entered ₹{confirmAmount})
                        </span>
                      ) : Number(confirmAmount) === Number(qrSession.expected_amount) ? (
                        <span className="mt-1 block text-[11px] text-emerald-300">
                          ✓ Matches exact fee ₹{qrSession.expected_amount}
                        </span>
                      ) : (
                        <span className="mt-1 block text-[11px] text-zinc-500">
                          Enter exact fee: ₹{qrSession.expected_amount}
                        </span>
                      )}
                    </label>
                    <label className="block text-xs text-zinc-400">
                      UPI App Used
                      <select
                        name="payment_app"
                        value={paymentApp}
                        onChange={(e) => setPaymentApp(e.target.value)}
                        className={`${input} mt-1`}
                      >
                        {["Google Pay", "PhonePe", "Paytm", "BHIM", "Amazon Pay", "Other UPI App"].map((app) => (
                          <option key={app} value={app}>{app}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs text-zinc-400">
                      Payment Date
                      <input
                        name="transaction_date"
                        type="date"
                        max={todayIsoIst()}
                        value={txDate}
                        onChange={(e) => setTxDate(e.target.value)}
                        className={`${input} mt-1`}
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <CaptchaField
                        challenge={utrCaptcha}
                        answer={utrCaptchaAns}
                        onAnswerChange={(v) => { setErr(""); setUtrCaptchaAns(v); }}
                        onRefresh={loadUtrCaptcha}
                        onChallengeReplace={(next) => { setUtrCaptcha(next); setUtrCaptchaAns(""); }}
                        externalMismatch={utrCapMismatch}
                        onClearExternalMismatch={() => setUtrCapMismatch(null)}
                        disabled={busy}
                      />
                    </div>
                    <label className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={declarationChecked}
                        onChange={(e) => { setErr(""); setDeclarationChecked(e.target.checked); }}
                        className="mt-0.5 h-4 w-4 accent-[#C4A3FF]"
                      />
                      <span>
                        I confirm that I have actually transferred <b>₹{qrSession.expected_amount}</b> via UPI for{" "}
                        <b className="font-mono">{id}</b>. Submitting a fake UTR or pasting one UTR across two events will invalidate checkout and trigger rejection.
                      </span>
                    </label>
                    {err && (
                      <p role="alert" className="sm:col-span-2 rounded-xl border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
                        {err}
                      </p>
                    )}
                    <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className={btn}
                        disabled={busy}
                      >
                        {busy ? "Verifying & Locking Checkout…" : "Verify & Complete Checkout"}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {r && (
              <dl className="grid grid-cols-[8.5rem_1fr] gap-y-1.5 break-all text-sm">
                {[
                  ["Name", r.name],
                  ["Event", r.event],
                  ["Registration ID", r.registration_number || r.id],
                  ["Payment Ref", r.order_id],
                  ["Team", r.team],
                  ["Members", r.members],
                  ["College", r.college],
                  ["Transaction (UTR)", r.utr],
                  ["Amount due", `₹${r.amount}`],
                  ["Registration", r.registration_status || (stateKey === "REFUNDED" ? "REFUNDED" : "PENDING")],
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
              {r && (
                <button className={btnGhost} disabled={busy} onClick={() => { setBusy(true); load().finally(() => setBusy(false)); }}>
                  Refresh status
                </button>
              )}
            </div>
          </>
        )}

        {r && err && !(showPaymentPanel && qrSession && paymentStepUnlocked) && (
          <p role="alert" className="text-sm text-rose-300">{err}</p>
        )}
        {!r && err && (
          <p role="alert" className="text-sm text-rose-300">{err}</p>
        )}
        <p className="text-xs text-zinc-500 print:hidden">Bookmark this page to view your Hall Ticket anytime. Help: esplendidez27@gmail.com</p>
        <a href="/" className="inline-block text-sm underline print:hidden">Back to the festival site</a>
          </>
        )}
      </div>
    </main>
  );
}
