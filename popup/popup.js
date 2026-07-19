import { loadState, todayBreakdown, humanize } from "../src/storage.js";
import { renderPie } from "./pie.js";

const listEl = document.getElementById("list");
const pieEl = document.getElementById("pie-container");
const totalEl = document.getElementById("total");
const emptyEl = document.getElementById("empty");
const dashBtn = document.getElementById("open-dashboard");
const viewListBtn = document.getElementById("view-list");
const viewPieBtn = document.getElementById("view-pie");

// Persist the chosen view across popup opens.
let view = localStorage.getItem("tt_view") === "pie" ? "pie" : "list";

function applyViewClasses() {
  viewListBtn.classList.toggle("active", view === "list");
  viewPieBtn.classList.toggle("active", view === "pie");
}

async function renderView() {
  const state = await loadState();
  const { total, domains } = todayBreakdown(state);
  totalEl.textContent = humanize(total);

  if (domains.length === 0) {
    emptyEl.hidden = false;
    listEl.hidden = true;
    pieEl.hidden = true;
    return;
  }
  emptyEl.hidden = true;

  if (view === "list") {
    listEl.hidden = false;
    pieEl.hidden = true;
    listEl.replaceChildren();
    for (const { domain, seconds } of domains) {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "domain";
      name.textContent = domain;
      const time = document.createElement("span");
      time.className = "time";
      time.textContent = humanize(seconds);
      li.append(name, time);
      listEl.append(li);
    }
  } else {
    listEl.hidden = true;
    pieEl.hidden = false;
    renderPie(
      pieEl,
      domains.map((d) => ({
        label: d.domain,
        value: d.seconds,
        displayValue: humanize(d.seconds),
      })),
      { center: humanize(total) }
    );
  }
}

function setView(next) {
  view = next;
  localStorage.setItem("tt_view", next);
  applyViewClasses();
  renderView();
}

viewListBtn.addEventListener("click", () => setView("list"));
viewPieBtn.addEventListener("click", () => setView("pie"));

dashBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard/dashboard.html") });
});

applyViewClasses();
renderView();
