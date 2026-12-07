// Release 2 (fun): pure logic. No DOM. Tested by fun.test.js (`npm test`).
import { economy, monthly, sortFills, stats } from './calc.js';

const DAY = 864e5;
const ms = d => Date.parse(d + 'T00:00:00Z');
// the first of the best by `better`, so ties go to the earliest date (input is date-sorted)
const pick = (xs, better) => xs.reduce((a, x) => (a == null || better(x, a) ? x : a), null);

export function records(fills) {
  const s = sortFills(fills), seg = economy(s);
  const gaps = s.slice(1).map((f, i) => ({ value: (ms(f.date) - ms(s[i].date)) / DAY, date: f.date }));
  const prices = s.map(f => ({ value: f.price, date: f.date }));
  const kmpl = seg.map(x => ({ value: x.kmpl, date: x.date }));
  const months = monthly(s).map(m => ({ value: m.spent, month: m.month }));
  return {
    bestKmpl: pick(kmpl, (x, a) => x.value > a.value),
    worstKmpl: pick(kmpl, (x, a) => x.value < a.value),
    cheapest: pick(prices, (x, a) => x.value < a.value),
    priciest: pick(prices, (x, a) => x.value > a.value),
    longestGap: pick(gaps, (x, a) => x.value > a.value),
    biggestMonth: pick(months, (x, a) => x.value > a.value),
  };
}

// A grade for every full fill that closes a segment: its km/L against the vehicle's overall average.
export function grades(fills) {
  const seg = economy(fills), avg = stats(fills, '0000-00-00').avgKmpl;
  const out = {};
  for (const x of seg) {
    const id = fills.find(f => f.full && f.date === x.date && f.odo === x.odo)?.id;
    const r = x.kmpl / avg;
    if (id != null) out[id] = r >= 1.1 ? 'A' : r >= 1 ? 'B' : r >= 0.9 ? 'C' : r >= 0.8 ? 'D' : 'F';
  }
  return out;
}

export const BADGES = [
  { id: 'first-fill', label: 'First fill' },
  { id: 'first-mileage', label: 'First mileage' },
  { id: 'km-1000', label: '1,000 km club' },
  { id: 'km-5000', label: '5,000 km club' },
  { id: 'km-10000', label: '10,000 km club' },
  { id: 'best-mileage', label: 'New best mileage' },
  { id: 'fills-10', label: '10 fills' },
  { id: 'fills-50', label: '50 fills' },
  { id: 'streak-3', label: 'Three full in a row' },
];

export function earnedBadges(fills) {
  const s = sortFills(fills), seg = economy(s), when = {};
  if (s.length) when['first-fill'] = s[0].date;
  if (seg.length) when['first-mileage'] = seg[0].date;
  for (const n of [1000, 5000, 10000]) {
    const f = s.find(f => f.odo - s[0].odo >= n);
    if (f) when[`km-${n}`] = f.date;
  }
  if (seg.length > 1) {
    let best = seg[0].kmpl, date = null;
    for (const x of seg.slice(1)) if (x.kmpl > best) { best = x.kmpl; date = x.date; }
    if (date) when['best-mileage'] = date;
  }
  for (const n of [10, 50]) if (s.length >= n) when[`fills-${n}`] = s[n - 1].date;
  for (let i = 0, run = 0; i < s.length; i++) {
    run = s[i].full ? run + 1 : 0;
    if (run === 3) { when['streak-3'] = s[i].date; break; }
  }
  return BADGES.filter(b => when[b.id]).map(b => ({ id: b.id, date: when[b.id] }));
}

export function streak(fills) {
  let n = 0;
  for (const f of sortFills(fills).reverse()) { if (!f.full) break; n++; }
  return n;
}

const MOMO_DEFAULT = 150, TRIP_KM = 200; // Kathmandu to Pokhara
export function comparisons({ thisMonth, distance }, momoPrice) {
  const price = momoPrice > 0 ? momoPrice : MOMO_DEFAULT;
  return { momo: Math.floor(thisMonth / price), trips: Math.round((distance / TRIP_KM) * 10) / 10 };
}

export function yearReview(fills, year) {
  const s = sortFills(fills), mine = s.filter(f => f.date.startsWith(year));
  if (!mine.length) return null;
  const before = s.filter(f => f.date < year).at(-1);
  const sum = k => mine.reduce((t, f) => t + (k === 'spent' ? f.litres * f.price : f[k]), 0);
  const month = monthly(mine).reduce((a, m) => (a == null || m.spent > a.spent ? m : a), null);
  const kmpl = economy(s).filter(x => x.date.startsWith(year)).map(x => x.kmpl);
  return {
    year,
    distance: mine.at(-1).odo - (before ?? mine[0]).odo,
    spent: sum('spent'), litres: sum('litres'), count: mine.length,
    bestMonth: { month: month.month, spent: month.spent },
    bestKmpl: kmpl.length ? Math.max(...kmpl) : null,
    badges: earnedBadges(s).filter(b => b.date.startsWith(year)),
  };
}
