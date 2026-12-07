// Tiny single-series SVG charts. Colors come from CSS vars so dark mode just works.
// Each mark gets an invisible full-height tap target with data-tip (read by app.js).
const W = 320, H = 140, L = 60, R = 10, T = 12, B = 22;
const PW = W - L - R, PH = H - T - B, BASE = T + PH;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const svg = inner => `<svg viewBox="0 0 ${W} ${H}" role="img">${inner}</svg>`;
const text = (x, y, s, anchor = 'start') => `<text class="ax" x="${x}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
const grid = (y, label) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/>${text(L - 6, y + 3, label, 'end')}`;
const hit = (x, w, tip) => `<rect class="hit" x="${x}" y="${T}" width="${w}" height="${PH}" data-tip="${esc(tip)}"/>`;

export function lineChart(values, fmt, labels = values.map((_, i) => `#${i + 1}`)) {
  const n = values.length;
  if (n < 2) return '';
  let lo = Math.min(...values), hi = Math.max(...values);
  if (hi === lo) { lo -= 1; hi += 1; }
  const step = PW / (n - 1);
  const x = i => L + i * step;
  const y = v => T + ((hi - v) / (hi - lo)) * PH;
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const lx = x(n - 1), ly = y(values[n - 1]);
  return svg(
    grid(T, fmt(hi)) + grid(BASE, fmt(lo)) +
    `<polyline class="line" points="${pts}"/>` +
    `<circle class="dot" cx="${lx}" cy="${ly}" r="4"/>` +
    text(L, H - 6, labels[0]) + text(W - R, H - 6, labels[n - 1], 'end') +
    values.map((v, i) => hit(x(i) - step / 2, step, `${labels[i]}: ${fmt(v)}`)).join('')
  );
}

export function barChart(items, fmt) {
  const n = items.length;
  if (!n) return '';
  const hi = Math.max(...items.map(d => d.value)) || 1;
  const slot = PW / n, bw = Math.min(slot - 2, 36);
  const bars = items.map((d, i) => {
    const h = (d.value / hi) * PH, x = L + i * slot + (slot - bw) / 2, y = BASE - h;
    const r = Math.min(4, bw / 2, h);
    // rounded data-end on top, square on the baseline
    const path = h > 0
      ? `<path class="bar" d="M${x},${BASE}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${BASE}Z"/>`
      : '';
    return path + hit(L + i * slot, slot, `${d.label}: ${fmt(d.value)}`);
  });
  return svg(
    grid(T, fmt(hi)) + grid(BASE, fmt(0)) +
    text(L, H - 6, items[0].label) + (n > 1 ? text(W - R, H - 6, items[n - 1].label, 'end') : '') +
    bars.join('')
  );
}
