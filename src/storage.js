// Shared state + utility module for the Time Tracker extension.
// Imported by the background service worker, the popup, and the dashboard.
// All persistent state lives in chrome.storage.local.

export const STORAGE_KEYS = ["version", "settings", "current", "days"];

export function defaultState() {
  return {
    version: 1,
    settings: { idleThresholdSec: 60 },
    current: null, // { domain: string, startedAt: number(ms) } | null
    days: {}, // { "YYYY-MM-DD": { domains: {domain: seconds}, total: number } }
  };
}

export async function loadState() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS);
  const state = defaultState();
  if (stored.version) state.version = stored.version;
  if (stored.settings) state.settings = { ...state.settings, ...stored.settings };
  if (stored.current) state.current = stored.current;
  if (stored.days) state.days = stored.days;
  return state;
}

export async function saveState(state) {
  await chrome.storage.local.set({
    version: state.version,
    settings: state.settings,
    current: state.current,
    days: state.days,
  });
}

// Extract the registrable-ish host (hostname) from a URL, or null for
// non-http(s) schemes (chrome://, about:blank, file://, extensions pages).
export function getDomain(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.hostname || null;
  } catch {
    return null;
  }
}

// Local-date key YYYY-MM-DD (not UTC) so "today" matches the user's day.
export function getDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Human-readable duration, e.g. "1h 23m", "12m 5s", "40s".
export function humanize(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

// Finalize the in-progress session, adding its elapsed time to the correct
// day's aggregate. Mutates `state`. Safe to call when current is null.
export function flushCurrent(state, now) {
  const cur = state.current;
  if (!cur) return;
  const elapsedSec = Math.max(0, Math.floor((now - cur.startedAt) / 1000));
  if (elapsedSec <= 0) {
    state.current = null;
    return;
  }
  const dayKey = getDayKey(new Date(cur.startedAt));
  if (!state.days[dayKey]) state.days[dayKey] = { domains: {}, total: 0, sessions: [] };
  const day = state.days[dayKey];
  day.domains[cur.domain] = (day.domains[cur.domain] || 0) + elapsedSec;
  day.total += elapsedSec;
  day.sessions.push({ domain: cur.domain, start: cur.startedAt, end: now });
  state.current = null;
}

// Sessions for a day (old data without a `sessions` array yields []).
export function getSessionsForDay(state, dayKey) {
  const day = state.days[dayKey];
  return day && Array.isArray(day.sessions) ? day.sessions : [];
}

// Begin a new session for `domain` (or clear it if domain is null).
export function startSession(state, domain, now) {
  state.current = domain ? { domain, startedAt: now } : null;
}

// ---- Read-only aggregations (used by popup + dashboard) ----

export function todayBreakdown(state, now = new Date()) {
  const day = state.days[getDayKey(now)];
  if (!day) return { total: 0, domains: [] };
  const domains = Object.entries(day.domains)
    .map(([domain, seconds]) => ({ domain, seconds }))
    .sort((a, b) => b.seconds - a.seconds);
  return { total: day.total, domains };
}

// Array of the last `n` days, oldest first.
export function lastNDays(state, n, now = new Date()) {
  const out = [];
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const key = getDayKey(d);
    out.push({ key, date: d, total: state.days[key] ? state.days[key].total : 0 });
  }
  return out;
}

// Top domains across all recorded days, all-time, descending.
export function topDomainsAllTime(state, limit = 10) {
  const totals = {};
  for (const day of Object.values(state.days)) {
    for (const [domain, sec] of Object.entries(day.domains)) {
      totals[domain] = (totals[domain] || 0) + sec;
    }
  }
  return Object.entries(totals)
    .map(([domain, seconds]) => ({ domain, seconds }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, limit);
}
