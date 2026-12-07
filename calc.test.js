import { test } from 'node:test';
import assert from 'node:assert/strict';
import { economy, validateFill, stats, nextFill, monthly, parseBackup, npr, isoDate, readout, tankBar } from './calc.js';

const F = [
  { id:'a', vehicleId:'v1', date:'2026-01-01', odo:1000, litres:5, price:170, full:true  },
  { id:'b', vehicleId:'v1', date:'2026-01-08', odo:1150, litres:2, price:172, full:false },
  { id:'c', vehicleId:'v1', date:'2026-01-15', odo:1300, litres:4, price:175, full:true  },
  { id:'d', vehicleId:'v1', date:'2026-01-29', odo:1600, litres:5, price:175, full:true  },
];

test('economy rolls partial litres into next full', () => {
  assert.deepEqual(economy(F), [
    { date:'2026-01-15', odo:1300, km:300, litres:6, kmpl:50, cost:1044 },
    { date:'2026-01-29', odo:1600, km:300, litres:5, kmpl:60, cost:875 },
  ]);
});
test('economy ignores partials before first full', () => {
  const g = [{ ...F[1], date:'2025-12-30', odo:900 }, ...F];
  assert.equal(economy(g).length, 2);
  assert.equal(economy(g)[0].litres, 6);
});
test('economy empty / single full → []', () => {
  assert.deepEqual(economy([]), []);
  assert.deepEqual(economy([F[0]]), []);
});
const base = { id:'x', vehicleId:'v1', litres:3, price:175, full:true };
test('validate rejects odo <= previous', () => {
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1600 }, F), 'Odometer must be greater than 1600');
});
test('validate accepts back-dated between neighbours', () => {
  assert.equal(validateFill({ ...base, date:'2026-01-10', odo:1200 }, F), null);
});
test('validate rejects back-dated above next', () => {
  assert.equal(validateFill({ ...base, date:'2026-01-10', odo:1350 }, F), 'Odometer must be less than 1300');
});
test('validate rejects bad numbers', () => {
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:NaN }, F), 'Enter odometer');
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1700, litres:0 }, F), 'Litres must be greater than 0');
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1700, price:0 }, F), 'Price must be greater than 0');
});

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≉ ${b}`);
test('stats on fixture', () => {
  const s = stats(F, '2026-01-31');
  assert.equal(s.count, 4); assert.equal(s.totalSpent, 2769); assert.equal(s.totalLitres, 16);
  assert.equal(s.distance, 600); near(s.avgKmpl, 54.545); assert.equal(s.lastKmpl, 60);
  near(s.costPerKm, 3.198); near(s.avgDays, 9.333); assert.equal(s.avgKm, 200);
  assert.equal(s.thisMonth, 2769); assert.equal(s.avgMonthly, 2769);
  assert.equal(s.lastPrice, 175); assert.equal(s.prevPrice, 175);
});
test('stats empty and single fill are null-safe', () => {
  for (const s of [stats([], '2026-01-31'), stats([F[0]], '2026-01-31')]) {
    for (const k of ['avgKmpl','lastKmpl','costPerKm','avgDays','avgKm'])
      assert.equal(s[k], null, k);
    assert.ok(Object.values(s).every(v => v === null || Number.isFinite(v)));
  }
});
test('nextFill on fixture', () => {
  assert.deepEqual(nextFill(F, '2026-01-31'),
    { date:'2026-02-07', odo:1800, litres:4, cost:700, daysLeft:7 });
});
test('nextFill null under 2 fills; same-day fills no divide-by-zero', () => {
  assert.equal(nextFill([F[0]], '2026-01-31'), null);
  const same = [F[0], { ...F[2], date:'2026-01-01' }];
  assert.equal(nextFill(same, '2026-01-03').daysLeft, -2);
});
test('monthly groups by YYYY-MM', () => {
  const g = [...F, { ...F[3], id:'e', date:'2026-02-10', odo:1900, litres:4, price:180 }];
  assert.deepEqual(monthly(g), [
    { month:'2026-01', spent:2769, litres:16 }, { month:'2026-02', spent:720, litres:4 },
  ]);
});
test('parseBackup rejects bad input', () => {
  for (const t of ['not json', '{}', '{"vehicles":[],"fills":[{"odo":"x"}]}'])
    assert.throws(() => parseBackup(t), /Invalid backup file/);
  const ok = parseBackup(JSON.stringify({ vehicles:[{id:'v1',name:'Bike'}], fills:F }));
  assert.equal(ok.current, 'v1');
});
test('npr formats lakh grouping', () => {
  assert.equal(npr(1234567).replace(/\s/g, ' '), 'NPR 12,34,567'); // Intl may emit NBSP
});
test('parseBackup rejects bad dates, vehicles, current and amounts', () => {
  const v = [{ id:'v1', name:'Bike' }];
  const bad = [
    { vehicles: v, fills: [{ ...F[0], date: '2026/01/05' }] },
    { vehicles: [null], fills: [] },
    { vehicles: [{ id: 'v1' }], fills: [] },
    { vehicles: v, fills: [], current: 'nope' },
    { vehicles: v, fills: [{ ...F[0], litres: 0 }] },
  ];
  for (const d of bad) assert.throws(() => parseBackup(JSON.stringify(d)), /Invalid backup file/, JSON.stringify(d));
});
test('isoDate gives local YYYY-MM-DD', () => {
  assert.equal(isoDate(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});
test('readout counts down to next fill', () => {
  const r = readout(F, '2026-01-31');
  assert.equal(r.figure, '7'); assert.equal(r.note, 'days to next fill'); assert.equal(r.overdue, false);
  near(r.fraction, 2 / 9); // 2 days in, 7 to go
});
test('readout on the day and overdue', () => {
  assert.equal(readout(F, '2026-02-07').figure, '0');
  assert.equal(readout(F, '2026-02-07').note, 'fill today');
  assert.deepEqual(readout(F, '2026-02-10'), { figure: '+3', note: 'days overdue', fraction: 1, overdue: true });
});
test('readout under 2 fills', () => {
  assert.deepEqual(readout([F[0]], '2026-01-31'), { figure: '--', note: 'add 2 fills to predict', fraction: 0, overdue: false });
});
test('tankBar draws and clamps', () => {
  assert.equal(tankBar(2 / 9.333), '[|||.............]');
  assert.equal(tankBar(1.5), '[' + '|'.repeat(16) + ']');
  assert.equal(tankBar(NaN), '[' + '.'.repeat(16) + ']');
});
test('parseBackup passes settings and badges through', () => {
  const v = [{ id: 'v1', name: 'Bike' }];
  const full = parseBackup(JSON.stringify({ vehicles: v, fills: F, settings: { momoPrice: 200 }, badges: { v1: [{ id: 'first-fill', date: '2026-01-01' }] } }));
  assert.deepEqual(full.settings, { momoPrice: 200 });
  assert.equal(full.badges.v1[0].id, 'first-fill');
  const old = parseBackup(JSON.stringify({ vehicles: v, fills: F }));
  assert.deepEqual([old.settings, old.badges], [{}, {}]);
  assert.deepEqual(parseBackup(JSON.stringify({ vehicles: v, fills: F, settings: [1] })).settings, {});
});
test('readout says day for one', () => {
  assert.equal(readout(F, '2026-02-06').note, 'day to next fill');
  assert.equal(readout(F, '2026-02-08').note, 'day overdue');
});
test('readout tank is full on the predicted day', () => {
  assert.equal(readout(F, '2026-02-07').fraction, 1);
  assert.equal(tankBar(readout(F, '2026-02-07').fraction), '[' + '|'.repeat(16) + ']');
});
