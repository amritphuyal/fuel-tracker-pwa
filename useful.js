// Release 3 (Useful): pure logic. No DOM. Tested by useful.test.js (`npm test`).

// Monthly budget. null unless a positive budget is set, so no block ever reads NaN%.
export function budgetStatus(spent, budget) {
  if (!(budget > 0)) return null;
  return { spent, budget, left: budget - spent, fraction: Math.min(spent / budget, 1), over: spent > budget };
}

// A reminder made before any fill has lastOdo 0.
export function reminderStatus({ everyKm, lastOdo = 0 }, currentOdo) {
  const dueAt = lastOdo + everyKm, left = dueAt - currentOdo;
  return { dueAt, left, overdue: left < 0 };
}

const prevMonth = ym => {
  const [y, m] = ym.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};
const inMonth = (fills, ym) => fills.filter(f => f.date.startsWith(ym));
const litres = fs => fs.reduce((t, f) => t + f.litres, 0);
const avgPrice = fs => fs.reduce((t, f) => t + f.litres * f.price, 0) / litres(fs);

// This month's litres times the change in litre-weighted NPR/L since last month. Positive is extra spend.
export function priceImpact(fills, today) {
  const ym = today.slice(0, 7), now = inMonth(fills, ym), before = inMonth(fills, prevMonth(ym));
  if (!now.length || !before.length) return null;
  return litres(now) * (avgPrice(now) - avgPrice(before));
}
