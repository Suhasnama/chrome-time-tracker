// Hand-rolled SVG donut chart + legend. No dependencies.
// data: [{ label: string, value: number, displayValue?: string, color?: string }]
// options: { center?: string, emptyText?: string }

const PALETTE = [
  "#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

function colorFor(label, sortedLabels) {
  const idx = sortedLabels.indexOf(label);
  return PALETTE[(idx < 0 ? 0 : idx) % PALETTE.length];
}

export function renderPie(container, data, options = {}) {
  container.replaceChildren();

  const total = data.reduce((s, d) => s + (d.value || 0), 0);
  if (total <= 0 || data.length === 0) {
    const p = document.createElement("p");
    p.className = "chart-empty";
    p.textContent = options.emptyText || "No data.";
    container.append(p);
    return;
  }

  const sorted = [...new Set(data.map((d) => d.label))].sort();
  const size = 160;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const cy = size / 2;

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("class", "pie-svg");

  // Track (background ring)
  const track = document.createElementNS(NS, "circle");
  track.setAttribute("cx", cx);
  track.setAttribute("cy", cy);
  track.setAttribute("r", r);
  track.setAttribute("fill", "none");
  track.setAttribute("stroke", "#eef1f4");
  track.setAttribute("stroke-width", stroke);
  svg.append(track);

  let offset = 0;
  for (const d of data) {
    const frac = d.value / total;
    const len = frac * c;
    const color = d.color || colorFor(d.label, sorted);
    const seg = document.createElementNS(NS, "circle");
    seg.setAttribute("cx", cx);
    seg.setAttribute("cy", cy);
    seg.setAttribute("r", r);
    seg.setAttribute("fill", "none");
    seg.setAttribute("stroke", color);
    seg.setAttribute("stroke-width", stroke);
    seg.setAttribute("stroke-dasharray", `${len} ${c - len}`);
    seg.setAttribute("stroke-dashoffset", `${-offset}`);
    seg.setAttribute("transform", `rotate(-90 ${cx} ${cy})`);
    seg.setAttribute("class", "pie-seg");
    seg.title = `${d.label} · ${d.displayValue != null ? d.displayValue : d.value}`;
    svg.append(seg);
    offset += len;
  }

  // Center label (total)
  const center = document.createElementNS(NS, "text");
  center.setAttribute("x", cx);
  center.setAttribute("y", cy);
  center.setAttribute("text-anchor", "middle");
  center.setAttribute("dominant-baseline", "central");
  center.setAttribute("class", "pie-center");
  center.textContent = options.center != null ? options.center : String(total);
  svg.append(center);

  container.append(svg);

  // Legend
  const legend = document.createElement("div");
  legend.className = "pie-legend";
  for (const d of data) {
    const color = d.color || colorFor(d.label, sorted);
    const chip = document.createElement("span");
    chip.className = "legend-chip";
    const dot = document.createElement("span");
    dot.className = "legend-dot";
    dot.style.background = color;
    const txt = document.createElement("span");
    txt.textContent = `${d.label} · ${d.displayValue != null ? d.displayValue : d.value}`;
    chip.append(dot, txt);
    legend.append(chip);
  }
  container.append(legend);
}
