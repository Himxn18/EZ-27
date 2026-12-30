import { lazy, Suspense, useEffect } from "react";
import App from "./App.jsx";

const RegisterHost = lazy(() => import("./Register.jsx").then((m) => ({ default: m.RegisterHost })));
const Status = lazy(() => import("./Register.jsx").then((m) => ({ default: m.Status })));
const Admin = lazy(() => import("./Admin.jsx").then((m) => ({ default: m.Admin })));

const q = new URLSearchParams(location.search);
const isAdminRoute = q.has("admin") || location.pathname.replace(/\/+$/, "") === "/admin";
const fallback = (
  <div className="grid min-h-screen place-items-center bg-[#07080A] text-sm text-zinc-400">
    Loading…
  </div>
);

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
      <Suspense fallback={fallback}>
        <Admin />
      </Suspense>
    );
  }
  if (q.has("reg")) {
    return (
      <Suspense fallback={fallback}>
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
