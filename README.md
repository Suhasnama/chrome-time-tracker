# Time Tracker

A privacy-first Chrome extension (Manifest V3) that tracks which sites you
visit and how long you spend on each — **actively**. It only counts time when
you're actually using the browser: a focused window, an `http(s)` foreground
tab, and you're not idle.

Everything stays on your machine. There is no server, no analytics, and no
network calls — all data lives in `chrome.storage.local`.

## Features

- **Idle-aware tracking** — pauses automatically when you step away (via the
  Idle API) and resumes when you're back.
- **Per-domain breakdowns** — see how much time each site consumed today and
  over the last N days.
- **Per-day timeline** — click any day to see a 24-hour track of individual
  sessions.
- **Popup + dashboard** — a quick-glance popup and a full dashboard with list
  and pie views.
- **Zero dependencies** — no build step, no `package.json`, no CDNs. Pure
  static files loaded directly by Chrome.

---

## Installation

There is no web-store listing; you install it as an unpacked extension.

1. **Download the code.** Clone this repo or grab the files:
   ```bash
   git clone https://github.com/Suhasnama/chrome-time-tracker.git
   ```
2. **Open Chrome's extensions page.** Navigate to
   `chrome://extensions` in your browser.
3. **Enable Developer mode.** Toggle the **Developer mode** switch in the
   top-right corner.
4. **Load the extension.** Click **Load unpacked** and select the project
   folder (the directory that contains `manifest.json`).
5. **Done.** The Time Tracker icon appears in your toolbar. Click it to open
   the popup.

### Reloading after changes

Because there is no build step, shipping an update is just reloading: go to
`chrome://extensions`, find Time Tracker, and click the **reload** (↻) icon.
Any code change you make on disk takes effect on reload.

> **Tip:** To test idle pausing quickly, temporarily lower `idleThresholdSec`
> in `src/storage.js` to something small (e.g. `10`) and reload — then stop
> interacting and watch tracking pause.

---

## Usage

- **Popup** — click the toolbar icon. Shows today's breakdown and a button to
  open the **Dashboard**. Toggle between a **list** and a **pie** view of your
  time.
- **Dashboard** — opens a full page with charts for the last 14 days, plus
  today's breakdown. **Click any day bar** in the "Last 14 days" chart to open
  that day's **timeline** — a horizontal 24h track of each session (for *today*,
  a live segment shows the site you're currently on).
- **Tracking is automatic.** Once loaded, the extension tracks in the
  background. Time accrues to the correct domain as you browse, switch tabs,
  and switch windows.

### Privacy

