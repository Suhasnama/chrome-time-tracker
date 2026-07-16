import { loadState, todayBreakdown, humanize } from "../src/storage.js";

const listEl = document.getElementById("list");
const totalEl = document.getElementById("total");
const emptyEl = document.getElementById("empty");
const dashBtn = document.getElementById("open-dashboard");

async function render() {
  const state = await loadState();
  const { total, domains } = todayBreakdown(state);
  totalEl.textContent = humanize(total);

  if (domains.length === 0) {
    emptyEl.hidden = false;
    listEl.hidden = true;
    return;
  }

  emptyEl.hidden = true;
  listEl.hidden = false;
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
}

dashBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard/dashboard.html") });
});

render();
