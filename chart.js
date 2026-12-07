// Tiny single-series SVG charts. Colors come from CSS vars so dark mode just works.
// Each mark gets an invisible full-height tap target with data-tip (read by app.js).
const W = 320, H = 140, L = 60, R = 10, T = 12, B = 22;
const PW = W - L - R, PH = H - T - B, BASE = T + PH;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const svg = (inner, label) => `<svg viewBox="0 0 ${W} ${H}" role="img"${label ? ` aria-label="${esc(label)}"` : ''}>${inner}</svg>`;
const text = (x, y, s, anchor = 'start') => `<text class="ax" x="${x}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
const grid = (y, label) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/>${text(L - 6, y + 3, label, 'end')}`;
const hit = (x, w, tip) => `<rect class="hit" x="${x}" y="${T}" width="${w}" height="${PH}" data-tip="${esc(tip)}"/>`;

export function lineChart(values, fmt, labels = values.map((_, i) => `#${i + 1}`), { title = '', unit = '' } = {}) {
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
    grid(T, unit ? `${fmt(hi)} ${unit}` : fmt(hi)) + grid(BASE, fmt(lo)) +
    `<polyline class="line" points="${pts}"/>` +
    `<circle class="dot" cx="${lx}" cy="${ly}" r="4"/>` +
    // a ground-coloured cover that scales away to the right: the line draws in with transform only
    `<rect class="wipe" x="${L - 2}" y="${T - 6}" width="${PW + 12}" height="${PH + 8}"/>` +
    text(L, H - 6, labels[0]) + text(W - R, H - 6, labels[n - 1], 'end') +
    values.map((v, i) => hit(x(i) - step / 2, step, `${labels[i]}: ${fmt(v)}`)).join(''),
    title && `${title}, ${fmt(values[0])} on ${labels[0]} to ${fmt(values[n - 1])} on ${labels[n - 1]}, high ${fmt(Math.max(...values))}`
  );
}

export function barChart(items, fmt, { title = '' } = {}) {
  const n = items.length;
  if (!n) return '';
  const hi = Math.max(...items.map(d => d.value)) || 1;
  const slot = PW / n, bw = Math.min(slot - 2, 36);
  const bars = items.map((d, i) => {
    const h = (d.value / hi) * PH, x = L + i * slot + (slot - bw) / 2, y = BASE - h;
    // square data-ends: the theme keeps radius 0 everywhere
    const path = h > 0 ? `<rect class="bar" x="${x}" y="${y}" width="${bw}" height="${h}"/>` : '';
    return path + hit(L + i * slot, slot, `${d.label}: ${fmt(d.value)}`);
  });
  return svg(
    grid(T, fmt(hi)) + grid(BASE, fmt(0)) +
    text(L, H - 6, items[0].label) + (n > 1 ? text(W - R, H - 6, items[n - 1].label, 'end') : '') +
    bars.join(''),
    title && `${title}, ${items.map(d => `${d.label} ${fmt(d.value)}`).join(', ')}`
  );
}

// Mileage dial: a 240° hairline arc, ticks every 30°, needle at this fill vs the average.
// ±50% of average maps to ±120°. The needle turns via CSS (--angle) so it can sweep.
export function dial(value, avg) {
  if (value == null || avg == null || !(avg > 0)) return '';
  const ratio = Math.max(-1, Math.min(1, (value / avg - 1) / 0.5));
  const angle = Math.round(ratio * 1200) / 10;
  const cx = 100, cy = 90, r = 70;
  const pt = (deg, rr) => {
    const t = (deg * Math.PI) / 180;
    return [(cx + rr * Math.sin(t)).toFixed(1), (cy - rr * Math.cos(t)).toFixed(1)];
  };
  const [x0, y0] = pt(-120, r), [x1, y1] = pt(120, r);
  const ticks = [];
  for (let d = -120; d <= 120; d += 30) {
    const [a, b] = pt(d, r), [c, e] = pt(d, d === 0 ? r - 14 : r - 8);
    ticks.push(`<line class="${d === 0 ? 'tick avg' : 'tick'}" x1="${a}" y1="${b}" x2="${c}" y2="${e}"/>`);
  }
  return `<svg class="dial" viewBox="0 0 200 135" role="img" aria-label="${esc(`${value.toFixed(1)} km/L against average ${avg.toFixed(1)}`)}" data-angle="${angle}">` +
    `<path class="arc" d="M${x0},${y0}A${r},${r} 0 1 1 ${x1},${y1}"/>${ticks.join('')}` +
    `<line class="needle" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - r + 18}" style="--angle:${angle}deg"/>` +
    `<rect class="hub" x="${cx - 4}" y="${cy - 4}" width="8" height="8"/></svg>`;
}
