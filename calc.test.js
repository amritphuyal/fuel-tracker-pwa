import { test } from 'node:test';
import assert from 'node:assert/strict';
import { economy, validateFill } from './calc.js';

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
