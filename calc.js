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
