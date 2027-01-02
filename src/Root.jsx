import { lazy, Suspense, useEffect } from "react";
import App from "./App.jsx";

const RegisterHost = lazy(() => import("./Register.jsx").then((m) => ({ default: m.RegisterHost })));
const Status = lazy(() => import("./Register.jsx").then((m) => ({ default: m.Status })));
const Admin = lazy(() => import("./Admin.jsx").then((m) => ({ default: m.Admin })));

const q = new URLSearchParams(location.search);
const isAdminRoute = q.has("admin") || location.pathname.replace(/\/+$/, "") === "/admin";

function RouteSkeleton({ mode }) {
  if (mode === "admin") {
    return (
      <main className="min-h-screen bg-[#0B1024] p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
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
  return (
    <main className="min-h-screen bg-[#0B1024] p-4 sm:p-6">
      <div className="ez-glass mx-auto max-w-xl space-y-4 rounded-2xl p-6">
        <div className="ez-skeleton h-7 w-2/3 rounded-xl" />
        <div className="ez-skeleton h-56 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          <div className="ez-skeleton h-10 rounded-xl" />
          <div className="ez-skeleton h-10 rounded-xl" />
        </div>
        <div className="ez-skeleton h-12 w-full rounded-full" />
      </div>
    </main>
  );
}

export default function Root() {
  useEffect(() => {
    const queuePending = (e) => {
      if (!window.__ezRegReady) window.__ezPendingReg = e.detail;
    };
    window.addEventListener("ez-register", queuePending);
    return () => window.removeEventListener("ez-register", queuePending);
  }, []);

  if (isAdminRoute) {
    return (
      <Suspense fallback={<RouteSkeleton mode="admin" />}>
        <Admin />
      </Suspense>
    );
  }
  if (q.has("reg")) {
    return (
      <Suspense fallback={<RouteSkeleton mode="status" />}>
        <Status />
      </Suspense>
    );
  }
  return (
    <>
      <App />
      <Suspense fallback={null}>
        <RegisterHost />
      </Suspense>
    </>
  );
}
