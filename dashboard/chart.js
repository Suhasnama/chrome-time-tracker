// Minimal dependency-free SVG bar-chart renderer.
// data: [{ label: string, value: number, displayValue?: string, color?: string, id?: any }]
// options: { width, labelW, valueW, barH, gap, emptyText, onSelect? }
//   onSelect(id) — when provided, bars become clickable rows (cursor pointer,
//   hover highlight) and each row gains a clock icon on the right signalling
//   that clicking drills into that item's timeline. Each row's rect+label+icon
//   calls onSelect(d.id) on click. `id` defaults to the item's index when omitted.

// Small clock glyph (ring + two hands) used to signal that a row is clickable
// into a timeline. Stroke colour comes from CSS (.click-icon) so it can react
// to hover; we only set geometry + shared stroke attributes here.
function buildClockIcon(NS, cx, cy, r) {
  const els = [];
  const ring = document.createElementNS(NS, "circle");
  ring.setAttribute("cx", cx);
  ring.setAttribute("cy", cy);
  ring.setAttribute("r", r);
  ring.setAttribute("fill", "none");
  ring.setAttribute("class", "click-icon");
  els.push(ring);

  const hour = document.createElementNS(NS, "line");
  hour.setAttribute("x1", cx);
  hour.setAttribute("y1", cy);
  hour.setAttribute("x2", cx);
  hour.setAttribute("y2", cy - r * 0.55);
  hour.setAttribute("class", "click-icon");
  els.push(hour);

  const ang = (60 * Math.PI) / 180; // minute hand points up-and-right (~2 o'clock)
  const minute = document.createElementNS(NS, "line");
  minute.setAttribute("x1", cx);
  minute.setAttribute("y1", cy);
  minute.setAttribute("x2", cx + Math.sin(ang) * r * 0.78);
  minute.setAttribute("y2", cy - Math.cos(ang) * r * 0.78);
  minute.setAttribute("class", "click-icon");
  els.push(minute);

  for (const el of els) {
    el.setAttribute("stroke-width", 1.5);
    el.setAttribute("stroke-linecap", "round");
  }
  return els;
}

export function renderBarChart(container, data, options = {}) {  container.replaceChildren();

  if (!data || data.length === 0) {
    const p = document.createElement("p");
    p.className = "chart-empty";
    p.textContent = options.emptyText || "No data.";
    container.append(p);
    return;
  }

  const onSelect = typeof options.onSelect === "function" ? options.onSelect : null;

  const width = options.width || 680;
  const labelW = options.labelW || 150;
  const valueW = options.valueW || 80;
  const barH = options.barH || 22;
  const gap = options.gap || 10;
  const chartW = width - labelW - valueW;
  const max = Math.max(...data.map((d) => d.value), 1);
  const height = data.length * (barH + gap);

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  svg.setAttribute("class", "bar-chart");

  data.forEach((d, i) => {
    const y = i * (barH + gap);
    const w = Math.max(1, (d.value / max) * chartW);
    const id = d.id != null ? d.id : i;

    const label = document.createElementNS(NS, "text");
    label.setAttribute("x", 0);
    label.setAttribute("y", y + barH / 2 + 4);
    label.setAttribute("class", "bar-label");
    label.textContent = d.label;

    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("x", labelW);
    rect.setAttribute("y", y);
    rect.setAttribute("width", w);
    rect.setAttribute("height", barH);
    rect.setAttribute("rx", 3);
    rect.setAttribute("fill", d.color || "#3b82f6");
    rect.setAttribute("class", "bar-rect");

    const val = document.createElementNS(NS, "text");
    val.setAttribute("y", y + barH / 2 + 4);
    val.setAttribute("class", "bar-value");
    val.textContent = d.displayValue != null ? d.displayValue : String(d.value);

    // A row is interactive (clock icon + click) only when onSelect is set AND
    // this item actually has timeline data; otherwise it's a static bar.
    const clickable = !!onSelect && d.hasTimeline !== false;

    if (clickable) {
      // Right-align the value so it clears the clock icon column on the right.
      val.setAttribute("text-anchor", "end");
      val.setAttribute("x", width - 34);

      const row = document.createElementNS(NS, "g");
      row.setAttribute("class", "clickable-row");
      row.style.cursor = "pointer";
      row.addEventListener("click", () => onSelect(id));

      const tip = document.createElementNS(NS, "title");
      tip.textContent = `View timeline for ${d.label}`;
      row.append(tip, label, rect, val, ...buildClockIcon(NS, width - 22, y + barH / 2, barH / 2 - 2));

      // Transparent hit area so the small icon is easy to click.
      const hit = document.createElementNS(NS, "circle");
      hit.setAttribute("cx", width - 22);
      hit.setAttribute("cy", y + barH / 2);
      hit.setAttribute("r", barH / 2);
      hit.setAttribute("fill", "transparent");
      hit.style.cursor = "pointer";
      hit.addEventListener("click", () => onSelect(id));
      row.append(hit);

      svg.append(row);
    } else {
      val.setAttribute("x", labelW + w + 6);
      svg.append(label, rect, val);
    }
  });

  container.append(svg);
}
