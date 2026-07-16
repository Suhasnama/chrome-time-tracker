// Minimal dependency-free SVG bar-chart renderer.
// data: [{ label: string, value: number, displayValue?: string, color?: string }]
// options: { width, labelW, valueW, barH, gap, emptyText }

export function renderBarChart(container, data, options = {}) {
  container.replaceChildren();

  if (!data || data.length === 0) {
    const p = document.createElement("p");
    p.className = "chart-empty";
    p.textContent = options.emptyText || "No data.";
    container.append(p);
    return;
  }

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

    svg.append(label, rect, val);
  });

  container.append(svg);
}
