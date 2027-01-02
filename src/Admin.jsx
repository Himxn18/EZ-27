import { useEffect, useRef, useState } from "react";
import { api, save, btn, btnGhost, input, box, font } from "./Register.jsx";

const ADMIN_KEY = "ez_admin_token";

const BADGE = {
  CONFIRMED: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  PAID: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  VERIFIED: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  PENDING_VERIFICATION: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  SUBMITTED: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  REVIEW: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  PENDING_PAYMENT: "border-zinc-400/30 bg-white/5 text-zinc-200",
  PENDING: "border-zinc-400/30 bg-white/5 text-zinc-200",
  REJECTED: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  FAILED: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-zinc-300",
  REFUNDED: "border-sky-400/30 bg-sky-400/10 text-sky-300",
};

const ROLE_LABEL = {
  SUPER_ADMIN: "Super Admin",
  PAYMENT_VERIFIER: "Payment Verifier",
  REGISTRATION_MANAGER: "Reg Manager",
};

const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "—";

const receiptCode = (no) =>
  !no ? "—" : String(no).startsWith("EZ27-") ? String(no) : `EZ27-R${String(no).padStart(5, "0")}`;

const rowPayStatus = (r) =>
  r.raw_payment_status ||
  (r.payment_status === "REVIEW" ? "SUBMITTED" : r.payment_status === "PAID" ? "VERIFIED" : r.payment_status || "PENDING");

