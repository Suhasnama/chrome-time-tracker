import {
  loadState,
  todayBreakdown,
  lastNDays,
  topDomainsAllTime,
  getSessionsForDay,
  getDayKey,
  humanize,
} from "../src/storage.js";
import { renderBarChart } from "./chart.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const PALETTE = [
  "#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

const todayContainer = document.getElementById("today-chart");
const weekContainer = document.getElementById("week-chart");
const topContainer = document.getElementById("top-chart");
const totalTodayEl = document.getElementById("total-today");

const timelineSection = document.getElementById("timeline-section");
const timelineTitle = document.getElementById("timeline-title");
const timelineTrack = document.getElementById("timeline-track");
const timelineLegend = document.getElementById("timeline-legend");
const timelineClose = document.getElementById("timeline-close");

function formatDay(date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatDayKey(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function colorForDomain(domain, uniqueSorted) {
  const idx = uniqueSorted.indexOf(domain);
  return PALETTE[(idx < 0 ? 0 : idx) % PALETTE.length];
}

function showTimeline(dayKey) {
  loadState().then((state) => {
    const sessions = getSessionsForDay(state, dayKey).slice();

    // Live segment: if this is today and a session is in progress, show it.
    if (dayKey === getDayKey() && state.current) {
      sessions.push({
        domain: state.current.domain,
        start: state.current.startedAt,
        end: Date.now(),
      });
    }
    sessions.sort((a, b) => a.start - b.start);

    const [y, m, d] = dayKey.split("-").map(Number);
    const dayStart = new Date(y, m - 1, d).getTime();
    const dayEnd = dayStart + DAY_MS;

    timelineTitle.textContent = `Timeline — ${formatDayKey(dayKey)}`;

    if (sessions.length === 0) {
      timelineTrack.replaceChildren();
      const p = document.createElement("p");
      p.className = "chart-empty";
      p.textContent = "No activity recorded for this day.";
      timelineTrack.append(p);
      timelineLegend.replaceChildren();
      timelineSection.hidden = false;
      return;
    }

    const unique = [...new Set(sessions.map((s) => s.domain))].sort();

    // Segments
    const track = document.createElement("div");
    track.className = "timeline-segments";
    for (const s of sessions) {
      const startC = Math.max(s.start, dayStart);
      const endC = Math.min(s.end, dayEnd);
      const left = ((startC - dayStart) / DAY_MS) * 100;
      const width = Math.max(0, ((endC - startC) / DAY_MS) * 100);
      const seg = document.createElement("div");
      seg.className = "timeline-seg";
      seg.style.left = `${left}%`;
      seg.style.width = `${width}%`;
      seg.style.background = colorForDomain(s.domain, unique);
      seg.title = `${s.domain} · ${humanize((s.end - s.start) / 1000)}`;
      if (width > 8) {
        const label = document.createElement("span");
        label.className = "timeline-seg-label";
        label.textContent = s.domain;
        seg.append(label);
      }
      track.append(seg);
    }

    // Hour axis
    const hours = document.createElement("div");
    hours.className = "timeline-hours";
    for (const h of ["12a", "6a", "12p", "6p", "12a"]) {
      const span = document.createElement("span");
      span.textContent = h;
      hours.append(span);
    }

    timelineTrack.replaceChildren(track, hours);

    // Legend (per-domain totals from the aggregate, fallback to session sum)
    const totals = {};
    for (const s of sessions) {
      totals[s.domain] = (totals[s.domain] || 0) + (s.end - s.start) / 1000;
    }
    timelineLegend.replaceChildren();
    for (const domain of unique) {
      const chip = document.createElement("span");
      chip.className = "legend-chip";
      const dot = document.createElement("span");
      dot.className = "legend-dot";
      dot.style.background = colorForDomain(domain, unique);
      const txt = document.createElement("span");
      txt.textContent = `${domain} · ${humanize(totals[domain])}`;
      chip.append(dot, txt);
      timelineLegend.append(chip);
    }

    timelineSection.hidden = false;
  });
}

timelineClose.addEventListener("click", () => {
  timelineSection.hidden = true;
});

async function render() {
  const state = await loadState();

  const today = todayBreakdown(state);
  totalTodayEl.textContent = humanize(today.total);

  renderBarChart(
    todayContainer,
    today.domains.map((d) => ({
      label: d.domain,
      value: d.seconds,
      displayValue: humanize(d.seconds),
    })),
    { emptyText: "No time tracked today." }
  );

  const days = lastNDays(state, 14);
  renderBarChart(
    weekContainer,
    days.map((d) => {
      const dayObj = state.days[d.key];
      const hasSessions = !!(dayObj && dayObj.sessions && dayObj.sessions.length > 0);
      // Today with an in-progress session also yields a timeline (live segment).
      const hasLive = d.key === getDayKey() && !!state.current;
      return {
        label: formatDay(d.date),
        value: d.total,
        displayValue: humanize(d.total),
        id: d.key,
        hasTimeline: hasSessions || hasLive,
      };
    }),
    { emptyText: "No history yet.", onSelect: (key) => showTimeline(key) }
  );

  const top = topDomainsAllTime(state, 10);
  renderBarChart(
    topContainer,
    top.map((d) => ({
      label: d.domain,
      value: d.seconds,
      displayValue: humanize(d.seconds),
    })),
    { emptyText: "No data yet." }
  );
}

render();