- All data is stored locally in `chrome.storage.local` on your own machine.
- The extension requests `tabs`, `storage`, and `idle` permissions, plus
  `<all_urls>` host access (needed to read the active tab's URL for tracking).
- Nothing is transmitted anywhere. Uninstalling the extension removes its data.

---

## Codebase documentation

This section is for contributors. It mirrors the guidance in
[`CLAUDE.md`](./CLAUDE.md).

### Architecture at a glance

```
manifest.json            MV3 manifest; declares the service worker, popup, icons
src/storage.js           Single source of truth: data model + pure helpers
src/background.js        Event-driven tracking engine (service worker)
popup/                   Toolbar popup (list / pie views) — reads storage only
dashboard/               Full-page dashboard with hand-rolled SVG charts
icons/                   Extension icons (16/48/128)
tests/logic.test.mjs     Node logic tests for storage.js (pure functions)
```

**There is no build step and no `package.json`.** All files are static and
loaded directly by Chrome. Changes ship by reloading the unpacked extension.

### One shared module is the source of truth

`src/storage.js` is an ES module imported by **all three** execution contexts —
the background service worker, the popup, and the dashboard. It holds:

- the **data model** and the **pure helpers**: `getDomain`, `getDayKey`,
  `humanize`, `flushCurrent`, `startSession`, and the read-only aggregations
  `todayBreakdown` / `lastNDays` / `topDomainsAllTime`;
- the **only** functions that touch `chrome.storage`: `loadState` / `saveState`.

Keep new shared logic here rather than duplicating it across UIs.

### The tracking engine is event-driven

`src/background.js` is an MV3 **service worker**, which Chrome can terminate at
any time and which has **no surviving timers**. So there is **no tick loop**.
Instead, every relevant event handler does the same three steps:

1. **Flush** the in-progress session's elapsed time into storage.
2. **Recompute** the currently-active domain.
3. **Start** a new session (or pause).

`chrome.runtime.onSuspend` flushes one last time so the true end time is
captured and a restarted worker doesn't double-count.

### The active-time rule

A domain is counted only when **all** are true:

- a browser window is focused (`windowId !== WINDOW_ID_NONE`),
- the foreground tab is `http(s)` and not incognito,
- `chrome.idle` state is `"active"`.

Idle detection uses `chrome.idle.setDetectionInterval` (capped at 900s) and is
seeded on startup via `chrome.idle.queryState`.

### UI contexts only read storage

The popup and dashboard **never message the worker**; they read the same
aggregate from `chrome.storage.local`. Communication is entirely through
storage. Add `chrome.runtime` messaging only if a UI needs to push commands to
the worker (e.g., a settings page that changes the idle threshold live).

### Data model

Stored in `chrome.storage.local`:

```js
{
  version,
  settings: { idleThresholdSec },
  current: { domain, startedAt } | null,
  days: {
    "YYYY-MM-DD": {
      domains: { domain: seconds },
      total,
      sessions: [{ domain, start, end }]
    }
  }
}
```

- `sessions` (ms timestamps, recorded by `flushCurrent`, read via
  `getSessionsForDay`) power the per-day timeline; the popup and aggregate
  charts still read only `domains`/`total`.
- Day keys are **local** dates, not UTC.
- `domain` is the URL `hostname`; non-`http(s)` schemes (`chrome://`,
  `about:blank`, `file://`) are skipped.
- `current` is the in-progress session; it is `null` whenever tracking is
  paused.
- Older day objects without a `sessions` array are treated as `[]` (backward
  compatible).

### Charts are hand-rolled SVG

`dashboard/chart.js` draws charts as raw SVG — no charting library, by design
(extensions can't reliably use CDNs). `renderBarChart` takes an optional
`onSelect(id)` to enable the clickable day → timeline interaction; the other
two charts don't pass it.

### The dashboard timeline

Clicking a day bar in the "Last 14 days" chart calls `showTimeline(dayKey)`
(`dashboard/dashboard.js`), which renders a 24h horizontal track of per-session
segments (position = start, width = duration) plus a legend, and — for
*today* — a live segment for the currently-open site.

### Conventions

- The background worker is `type: "module"` (see `manifest.json`) so it can
  `import` from `storage.js`. Popup/dashboard HTML load their scripts with
  `<script type="module">`.
- All persistent state lives in `chrome.storage.local` — never trust
  in-memory variables across events in the worker.
- Keep the tracking engine in `background.js`; keep shared state/aggregation in
  `storage.js`.

---

## Verification

No test framework or linter is configured. Use:

- **Logic tests** (pure functions in `storage.js`):
  ```bash
  node tests/logic.test.mjs
  ```
  Proves `storage.js` parses as ESM and covers flush/aggregation plus
  per-session recording (the timeline data).

- **Syntax-check a single module** (they use `import`, so parse as ESM):
  ```bash
  cp src/background.js /tmp/b.mjs && node --check /tmp/b.mjs
  ```
  Apply the same to `popup/popup.js`, `dashboard/dashboard.js`,
  `dashboard/chart.js`.

- **Browser behavior is NOT verifiable from this environment.** Manually load
  unpacked in `chrome://extensions`, then: browse + switch tabs/windows → time
  accrues to correct domains; to test idle pausing quickly, temporarily lower
  `idleThresholdSec` in `src/storage.js` to ~10 and reload; open the popup's
  **Dashboard** button → charts render; reload the extension mid-session → no
  crash and counts stay consistent (proves the `onSuspend` flush).
