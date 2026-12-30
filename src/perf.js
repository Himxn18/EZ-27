/* Lightweight hardware, memory, network & motion tier detector for smooth UX on old/low-end devices */

export function detectLowEnd() {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData) return true;
    if (conn?.effectiveType && ["slow-2g", "2g", "3g"].includes(conn.effectiveType)) return true;
    const cores = navigator.hardwareConcurrency;
    if (typeof cores === "number" && cores <= 4) return true;
    const mem = navigator.deviceMemory;
    if (typeof mem === "number" && mem <= 4) return true;
    return false;
  } catch {
    return false;
  }
}

export function shouldAvoidMediaPreload() {
  if (typeof window === "undefined") return false;
  try {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData) return true;
    if (conn?.effectiveType && ["slow-2g", "2g"].includes(conn.effectiveType)) return true;
    return false;
  } catch {
    return false;
  }
}

export function initPerfMode() {
  if (typeof document === "undefined") return false;
  const lite = detectLowEnd();
  document.documentElement.dataset.perf = lite ? "lite" : "full";
  return lite;
}
