import {
  loadState,
  todayBreakdown,
  lastNDays,
  topDomainsAllTime,
  humanize,
} from "../src/storage.js";
import { renderBarChart } from "./chart.js";

const todayContainer = document.getElementById("today-chart");
const weekContainer = document.getElementById("week-chart");
const topContainer = document.getElementById("top-chart");
const totalTodayEl = document.getElementById("total-today");

function formatDay(date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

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
    days.map((d) => ({
      label: formatDay(d.date),
      value: d.total,
      displayValue: humanize(d.total),
    })),
    { emptyText: "No history yet." }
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
