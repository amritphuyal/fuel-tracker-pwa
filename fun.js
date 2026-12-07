// Release 2 (fun): pure logic. No DOM. Tested by fun.test.js (`npm test`).
import { economy, monthly, sortFills } from './calc.js';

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
