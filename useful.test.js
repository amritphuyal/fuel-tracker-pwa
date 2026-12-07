import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetStatus, reminderStatus, priceImpact, toCSV } from './useful.js';

const F = [
  { id:'a', vehicleId:'v1', date:'2026-01-01', odo:1000, litres:5, price:170, full:true  },
  { id:'b', vehicleId:'v1', date:'2026-01-08', odo:1150, litres:2, price:172, full:false },
  { id:'c', vehicleId:'v1', date:'2026-01-15', odo:1300, litres:4, price:175, full:true  },
  { id:'d', vehicleId:'v1', date:'2026-01-29', odo:1600, litres:5, price:175, full:true  },
];
const G = [...F, { id:'e', vehicleId:'v1', date:'2026-02-10', odo:1900, litres:4, price:180, full:true }];

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≉ ${b}`);
test('budgetStatus under and over', () => {
  const u = budgetStatus(2769, 3000);
  assert.deepEqual({ ...u, fraction: +u.fraction.toFixed(3) }, { spent:2769, budget:3000, left:231, fraction:0.923, over:false });
  assert.deepEqual(budgetStatus(3489, 3000), { spent:3489, budget:3000, left:-489, fraction:1, over:true });
});
test('budgetStatus no budget', () => {
  assert.equal(budgetStatus(100, 0), null); assert.equal(budgetStatus(100), null);
});
test('reminderStatus', () => {
  assert.deepEqual(reminderStatus({ everyKm:2000, lastOdo:1000 }, 1600), { dueAt:3000, left:1400, overdue:false });
  assert.deepEqual(reminderStatus({ everyKm:2000, lastOdo:1000 }, 3100), { dueAt:3000, left:-100, overdue:true });
  assert.equal(reminderStatus({ everyKm:2000 }, 500).left, 1500);
});
test('priceImpact month over month', () => {
  near(priceImpact(G, '2026-02-15'), 27.75);
  assert.equal(priceImpact(G, '2026-01-31'), null);
});
test('toCSV basic', () => {
  const csv = toCSV({ vehicles:[{ id:'v1', name:'Bike' }], fills:[F[1]] });
  assert.equal(csv, 'vehicle,date,odo,litres,price,total,full,note\nBike,2026-01-08,1150,2,172,344,no,\n');
});
test('toCSV escapes', () => {
  const csv = toCSV({ vehicles:[{ id:'v1', name:'Bike, red' }], fills:[{ ...F[0], note:'He said "hi"' }, { ...F[2], note:'=cmd' }] });
  const [, a, b] = csv.trim().split('\n');
  assert.equal(a, '"Bike, red",2026-01-01,1000,5,170,850,yes,"He said ""hi"""');
  assert.equal(b, `"Bike, red",2026-01-15,1300,4,175,700,yes,'=cmd`);
});
