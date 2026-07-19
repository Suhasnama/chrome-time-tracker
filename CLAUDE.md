# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Chrome extension (Manifest V3) that tracks which sites the user visits and how long each **active** session lasts. Idle-aware, local-only (all data in `chrome.storage.local`), zero dependencies.

## Architecture (the big picture)

**There is no build step and no package.json.** All files are static and loaded directly by Chrome. Changes are shipped by reloading the unpacked extension in `chrome://extensions` (Developer mode → Load unpacked).

**One shared module is the single source of truth:**
`src/storage.js` is an ES module imported by *all three* execution contexts — the background service worker, the popup, and the dashboard. It holds the data model and the pure helpers (`getDomain`, `getDayKey`, `humanize`, `flushCurrent`, `startSession`, and the read-only aggregations `todayBreakdown` / `lastNDays` / `topDomainsAllTime`). `loadState` / `saveState` are the only functions that touch `chrome.storage`. Keep new shared logic here rather than duplicating it across UIs.

**The tracking engine is event-driven — this is the core constraint.** `src/background.js` is an MV3 *service worker*, which Chrome can terminate at any time and which has **no surviving timers**. So there is no tick loop. Instead, every relevant event handler does the same three steps: (1) flush the in-progress session's elapsed time into storage, (2) recompute the currently-active domain, (3) start a new session (or pause). `chrome.runtime.onSuspend` flushes one last time so the true end time is captured and a restarted worker doesn't double-count.

**The active-time rule** (enforced in `background.js`) counts a domain only when *all* are true: a browser window is focused (`windowId !== WINDOW_ID_NONE`), the foreground tab is http(s) and not incognito, and `chrome.idle` state is `"active"`. Idle detection uses `chrome.idle.setDetectionInterval` (capped at 900s) and is seeded on startup via `chrome.idle.queryState`.

**UI contexts only read storage.** The popup and dashboard never message the worker; they read the same aggregate from `chrome.storage.local`. Communication is entirely through storage. Add `chrome.runtime` messaging only if you need the UI to push commands to the worker (e.g., a settings page that changes the idle threshold live).

**Data model** (`chrome.storage.local`):
```js
{ version, settings: { idleThresholdSec }, current: { domain, startedAt } | null,
  days: { "YYYY-MM-DD": { domains: { domain: seconds }, total,
           sessions: [{ domain, start, end }] } } }
```
- `sessions` (ms timestamps, recorded by `flushCurrent`, read via `getSessionsForDay`) power the per-day timeline; the popup and aggregate charts still read only `domains`/`total`.
- Day keys are **local** dates, not UTC.
- `domain` is the URL `hostname`; non-http(s) schemes (chrome://, about:blank, file://) are skipped.
- `current` is the in-progress session; it is null whenever tracking is paused.
- Older day objects without a `sessions` array are treated as `[]` (backward compatible).

**Charts are hand-rolled SVG** (`dashboard/chart.js`) — no charting library, by design (extensions can't reliably use CDNs).

**The dashboard has a clickable day → timeline view.** Clicking a day bar in the "Last 14 days" chart calls `showTimeline(dayKey)` (`dashboard/dashboard.js`), which renders a 24h horizontal track of per-session segments (position = start, width = duration) plus a legend, and — for *today* — a live segment for the currently-open site. `renderBarChart` (`dashboard/chart.js`) takes an optional `onSelect(id)` to enable this; the other two charts don't pass it.

## Verification

No test framework or linter is configured. Use:

- **Logic tests** (pure functions in `storage.js`): `node tests/logic.test.mjs` — proves `storage.js` parses as ESM and covers flush/aggregation **plus per-session recording** (the timeline data).
- **Syntax-check a single module** (they use `import`, so parse as ESM): `cp src/background.js /tmp/b.mjs && node --check /tmp/b.mjs`. Apply to `popup/popup.js`, `dashboard/dashboard.js`, `dashboard/chart.js` similarly.
- **Browser behavior is NOT verifiable from this environment.** Manually load unpacked in `chrome://extensions`, then: browse + switch tabs/windows → time accrues to correct domains; to test idle pausing quickly, temporarily lower `idleThresholdSec` in `src/storage.js` to ~10 and reload; open the popup's **Dashboard** button → charts render; reload the extension mid-session → no crash and counts stay consistent (proves the `onSuspend` flush).

## Conventions

- Background worker is `type: "module"` (see `manifest.json`) so it can `import` from `storage.js`. Popup/dashboard HTML load their scripts with `<script type="module">`.
- All persistent state lives in `chrome.storage.local` — never trust in-memory variables across events in the worker.
- Keep the tracking engine in `background.js`; keep shared state/aggregation in `storage.js`. Don't split further unless a piece clearly needs its own module.