function buildQuery(obj) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") qs.set(k, String(v).trim());
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export function Admin() {
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(ADMIN_KEY) || ""; } catch { return ""; }
  });
  const [admin, setAdmin] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [regPage, setRegPage] = useState({ items: [], total: 0, page: 1, limit: 25, total_pages: 1 });
  const [events, setEvents] = useState([]);
  const [adminsList, setAdminsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("registrations");
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [filters, setFilters] = useState({
    search: "",
    event_id: "",
    payment_status: "",
    scope: "all",
    date_from: "",
    date_to: "",
    page: 1,
    limit: 25,
  });
  const [logFilter, setLogFilter] = useState("");
  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(null); // { type: 'verify'|'reject'|'refund', row }
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [showNewAdmin, setShowNewAdmin] = useState(false);

  const seenReviewIdsRef = useRef(null);
  const totalRegsRef = useRef(null);
  const pendingDeletesRef = useRef(new Set());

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

  const clearSessionState = () => {
    persistToken("");
    setAdmin(null);
    setDashboard(null);
    setDetail(null);
    setModal(null);
  };

  const hasPerm = (perm) => Boolean(admin?.permissions?.includes(perm));

  const loadAll = async (t = token, activeFilters = filters) => {
    if (!t) return;
    try {
      const [meData, dashData, regsData, eventsData, logsData] = await Promise.all([
        api("admin/me", { token: t }),
        api("admin/dashboard", { token: t }),
        api(`admin/registrations${buildQuery(activeFilters)}`, { token: t }),
        api("admin/events", { token: t }),
        api("admin/audit-logs?limit=250", { token: t }),
      ]);

      const reviews = dashData.pending_verifications || [];
      const curReviewSet = new Set(reviews.map((x) => `${x.id}:${x.utr || ""}`));
      const curTotalRegs = dashData.stats?.total_registrations ?? 0;

      if (seenReviewIdsRef.current) {
        const freshReviews = reviews.filter((x) => !seenReviewIdsRef.current.has(`${x.id}:${x.utr || ""}`));
        if (freshReviews.length > 0) {
          const item = freshReviews[0];
          beepAlert();
          notifyDesktop("Payment UTR Ready to Verify", `${item.name} · ${item.event} · ₹${item.amount} (UTR: ${item.utr || "—"})`);
          setNotice(`New UTR submitted by ${item.name} (${item.event}, ₹${item.amount}) — ready to verify.`);
        } else if (totalRegsRef.current !== null && curTotalRegs > totalRegsRef.current) {
          beepAlert();
          notifyDesktop("New Registration Received", `${curTotalRegs - totalRegsRef.current} new registration(s) recorded.`);
        }
      }
      seenReviewIdsRef.current = curReviewSet;
      totalRegsRef.current = curTotalRegs;

      setAdmin(meData);
      setDashboard(dashData);
      setRegPage(
        pendingDeletesRef.current.size > 0
          ? {
              ...regsData,
              items: regsData.items.filter(
                (x) => !pendingDeletesRef.current.has(x.registration_number || x.id),
              ),
            }
          : regsData,
      );
      setEvents(eventsData);
      setAuditLogs(logsData);

      if (meData.permissions?.includes("manage_admins")) {
        const adms = await api("admin/admins", { token: t });
        setAdminsList(adms);
      }

      const reviewParam = new URLSearchParams(location.search).get("review");
      if (reviewParam) {
        history.replaceState(null, "", "/admin");
        const target =
          reviews.find((x) => x.registration_number === reviewParam || x.id === reviewParam) ||
          regsData.items.find((x) => x.registration_number === reviewParam || x.id === reviewParam);
        if (target && target.registration_status !== "CONFIRMED" && rowPayStatus(target) !== "REFUNDED") {
          setModal({ type: "verify", row: target });
        }
      }
    } catch (x) {
      if (/sign in|expired|inactive/i.test(x.message)) {
        clearSessionState();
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
    if (token && !admin) {
      const timer = setTimeout(() => {
        loadAll(token, filters).catch((x) => setErr(x.message));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []); // eslint-disable-line

  useEffect(() => {
    if (!admin || !autoRefresh || !token) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadAll(token, filters).catch(() => {});
      }
    }, 5000);
    return () => clearInterval(t);
  }, [admin, autoRefresh, token, filters]); // eslint-disable-line

  const updateFilter = (patch) => {
    const next = { ...filters, ...patch, page: patch.page ?? 1 };
    setFilters(next);
    if (token && admin) {
      api(`admin/registrations${buildQuery(next)}`, { token })
        .then(setRegPage)
        .catch((x) => setErr(x.message));
    }
  };

  const resetFilters = () => {
    const cleanFilters = {
      search: "",
      event_id: "",
      payment_status: "",
      scope: "all",
      date_from: "",
      date_to: "",
      page: 1,
      limit: filters.limit,
    };
    setFilters(cleanFilters);
    if (token && admin) {
      api(`admin/registrations${buildQuery(cleanFilters)}`, { token })
        .then(setRegPage)
        .catch((x) => setErr(x.message));
    }
  };

  const login = (e) => {
    e.preventDefault();
    const formData = Object.fromEntries(new FormData(e.target));
    act(async () => {
      const r = await api("admin/login", { body: formData });
      persistToken(r.token);
      await loadAll(r.token, filters);
    });
  };

  const logout = () => {
    act(async () => {
      try {
        await api("admin/logout", { token, body: {} });
      } catch {
        // Clear local token even if server session already expired
      }
      clearSessionState();
    });
  };

  const openDetail = (row) =>
    act(async () => {
      const full = await api(`admin/registrations/${encodeURIComponent(row.registration_number || row.id)}`, { token });
      setDetail(full);
    });

  const openTicket = (r, print = false) =>
    act(async () => {
      const w = print ? window.open() : null;
      try {
        const b = await api(`admin/registrations/${encodeURIComponent(r.registration_number || r.id)}/ticket`, {
          token,
          blob: true,
        });
        if (w) w.location = URL.createObjectURL(b);
        else save(b, `${receiptCode(r.hall_ticket_number || r.receipt)}-${r.id}.pdf`);
      } catch (x) {
        w?.close();
        throw x;
      }
    });

  const exportCsv = () =>
    act(async () => {
      const exportQs = buildQuery({
        search: filters.search,
        event_id: filters.event_id,
        payment_status: filters.payment_status,
        scope: filters.scope,
        date_from: filters.date_from,
        date_to: filters.date_to,
      });
      const blob = await api(`admin/registrations/export${exportQs}`, { token, blob: true });
      save(blob, "esplendidez27-registrations.csv");
    });

  if (token && (!admin || !dashboard) && !err) {
    return (
      <main className="min-h-screen bg-[#0B1024] p-4 sm:p-6 text-white" style={font}>
        <div className="mx-auto max-w-6xl space-y-6" aria-label="Loading Organiser Panel">
          <div className="ez-skeleton h-16 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="ez-skeleton h-28 rounded-2xl" />
            <div className="ez-skeleton h-28 rounded-2xl" />
            <div className="ez-skeleton h-28 rounded-2xl" />
            <div className="ez-skeleton h-28 rounded-2xl" />
          </div>
          <div className="ez-glass space-y-3 rounded-2xl p-6">
            <div className="ez-skeleton h-10 w-full rounded-xl" />
            <div className="ez-skeleton h-14 w-full rounded-xl" />
            <div className="ez-skeleton h-14 w-full rounded-xl" />
            <div className="ez-skeleton h-14 w-full rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  if (!admin || !dashboard) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0B1024] p-4 text-white" style={font}>
        <form onSubmit={login} className={`${box} grid w-full max-w-sm gap-3`}>
          <h1 className="text-lg font-semibold">ESPLENDIDEZ &apos;27 — Organiser Panel</h1>
          <p className="text-xs text-zinc-400">
            Sign in with your organiser email or username to manage registrations, verify UPI UTRs, and issue Hall Tickets.
          </p>
          <input name="user" required placeholder="Email or Username" className={input} />
          <input name="password" type="password" required placeholder="Password" className={input} />
          <button className={btn} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          {err && <p role="alert" className="text-sm text-rose-300">{err}</p>}
          <a href="/" className="text-center text-xs text-zinc-400 underline">Back to festival site</a>
        </form>
      </main>
    );
  }

  const stats = dashboard.stats;
  const pendingReviews = dashboard.pending_verifications || [];
  const cleanupCount =
    (stats.test_registrations || 0) + (stats.rejected_payments || 0);

  const eventStatsMap = new Map((dashboard.event_stats || []).map((es) => [es.event_id, es]));

  const filteredLogs = auditLogs.filter((l) => {
    const q = logFilter.trim().toLowerCase();
    return (
      !q ||
      `${l.reg_id || ""} ${l.admin_email || ""} ${l.action} ${JSON.stringify(l.new_value || {})}`
        .toLowerCase()
        .includes(q)
    );
  });

  const submitModal = (e) => {
    e.preventDefault();
    if (!modal) return;
    const f = Object.fromEntries(new FormData(e.target));
    act(async () => {
      const { type, row } = modal;
      const targetRef = row.order_id || row.payment?.payment_reference || row.registration_number;
      if (type === "verify") {
        await api(`admin/payments/${encodeURIComponent(targetRef)}/approve`, {
          token,
          body: { utr: f.utr, amount: Number(f.amount) },
          headers: { "Idempotency-Key": `ui-approve-${targetRef}-${Date.now()}` },
        });
        setNotice(`Payment verified and Hall Ticket queued for ${row.registration_number || row.id}.`);
      } else if (type === "reject") {
        await api(`admin/payments/${encodeURIComponent(targetRef)}/reject`, {
          token,
          body: { reason: f.reason },
        });
        setNotice(`Payment rejected for ${row.registration_number || row.id}. Participant can resubmit UTR.`);
      } else if (type === "refund") {
        await api(`admin/payments/${encodeURIComponent(targetRef)}/refund`, {
          token,
          body: { reason: f.reason },
        });
        setNotice(`Marked ${row.registration_number || row.id} as refunded.`);
      }
      setModal(null);
      await loadAll();
    });
  };

  const previewEmail = (r) =>
    act(async () => {
      const w = window.open();
      try {
        const b = await api(`admin/email-preview/${encodeURIComponent(r.registration_number || r.id)}`, {
          token,
          blob: true,
        });
        if (w) w.location = URL.createObjectURL(b);
      } catch (x) {
        w?.close();
        throw x;
      }
    });

  const resendEmail = (r, kind) =>
    act(async () => {
      const res = await api(
        `admin/registrations/${encodeURIComponent(r.registration_number || r.id)}/resend-ticket`,
        { token, body: { kind } },
      );
      await loadAll();
      if (res.mode === "preview") {
        setNotice(`Saved local ${kind} email preview for ${r.email} (set SMTP/Resend credentials for live dispatch).`);
      } else {
        setNotice(`Email (${kind}) sent to ${r.email} via ${res.mode}.`);
      }
    });

  const refreshLight = async (t = token, activeFilters = filters) => {
    if (!t) return;
    const [dashData, regsData] = await Promise.all([
      api("admin/dashboard", { token: t }),
      api(`admin/registrations${buildQuery(activeFilters)}`, { token: t }),
    ]);
    seenReviewIdsRef.current = new Set(
      (dashData.pending_verifications || []).map((x) => `${x.id}:${x.utr || ""}`),
    );
    totalRegsRef.current = dashData.stats?.total_registrations ?? 0;
    setDashboard(dashData);
    setRegPage(
      pendingDeletesRef.current.size > 0
        ? {
            ...regsData,
            items: regsData.items.filter(
              (x) => !pendingDeletesRef.current.has(x.registration_number || x.id),
            ),
          }
        : regsData,
    );
  };

  const deleteRow = (r) => {
    const regNo = r.registration_number || r.id;
    const isPaid = r.registration_status === "CONFIRMED";
    const msg = isPaid
      ? `Delete CONFIRMED registration ${regNo} (${r.name}, ₹${r.amount})? This permanently removes payment & receipt records.`
      : `Delete registration ${regNo} (${r.name}, ${r.event})?`;
    if (!window.confirm(msg)) return;

    const prevRegPage = regPage;
    const prevDashboard = dashboard;
    const prevDetail = detail;

    // Instant optimistic UI removal (0ms perceived delay)
    setErr("");
    setNotice(`Deleted registration ${regNo}.`);
    if (detail?.registration_number === regNo || detail?.id === r.id) {
      setDetail(null);
    }
    setRegPage((prev) => ({
      ...prev,
      items: prev.items.filter((x) => (x.registration_number || x.id) !== regNo),
      total: Math.max(0, (prev.total || 0) - 1),
    }));
    if (totalRegsRef.current !== null) {
      totalRegsRef.current = Math.max(0, totalRegsRef.current - 1);
    }
    setDashboard((prev) => {
      if (!prev) return prev;
      const pv = (prev.pending_verifications || []).filter(
        (x) => (x.registration_number || x.id) !== regNo,
      );
      return {
        ...prev,
        pending_verifications: pv,
        stats: prev.stats
          ? {
              ...prev.stats,
              total_registrations: Math.max(0, (prev.stats.total_registrations || 0) - 1),
              total_live_registrations: r.is_test
                ? prev.stats.total_live_registrations
                : Math.max(0, (prev.stats.total_live_registrations || 0) - 1),
              test_registrations: r.is_test
                ? Math.max(0, (prev.stats.test_registrations || 0) - 1)
                : prev.stats.test_registrations,
              pending_verification: pv.length,
            }
          : prev.stats,
      };
    });

    pendingDeletesRef.current.add(regNo);
    api(`admin/registrations/${encodeURIComponent(regNo)}`, { method: "DELETE", token })
      .then(() => {
        pendingDeletesRef.current.delete(regNo);
        return refreshLight();
      })
      .catch((x) => {
        pendingDeletesRef.current.delete(regNo);
        setRegPage(prevRegPage);
        setDashboard(prevDashboard);
        setDetail(prevDetail);
        setNotice("");
        setErr(x.message);
      });
  };

  const cleanupRows = () => {
    if (!window.confirm("Delete test runs, rejected attempts, and cancelled registrations? Confirmed live registrations are kept.")) {
      return;
    }
    const prevRegPage = regPage;
    const prevDashboard = dashboard;
    const prevDetail = detail;
    const isTarget = (r) =>
      Boolean(r.is_test) ||
      r.registration_status === "CANCELLED" ||
      r.registration_status === "REJECTED" ||
      rowPayStatus(r) === "REJECTED";

    setErr("");
    setDetail(null);
    setRegPage((prev) => {
      const kept = prev.items.filter((r) => !isTarget(r));
      return {
        ...prev,
        items: kept,
        total: Math.max(0, (prev.total || 0) - (prev.items.length - kept.length)),
      };
    });
    setNotice("Cleaning up test & rejected registrations…");

    api("admin/cleanup", { token, body: {} })
      .then(async (res) => {
        await refreshLight();
        setNotice(`Removed ${res.deleted} test / cancelled registration(s).`);
      })
      .catch((x) => {
        setRegPage(prevRegPage);
        setDashboard(prevDashboard);
        setDetail(prevDetail);
        setNotice("");
        setErr(x.message);
      });
  };

  const saveEvent = (e) => {
    e.preventDefault();
    const f = e.target;
    act(async () => {
      await api(`admin/events/${f.dataset.id}`, {
        method: "PATCH",
        token,
        body: {
          registration_fee: Number(f.fee.value),
          group_fee: Number(f.group_fee.value),
          min_team_size: Number(f.min.value),
          maximum_team_size: Number(f.max.value),
          per_member: f.per.checked,
          registration_status: f.on.checked ? "OPEN" : "CLOSED",
        },
      });
      await loadAll();
      setNotice(`Saved event settings for ${f.dataset.name}.`);
    });
  };

  const createEvent = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    act(async () => {
      const created = await api("admin/events", {
        token,
        body: {
          event_code: f.event_code,
          event_name: f.event_name,
          event_category: f.event_category,
          event_description: f.event_description,
          registration_fee: Number(f.registration_fee),
          group_fee: Number(f.group_fee || 0),
          min_team_size: Number(f.min_team_size || 1),
          maximum_team_size: Number(f.maximum_team_size || 1),
          per_member: f.per_member === "on",
          registration_status: "OPEN",
        },
      });
      e.target.reset();
      setShowNewEvent(false);
      await loadAll();
      setNotice(`Created event [${created.event_code}] ${created.event_name}.`);
    });
  };

  const createNewAdmin = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    act(async () => {
      const created = await api("admin/admins", { token, body: f });
      e.target.reset();
      setShowNewAdmin(false);
      await loadAll();
      setNotice(`Created ${created.role} account for ${created.email}.`);
    });
  };

  const toggleAdminActive = (target) => {
    act(async () => {
      await api(`admin/admins/${target.id}`, {
        method: "PATCH",
        token,
        body: { is_active: !target.is_active },
      });
      await loadAll();
      setNotice(`${target.email} is now ${!target.is_active ? "active" : "deactivated"}.`);
    });
  };

  const changeAdminRole = (target, newRole) => {
    act(async () => {
      await api(`admin/admins/${target.id}`, {
        method: "PATCH",
        token,
        body: { role: newRole },
      });
      await loadAll();
      setNotice(`Updated ${target.email} role to ${newRole}.`);
    });
  };

  return (
    <main className="min-h-screen space-y-5 bg-[#0B1024] p-4 sm:p-6 text-sm text-zinc-200" style={font}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold text-white">ESPLENDIDEZ &apos;27 — Organiser Dashboard</h1>
            <span className="rounded-full border border-[#C4A3FF]/40 bg-[#C4A3FF]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4A3FF]">
              {admin.name} · {ROLE_LABEL[admin.role] || admin.role}
            </span>
          </div>
          <p className="text-xs text-zinc-400">PostgreSQL-backed registrations, UTR reconciliation queue, Hall Tickets, Event Codes &amp; Audit Logs.</p>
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
          <button className={btn} disabled={busy} onClick={() => act(() => loadAll())}>Refresh</button>
          {hasPerm("export_csv") && (
            <button className={btnGhost} disabled={busy} onClick={exportCsv}>Export CSV</button>
          )}
          <a href="/?test=1" target="_blank" rel="noreferrer" className={btnGhost}>Run ₹1 Test</a>
          <a href="/" className={btnGhost}>Site</a>
          <button className={btnGhost} disabled={busy} onClick={logout}>Sign out</button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          ["Live Regs", stats.total_live_registrations],
          ["Confirmed", stats.confirmed_registrations],
          ["Verified ₹", `₹${stats.total_verified_collection}`],
          ["Expected ₹", `₹${stats.total_expected_collection}`],
          ["Pending Verif.", stats.pending_verification],
          ["Pending Pay", stats.pending_payments],
          ["Hall Tickets", stats.hall_tickets_issued],
          ["Test Runs", stats.test_registrations],
        ].map(([k, v]) => (
          <div key={k} className={box}>
            <div className="text-xs text-zinc-400">{k}</div>
            <div className="mt-1 text-lg font-semibold text-white">{v}</div>
          </div>
        ))}
      </div>

      {err && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-rose-200">{err}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-emerald-200">{notice}</p>}

      {pendingReviews.length > 0 && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-amber-300">
              ⚠ {pendingReviews.length} Payment(s) Submitted — Ready for Bank Reconciliation
            </b>
            <span className="text-xs text-amber-200/80">Match UTR &amp; exact fee against your bank/UPI app before approving</span>
          </div>
          <div className="space-y-1.5">
            {pendingReviews.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-black/30 px-3 py-2 text-xs">
                <div>
                  <b className="text-white">{r.name}</b> ({r.mobile}) ·{" "}
                  {r.event_code && <span className="mr-1 font-mono text-[#C4A3FF]">[{r.event_code}]</span>}
                  {r.event}
                  {r.is_test && <span className="ml-2 rounded-full border border-amber-400/40 bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">TEST</span>}
                  {" · "}
                  <b className="text-emerald-300">₹{r.amount}</b> · UTR: <span className="font-mono text-amber-200">{r.utr || "—"}</span>
                </div>
                {hasPerm("verify_payments") && (
                  <div className="flex gap-2">
                    <button
                      className="rounded-full bg-emerald-400 px-3 py-1 font-semibold text-[#07150f] hover:bg-emerald-300"
                      onClick={() => setModal({ type: "verify", row: r })}
                    >
                      Verify Now
                    </button>
                    <button
                      className="rounded-full border border-rose-400/40 px-3 py-1 font-semibold text-rose-200 hover:bg-rose-400/15"
                      onClick={() => setModal({ type: "reject", row: r })}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          ["registrations", `Registrations & Payments (${regPage.total})`],
          ["events", `Events & Codes (${events.length})`],
          ...(hasPerm("manage_admins") ? [["admins", `Admins & Roles (${adminsList.length})`]] : []),
          ["logs", `Audit Logs (${auditLogs.length})`],
        ].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={tab === k ? btn : btnGhost}>
            {label}
          </button>
        ))}
      </nav>

      {tab === "registrations" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              placeholder="Search name, mobile, email, Reg No., UTR, Ticket #"
              value={filters.search}
              onChange={(e) => updateFilter({ search: e.target.value })}
              className={`${input} max-w-xs`}
            />
            <select value={filters.event_id} onChange={(e) => updateFilter({ event_id: e.target.value })} className={`${input} max-w-52`}>
              <option value="">All events</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.event_code ? `[${e.event_code}] ` : ""}{e.name}
                </option>
              ))}
            </select>
            <select value={filters.payment_status} onChange={(e) => updateFilter({ payment_status: e.target.value })} className={`${input} max-w-40`}>
              <option value="">All pay statuses</option>
              {["PENDING", "SUBMITTED", "VERIFIED", "REJECTED", "REFUNDED"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select value={filters.scope} onChange={(e) => updateFilter({ scope: e.target.value })} className={`${input} max-w-36`}>
              <option value="all">Live + Test</option>
              <option value="live">Live Only</option>
              <option value="test">Test Only</option>
            </select>
            <input
              type="date"
              aria-label="Date from"
              value={filters.date_from}
              onChange={(e) => updateFilter({ date_from: e.target.value })}
              className={`${input} max-w-36`}
            />
            <input
              type="date"
              aria-label="Date to"
              value={filters.date_to}
              onChange={(e) => updateFilter({ date_to: e.target.value })}
              className={`${input} max-w-36`}
            />
            <button type="button" onClick={resetFilters} className={btnGhost}>Reset</button>
            {hasPerm("delete_registrations") && cleanupCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={cleanupRows}
                className="rounded-full border border-rose-400/35 bg-rose-400/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-400/20"
              >
                Cleanup Test/Rejected
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0D13]">
            <table className="w-full text-left">
              <thead className="border-b border-white/10 text-xs text-zinc-400">
                <tr>
                  <th className="p-3">Participant</th>
                  <th className="p-3">Event &amp; Team</th>
                  <th className="p-3">Payment &amp; UTR</th>
                  <th className="p-3">Hall Ticket</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {regPage.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-zinc-400">No registrations match your filter.</td>
                  </tr>
                )}
                {regPage.items.map((r) => {
                  const pState = rowPayStatus(r);
                  const regState = r.registration_status || r.status;
                  return (
                    <tr key={r.id} className="border-t border-white/10 align-top hover:bg-white/[0.02]">
                      <td className="p-3">
                        <b className="text-white">{r.name}</b>
                        <div className="text-xs text-zinc-300">{r.mobile} · {r.email}</div>
                        <div className="text-xs text-zinc-400">{r.college}{r.course ? ` (${r.course})` : ""}</div>
                        <div className="text-xs text-zinc-500">{[r.city, r.state].filter(Boolean).join(", ")}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.event_code && (
                            <span className="rounded border border-[#C4A3FF]/30 bg-[#C4A3FF]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#C4A3FF]">
                              {r.event_code}
                            </span>
                          )}
                          <b className="text-white">{r.event}</b>
                          {r.is_test && (
                            <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              TEST
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-zinc-400">{r.registration_number || r.id}</div>
                        <div className="text-xs text-zinc-400">
                          {r.team ? `Team "${r.team}" (${r.size})` : `Individual (${r.size})`}
                          {r.members ? ` · ${r.members}` : ""}
                        </div>
                        <div className="text-xs text-zinc-500">Reg: {fmtTime(r.registered_at || r.created)}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <b className="text-white">₹{r.amount}</b>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE[regState] || BADGE.PENDING}`}>
                            {regState}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${BADGE[pState] || BADGE.PENDING}`}>
                            {pState}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-zinc-300">
                          UTR: <span className="font-mono text-white">{r.utr || "—"}</span>
                          {r.payment_app ? <span className="ml-1.5 text-[11px] text-[#C4A3FF]">({r.payment_app})</span> : null}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-400">{r.order_id || "—"}</div>
                        {r.failure_reason && <div className="text-xs text-rose-300">Note: {r.failure_reason}</div>}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {r.hall_ticket_number || r.receipt ? (
                          <div className="space-y-1">
                            <div className="font-mono text-xs text-emerald-300">{receiptCode(r.hall_ticket_number || r.receipt)}</div>
                            <div className="text-[11px] text-zinc-500">{fmtTime(r.verified_at)}</div>
                            <div className="flex gap-2 text-xs">
                              <button className="underline text-white" onClick={() => openTicket(r, false)}>PDF</button>
                              <button className="underline text-zinc-300" onClick={() => openTicket(r, true)}>Print</button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap space-x-2 text-xs">
                        <button className="underline text-zinc-200" onClick={() => openDetail(r)}>Details</button>
                        {hasPerm("verify_payments") && r.registration_status === "CONFIRMED" && r.amount > 0 && (
                          <button className="text-amber-300 underline" onClick={() => setModal({ type: "refund", row: r })}>Refund</button>
                        )}
                        {hasPerm("verify_payments") && r.registration_status !== "CONFIRMED" && r.registration_status !== "CANCELLED" && r.order_id && (
                          <>
                            <button className="text-emerald-300 underline" onClick={() => setModal({ type: "verify", row: r })}>Verify</button>
                            {pState !== "REJECTED" && (
                              <button className="text-rose-300 underline" onClick={() => setModal({ type: "reject", row: r })}>Reject</button>
                            )}
                          </>
                        )}
                        {hasPerm("delete_registrations") && (
                          <button className="text-rose-300/80 underline hover:text-rose-200" onClick={() => deleteRow(r)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
            <span>
              Page <b className="text-white">{regPage.page}</b> of <b className="text-white">{regPage.total_pages}</b> ({regPage.total} total)
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="Page size"
                value={filters.limit}
                onChange={(e) => updateFilter({ limit: Number(e.target.value), page: 1 })}
                className="rounded-lg border border-white/15 bg-[#12141C] px-2 py-1 text-white"
              >
                {[25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <button
                type="button"
                disabled={regPage.page <= 1}
                onClick={() => updateFilter({ page: regPage.page - 1 })}
                className={btnGhost}
              >
                Prev
              </button>
              <button
                type="button"
                disabled={regPage.page >= regPage.total_pages}
                onClick={() => updateFilter({ page: regPage.page + 1 })}
                className={btnGhost}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === "events" && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-400">Configure fees, group pricing, team limits, and open/closed status for every fest event.</p>
            {hasPerm("manage_events") && (
              <button type="button" className={btn} onClick={() => setShowNewEvent(!showNewEvent)}>
                {showNewEvent ? "Cancel" : "+ Add New Event"}
              </button>
            )}
          </div>

          {showNewEvent && hasPerm("manage_events") && (
            <form onSubmit={createEvent} className={`${box} grid gap-3 sm:grid-cols-3`}>
              <input name="event_name" required placeholder="Event Name" className={input} />
              <select name="event_category" className={input}>
                {["Technical", "Sports", "Esports", "Cultural", "Literary", "General"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input name="event_code" placeholder="Optional Code (auto e.g. TECH-08)" className={input} />
              <input name="registration_fee" type="number" min="0" required placeholder="Base Fee (₹)" className={input} />
              <input name="group_fee" type="number" min="0" defaultValue="0" placeholder="Group Fee (₹)" className={input} />
              <div className="grid grid-cols-2 gap-2">
                <input name="min_team_size" type="number" min="1" defaultValue="1" placeholder="Min Size" className={input} />
                <input name="maximum_team_size" type="number" min="1" max="30" defaultValue="1" placeholder="Max Size" className={input} />
              </div>
              <input name="event_description" placeholder="Short description" className={`${input} sm:col-span-2`} />
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input name="per_member" type="checkbox" /> Multiply fee per member
              </label>
              <button type="submit" disabled={busy} className={`${btn} sm:col-span-3`}>Create Event in PostgreSQL</button>
            </form>
          )}

          <div className="space-y-1.5">
            {events.map((e) => {
              const stRow = eventStatsMap.get(e.id);
              return (
                <form key={e.id} data-id={e.id} data-name={e.name} onSubmit={saveEvent} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0B0D13] px-4 py-2.5">
                  <div className="w-52">
                    <span className="mr-2 rounded border border-[#C4A3FF]/30 bg-[#C4A3FF]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#C4A3FF]">
                      {e.event_code || `#${e.id}`}
                    </span>
                    <b className="text-white">{e.name}</b>
                  </div>
                  {[["fee", "Fee ₹", e.fee], ["group_fee", "Group ₹", e.group_fee || 0], ["min", "Min", e.min_size], ["max", "Max", e.max_size]].map(([n, l, v]) => (
                    <label key={n} className="text-xs text-zinc-400">
                      {l} <input name={n} type="number" min="0" defaultValue={v} disabled={!hasPerm("manage_events")} className="ml-1 w-20 rounded border border-white/15 bg-[#12141C] p-1 text-white" />
                    </label>
                  ))}
                  <label className="text-xs"><input name="per" type="checkbox" defaultChecked={!!e.per_member} disabled={!hasPerm("manage_events")} /> Per person</label>
                  <label className="text-xs"><input name="on" type="checkbox" defaultChecked={!!e.enabled} disabled={!hasPerm("manage_events")} /> Open</label>
                  {hasPerm("manage_events") && (
                    <button className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10">Save</button>
                  )}
                  <span className="ml-auto text-xs text-zinc-400">
                    {stRow?.total_registrations ?? 0} reg · {stRow?.confirmed_registrations ?? 0} confirmed · <b className="text-white">₹{stRow?.verified_collection ?? 0}</b>
                  </span>
                </form>
              );
            })}
          </div>
        </section>
      )}

      {tab === "admins" && hasPerm("manage_admins") && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-400">Manage role-based organiser permissions (`SUPER_ADMIN`, `PAYMENT_VERIFIER`, `REGISTRATION_MANAGER`).</p>
            <button type="button" className={btn} onClick={() => setShowNewAdmin(!showNewAdmin)}>
              {showNewAdmin ? "Cancel" : "+ Add Admin Account"}
            </button>
          </div>

          {showNewAdmin && (
            <form onSubmit={createNewAdmin} className={`${box} grid gap-3 sm:grid-cols-5`}>
              <input name="name" required placeholder="Full Name" className={input} />
              <input name="email" type="email" required placeholder="Email Address" className={input} />
              <input name="username" placeholder="Username (optional)" className={input} />
              <input name="password" type="password" required minLength={12} placeholder="Password (12+ chars)" className={input} />
              <select name="role" defaultValue="PAYMENT_VERIFIER" className={input}>
                <option value="PAYMENT_VERIFIER">PAYMENT_VERIFIER</option>
                <option value="REGISTRATION_MANAGER">REGISTRATION_MANAGER</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <button type="submit" disabled={busy} className={`${btn} sm:col-span-5`}>Create Admin Account</button>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0D13]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="p-3">Name &amp; Username</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {adminsList.map((a) => (
                  <tr key={a.id} className="border-t border-white/10">
                    <td className="p-3">
                      <b className="text-white">{a.name}</b>
                      {a.username && <span className="ml-2 font-mono text-zinc-400">@{a.username}</span>}
                    </td>
                    <td className="p-3 text-zinc-300">{a.email}</td>
                    <td className="p-3">
                      <select
                        value={a.role}
                        disabled={busy || a.id === admin.id}
                        onChange={(e) => changeAdminRole(a, e.target.value)}
                        className="rounded border border-white/15 bg-[#12141C] px-2 py-1 text-white disabled:opacity-60"
                      >
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        <option value="PAYMENT_VERIFIER">PAYMENT_VERIFIER</option>
                        <option value="REGISTRATION_MANAGER">REGISTRATION_MANAGER</option>
                      </select>
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] ${a.is_active ? BADGE.VERIFIED : BADGE.REJECTED}`}>
                        {a.is_active ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    <td className="p-3">
                      {a.id !== admin.id ? (
                        <button type="button" className="underline text-zinc-200" onClick={() => toggleAdminActive(a)}>
                          {a.is_active ? "Deactivate" : "Reactivate"}
                        </button>
                      ) : (
                        <span className="text-zinc-500">Current session</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "logs" && (
        <section className="space-y-3">
          <input
            placeholder="Filter logs by Reg No., Admin email, Action, or JSON detail"
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className={`${input} max-w-md`}
          />
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0D13]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="p-3">Time (IST)</th>
                  <th className="p-3">Reg No.</th>
                  <th className="p-3">Admin</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Detail</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((l) => (
                  <tr key={l.id} className="border-t border-white/10 align-top">
                    <td className="p-3 whitespace-nowrap text-zinc-400">{fmtTime(l.at)}</td>
                    <td className="p-3 whitespace-nowrap font-mono text-white">{l.reg_id || "—"}</td>
                    <td className="p-3 whitespace-nowrap text-zinc-400">{l.admin_email || "System"}</td>
                    <td className="p-3 whitespace-nowrap font-medium text-[#C4A3FF]">{l.action}</td>
                    <td className="p-3 break-all text-zinc-300">
                      {l.new_value ? JSON.stringify(l.new_value) : "—"}
                    </td>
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
              <h2 className="text-lg font-semibold text-white">
                {detail.name} — {detail.registration_number || detail.id}
              </h2>
              <button type="button" onClick={() => setDetail(null)} className="text-zinc-400 hover:text-white">✕</button>
            </div>
            <dl className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#12141C] p-4 text-xs sm:grid-cols-2">
              {[
                ["Event", `${detail.event_code ? `[${detail.event_code}] ` : ""}${detail.event}`],
                ["Reg / Pay Status", `${detail.registration_status} · ${rowPayStatus(detail)}`],
                ["Amount", `₹${detail.amount}`],
                ["Hall Ticket #", receiptCode(detail.hall_ticket_number || detail.receipt)],
                ["Participant", detail.name],
                ["Mobile / Email", `${detail.mobile} · ${detail.email}`],
                ["College / Course", `${detail.college}${detail.course ? ` (${detail.course})` : ""}`],
                ["Location", [detail.city, detail.state].filter(Boolean).join(", ") || "—"],
                ["Team", detail.team ? `${detail.team} (${detail.size})` : `Individual (${detail.size})`],
                ["Members", detail.members || "—"],
                ["Payment Ref", detail.order_id || "—"],
                ["UTR / Reference", detail.utr || "—"],
                ["Payment Method", detail.method || "—"],
                ["Registered At", fmtTime(detail.registered_at || detail.created)],
                ["Verified At", fmtTime(detail.verified_at)],
                ["Notes / Rejection", detail.failure_reason || "—"],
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
                {(detail.audit_timeline || []).map((l) => (
                  <div key={l.id} className="border-b border-white/5 pb-1 last:border-0 last:pb-0">
                    <span className="text-zinc-400">{fmtTime(l.at)}</span> · <b className="text-[#C4A3FF]">{l.action}</b>
                    {l.admin_email && <span className="ml-1 text-zinc-500">by {l.admin_email}</span>}
                    {l.new_value && <div className="break-all text-zinc-300">{JSON.stringify(l.new_value)}</div>}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {hasPerm("resend_tickets") && (
                <button
                  className={btnGhost}
                  disabled={busy}
                  onClick={() => resendEmail(detail, detail.registration_status === "CONFIRMED" ? "hall_ticket" : "welcome")}
                >
                  {detail.registration_status === "CONFIRMED" ? "Resend Hall Ticket Mail" : "Resend Welcome Mail"}
                </button>
              )}
              <button className={btnGhost} disabled={busy} onClick={() => previewEmail(detail)}>Preview Email</button>
              {detail.hall_ticket_number && (
                <>
                  <button className={btn} onClick={() => openTicket(detail, false)}>Download PDF Hall Ticket</button>
                  <button className={btnGhost} onClick={() => openTicket(detail, true)}>Print Ticket</button>
                </>
              )}
              {hasPerm("delete_registrations") && (
                <button className="rounded-full border border-rose-400/35 px-4 py-2 text-xs text-rose-300 hover:bg-rose-400/10" disabled={busy} onClick={() => deleteRow(detail)}>
                  Delete Registration
                </button>
              )}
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
              {modal.row.name} · {modal.row.event_code ? `[${modal.row.event_code}] ` : ""}{modal.row.event} · ₹{modal.row.amount}
            </p>
            {modal.type === "verify" ? (
              <>
                <label className="block text-xs text-zinc-400">
                  12-digit UTR from bank statement
                  <input name="utr" required pattern="\d{12}" defaultValue={modal.row.utr || ""} placeholder="12-digit UTR" className={`${input} mt-1 font-mono`} />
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
                  minLength={3}
                  defaultValue={modal.type === "reject" ? "Bank credit not found for this UTR" : ""}
                  placeholder="Enter reason"
                  className={`${input} mt-1`}
                />
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={btnGhost} onClick={() => setModal(null)}>Cancel</button>
              <button className={btn} disabled={busy}>
                {modal.type === "verify" ? "Confirm & Issue Hall Ticket" : modal.type === "reject" ? "Reject Payment" : "Mark Refunded"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
