// Background service worker: the tracking engine.
//
// MV3 constraint: this worker can be terminated by Chrome at any time, and
// timers do not survive. So we are purely event-driven. On every meaningful
// event we (1) flush the previous in-progress session, (2) recompute the
// current active domain, (3) start a new session (or pause). On suspend we
// flush so we never lose the current session's end time.

import {
  loadState,
  saveState,
  flushCurrent,
  startSession,
  getDomain,
} from "./storage.js";

// Live conditions (re-derived on each event; not trusted across suspensions).
let idleState = "active"; // "active" | "idle" | "locked"
let focusedWindowId = null; // id of the foreground window, or WINDOW_ID_NONE

// The domain that should currently be tracked, given all conditions.
// null means "do not track right now" (no focus, idle, incognito, or no http(s) tab).
async function activeDomain() {
  if (idleState !== "active") return null;
  if (focusedWindowId == null || focusedWindowId === chrome.windows.WINDOW_ID_NONE) {
    return null;
  }
  const tabs = await chrome.tabs.query({ active: true, windowId: focusedWindowId });
  const tab = tabs[0];
  if (!tab || tab.incognito) return null;
  return getDomain(tab.url);
}

// Flush whatever was running, then start the correct session for `now`.
async function recompute(now) {
  const state = await loadState();
  flushCurrent(state, now);
  const domain = await activeDomain();
  startSession(state, domain, now);
  await saveState(state);
}

async function init() {
  const state = await loadState();
  const threshold = Math.min(900, Math.max(5, state.settings.idleThresholdSec || 60));
  chrome.idle.setDetectionInterval(threshold);

  idleState = await chrome.idle.queryState(threshold);

  const windows = await chrome.windows.getAll();
  const focused = windows.find((w) => w.focused);
  focusedWindowId = focused ? focused.id : chrome.windows.WINDOW_ID_NONE;

  await recompute(Date.now());
}

// --- Event wiring ---

// Active tab within a window changed.
chrome.tabs.onActivated.addListener(() => {
  recompute(Date.now());
});

// URL changed in a tab (navigation). Only relevant for the focused window's active tab.
chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.url && tab.active && tab.windowId === focusedWindowId) {
    recompute(Date.now());
  }
});

// Browser window focus gained or lost (WINDOW_ID_NONE = another app is focused).
chrome.windows.onFocusChanged.addListener((windowId) => {
  focusedWindowId = windowId;
  recompute(Date.now());
});

// User went idle / active / locked.
chrome.idle.onStateChanged.addListener((newState) => {
  idleState = newState;
  recompute(Date.now());
});

// Chrome is about to suspend the worker: finalize the current session so its
// elapsed time is not lost (and so a restarted worker doesn't double-count it).
chrome.runtime.onSuspend.addListener(() => {
  loadState()
    .then((state) => {
      flushCurrent(state, Date.now());
      state.current = null; // worker is dying; don't count the dead gap
      return saveState(state);
    })
    .catch(() => {});
});

init();
