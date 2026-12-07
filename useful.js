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

// Spreadsheet-safe field: a leading formula character gets a ' so Excel shows text, then RFC 4180 quoting.
const field = v => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(data) {
  const name = new Map(data.vehicles.map(v => [v.id, v.name]));
  const rows = data.fills
    .map(f => ({ f, v: name.get(f.vehicleId) ?? '' }))
    .sort((a, b) => a.v.localeCompare(b.v) || a.f.date.localeCompare(b.f.date) || a.f.odo - b.f.odo)
    .map(({ f, v }) => [v, f.date, f.odo, f.litres, f.price, Math.round(f.litres * f.price * 100) / 100, f.full ? 'yes' : 'no', f.note].map(field).join(','));
  return ['vehicle,date,odo,litres,price,total,full,note', ...rows].join('\n') + '\n';
}
