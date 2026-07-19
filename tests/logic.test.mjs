// Logic tests for the shared storage/aggregation module.
// Run with: node tests/logic.test.mjs
// (storage.js only touches chrome.* inside loadState/saveState, which we don't call here.)
import { getDomain, getDayKey, humanize, flushCurrent, startSession, todayBreakdown, lastNDays, topDomainsAllTime, getSessionsForDay, defaultState } from "../src/storage.js";

let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; }
  else { fail++; console.log(`FAIL ${name}\n  got : ${g}\n  want: ${w}`); }
}

// getDomain
eq("domain http", getDomain("https://github.com/foo?x=1"), "github.com");
eq("domain chrome", getDomain("chrome://extensions"), null);
eq("domain about", getDomain("about:blank"), null);
eq("domain file", getDomain("file:///tmp/x"), null);
eq("domain null", getDomain(undefined), null);

// humanize
eq("humanize 0", humanize(0), "0s");
eq("humanize 65", humanize(65), "1m 5s");
eq("humanize 3661", humanize(3661), "1h 1m");
eq("humanize 7200", humanize(7200), "2h 0m");

// flush accounting
const s = defaultState();
startSession(s, "github.com", 1000000);
flushCurrent(s, 1000000 + 5000);
eq("flush total", s.days[getDayKey(new Date(1000000))].total, 5);
eq("flush domain", s.days[getDayKey(new Date(1000000))].domains["github.com"], 5);
eq("flush clears current", s.current, null);

const s2 = defaultState();
startSession(s2, "x.com", 2000000);
flushCurrent(s2, 1999000);
eq("neg flush total", Object.keys(s2.days).length, 0);
eq("neg flush clear", s2.current, null);

const s3 = defaultState();
startSession(s3, "a.com", 1000); flushCurrent(s3, 4000);
startSession(s3, "a.com", 5000); flushCurrent(s3, 7000);
startSession(s3, "b.com", 8000); flushCurrent(s3, 9000);
eq("accum a", s3.days[getDayKey(new Date(1000))].domains["a.com"], 5);
eq("accum b", s3.days[getDayKey(new Date(1000))].domains["b.com"], 1);
eq("accum total", s3.days[getDayKey(new Date(1000))].total, 6);

// sessions recorded by flushCurrent
const s7 = defaultState();
startSession(s7, "github.com", 1000000);
flushCurrent(s7, 1000000 + 5000);
eq(
  "session pushed",
  getSessionsForDay(s7, getDayKey(new Date(1000000))),
  [{ domain: "github.com", start: 1000000, end: 1005000 }]
);

const s8 = defaultState();
startSession(s8, "a.com", 1000); flushCurrent(s8, 4000);
startSession(s8, "b.com", 5000); flushCurrent(s8, 9000);
eq("sessions accumulate", getSessionsForDay(s8, getDayKey(new Date(1000))).length, 2);

const sNegDay = getDayKey(new Date(2000000));
const s9 = defaultState();
startSession(s9, "x.com", 2000000);
flushCurrent(s9, 1999000); // negative elapsed -> no push, no day
eq("session neg no push", getSessionsForDay(s9, sNegDay).length, 0);

eq("getSessionsForDay missing", getSessionsForDay(s8, "2099-01-01"), []);

// todayBreakdown
const s4 = defaultState();
s4.days["2026-01-01"] = { domains: { "b.com": 10, "a.com": 30 }, total: 40 };
const tb = todayBreakdown(s4, new Date("2026-01-01T12:00:00"));
eq("today order", tb.domains.map((d) => d.domain), ["a.com", "b.com"]);
eq("today total", tb.total, 40);
eq("today empty", todayBreakdown(s4, new Date("2026-02-02T12:00:00")), { total: 0, domains: [] });

// lastNDays
const s5 = defaultState();
s5.days["2026-01-01"] = { domains: {}, total: 100 };
const nd = lastNDays(s5, 14, new Date("2026-01-14T12:00:00"));
eq("lastN length", nd.length, 14);
eq("lastN known", nd.some((d) => d.key === "2026-01-01" && d.total === 100), true);
eq("lastN zeros", nd.filter((d) => d.total === 0).length, 13);

// topDomainsAllTime
const s6 = defaultState();
s6.days["2026-01-01"] = { domains: { "a.com": 10 }, total: 10 };
s6.days["2026-01-02"] = { domains: { "a.com": 5, "b.com": 20 }, total: 25 };
const top = topDomainsAllTime(s6, 10);
eq("top a", top.find((d) => d.domain === "a.com").seconds, 15);
eq("top b", top.find((d) => d.domain === "b.com").seconds, 20);
eq("top order", top.map((d) => d.domain), ["b.com", "a.com"]);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
