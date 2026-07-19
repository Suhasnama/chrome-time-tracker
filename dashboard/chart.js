// Minimal dependency-free SVG bar-chart renderer.
// data: [{ label: string, value: number, displayValue?: string, color?: string, id?: any }]
// options: { width, labelW, valueW, barH, gap, emptyText, onSelect? }
//   onSelect(id) — when provided, bars become clickable (cursor pointer) and
//   each bar's rect+label calls onSelect(d.id) on click. `id` defaults to the
//   item's index when omitted.

export function renderBarChart(container, data, options = {}) {
  container.replaceChildren();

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
  if (onSelect) svg.style.cursor = "pointer";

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

    const val = document.createElementNS(NS, "text");
    val.setAttribute("x", labelW + w + 6);
    val.setAttribute("y", y + barH / 2 + 4);
    val.setAttribute("class", "bar-value");
    val.textContent = d.displayValue != null ? d.displayValue : String(d.value);

    if (onSelect) {
      const handler = () => onSelect(id);
      rect.style.cursor = "pointer";
      rect.addEventListener("click", handler);
      label.style.cursor = "pointer";
      label.addEventListener("click", handler);
    }

    svg.append(label, rect, val);
  });

  container.append(svg);
}
