// Pure fuel math. No DOM. Tested by calc.test.js (`npm test`).

export const cost = f => f.litres * f.price;

export const sortFills = fills =>
  [...fills].sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);

// One segment per full fill that has an earlier full fill.
// Partial fills in between add their litres/cost to the next full fill.
export function economy(fills) {
  const out = [];
  let prevFull = null, litres = 0, spent = 0;
  for (const f of sortFills(fills)) {
    if (!prevFull) {
      if (f.full) prevFull = f;
      continue;
    }
    litres += f.litres;
    spent += cost(f);
    if (f.full) {
      const km = f.odo - prevFull.odo;
      out.push({ date: f.date, odo: f.odo, km, litres, kmpl: km / litres, cost: spent });
      prevFull = f; litres = 0; spent = 0;
    }
  }
  return out;
}

// fills = same vehicle's other fills. Returns error message or null.
export function validateFill(fill, fills) {
  if (!(fill.odo > 0)) return 'Enter odometer';
  if (!(fill.litres > 0)) return 'Litres must be greater than 0';
  if (!(fill.price > 0)) return 'Price must be greater than 0';
  const before = fills.filter(f => f.date <= fill.date).map(f => f.odo);
  const after = fills.filter(f => f.date > fill.date).map(f => f.odo);
  if (before.length && fill.odo <= Math.max(...before)) return `Odometer must be greater than ${Math.max(...before)}`;
  if (after.length && fill.odo >= Math.min(...after)) return `Odometer must be less than ${Math.min(...after)}`;
  return null;
}

// Local-time YYYY-MM-DD (Nepal is UTC+5:45, so never toISOString; en-CA locale output isn't guaranteed).
const pad = n => String(n).padStart(2, '0');
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const DAY = 864e5;
const ms = d => Date.parse(d + 'T00:00:00Z');
const days = (a, b) => (ms(b) - ms(a)) / DAY;
const addDays = (d, n) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
const sum = (xs, k) => xs.reduce((t, x) => t + (k ? x[k] : x), 0);

export function monthly(fills) {
  const m = new Map();
  for (const f of sortFills(fills)) {
    const k = f.date.slice(0, 7);
    const r = m.get(k) ?? { month: k, spent: 0, litres: 0 };
    r.spent += cost(f); r.litres += f.litres;
    m.set(k, r);
  }
  return [...m.values()];
}

export function stats(fills, today) {
  const s = sortFills(fills), n = s.length, first = s[0], last = s[n - 1];
  const seg = economy(s), segKm = sum(seg, 'km');
  const months = monthly(s);
  const distance = n > 1 ? last.odo - first.odo : 0;
  return {
    count: n,
    totalSpent: sum(s.map(cost)),
    totalLitres: sum(s, 'litres'),
    distance,
    avgKmpl: seg.length ? segKm / sum(seg, 'litres') : null,
    lastKmpl: seg.length ? seg[seg.length - 1].kmpl : null,
    costPerKm: seg.length && segKm ? sum(seg, 'cost') / segKm : null,
    avgDays: n > 1 ? days(first.date, last.date) / (n - 1) : null,
    avgKm: n > 1 ? distance / (n - 1) : null,
    thisMonth: sum(s.filter(f => f.date.startsWith(today.slice(0, 7))).map(cost)),
    avgMonthly: months.length ? sum(months, 'spent') / months.length : null,
    lastPrice: n ? last.price : null,
    prevPrice: n > 1 ? s[n - 2].price : null,
  };
}

// ponytail: linear average of past gaps; good enough for a personal log.
export function nextFill(fills, today) {
  if (fills.length < 2) return null;
  const st = stats(fills, today), last = sortFills(fills).at(-1);
  const date = addDays(last.date, Math.round(st.avgDays));
  const litres = st.totalLitres / st.count;
  return { date, odo: last.odo + Math.round(st.avgKm), litres, cost: litres * last.price, daysLeft: days(today, date) };
}

export function parseBackup(text) {
  const bad = () => { throw new Error('Invalid backup file'); };
  let d;
  try { d = JSON.parse(text); } catch { bad(); }
  if (!d || !Array.isArray(d.vehicles) || !d.vehicles.length || !Array.isArray(d.fills)) bad();
  const str = x => typeof x === 'string' && x.length > 0;
  if (!d.vehicles.every(v => v && str(v.id) && str(v.name))) bad();
  if (d.current != null && !d.vehicles.some(v => v.id === d.current)) bad();
  const pos = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
  const day = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));
  if (!d.fills.every(f => f && day(f.date) && pos(f.odo) && pos(f.litres) && pos(f.price))) bad();
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  return { vehicles: d.vehicles, fills: d.fills, current: d.current ?? d.vehicles[0].id, settings: obj(d.settings), badges: obj(d.badges) };
}

const fmt = {};
export const npr = (n, decimals = 0) =>
  (fmt[decimals] ??= new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'NPR', minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  })).format(n);

const clamp01 = x => (x > 1 ? 1 : x > 0 ? x : 0); // NaN → 0

// The dashboard signature: days to the next fill, and how far through the usual gap we are.
export function readout(fills, today) {
  const nf = nextFill(fills, today);
  if (!nf) return { figure: '--', note: 'add 2 fills to predict', fraction: 0, overdue: false };
  const d = nf.daysLeft, last = sortFills(fills).at(-1);
  const unit = Math.abs(d) === 1 ? 'day' : 'days';
  if (d < 0) return { figure: `+${-d}`, note: `${unit} overdue`, fraction: 1, overdue: true };
  // share of the predicted gap used; exactly 1 on the predicted day
  const elapsed = days(last.date, today), fraction = elapsed + d > 0 ? clamp01(elapsed / (elapsed + d)) : 1;
  return { figure: String(d), note: d === 0 ? 'fill today' : `${unit} to next fill`, fraction, overdue: false };
}

export function tankBar(fraction, width = 16) {
  const on = Math.round(clamp01(fraction) * width);
  return `[${'|'.repeat(on)}${'.'.repeat(width - on)}]`;
}
