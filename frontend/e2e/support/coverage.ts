/**
 * Coverage collected during the E2E run (only when E2E_COVERAGE is set).
 *
 * The app is instrumented by vite-plugin-istanbul, which keeps its counters in
 * `window.__coverage__`. Those counters are reset on every page load, so each page
 * saves a snapshot of them when it unloads, into sessionStorage (same tab).
 * The snapshots are then merged by scripts/coverage-merge.mjs.
 */
export function installCoverageCollector(): void {
  const PREFIX = '__coverage_snapshot__';
  window.addEventListener('pagehide', () => {
    const counters = (window as unknown as { __coverage__?: unknown }).__coverage__;
    if (!counters) return;
    const key = `${PREFIX}${Date.now()}_${Math.random().toString(36).slice(2)}`;
    window.sessionStorage.setItem(key, JSON.stringify(counters));
  });
}

/** Runs in the page at the end of a test: the snapshots of earlier loads plus the current page. */
export function readCoverageFromPage(): unknown[] {
  const PREFIX = '__coverage_snapshot__';
  const snapshots: unknown[] = [];
  for (let i = 0; i < window.sessionStorage.length; i++) {
    const key = window.sessionStorage.key(i);
    if (key?.startsWith(PREFIX)) {
      snapshots.push(JSON.parse(window.sessionStorage.getItem(key) ?? 'null'));
    }
  }
  const current = (window as unknown as { __coverage__?: unknown }).__coverage__;
  if (current) snapshots.push(current);
  return snapshots;
}
