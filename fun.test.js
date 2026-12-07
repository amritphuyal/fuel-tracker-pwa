import { test } from 'node:test';
import assert from 'node:assert/strict';
import { records } from './fun.js';

const F = [
  { id:'a', vehicleId:'v1', date:'2026-01-01', odo:1000, litres:5, price:170, full:true  },
  { id:'b', vehicleId:'v1', date:'2026-01-08', odo:1150, litres:2, price:172, full:false },
  { id:'c', vehicleId:'v1', date:'2026-01-15', odo:1300, litres:4, price:175, full:true  },
  { id:'d', vehicleId:'v1', date:'2026-01-29', odo:1600, litres:5, price:175, full:true  },
];
const G = [...F, { id:'e', vehicleId:'v1', date:'2026-02-10', odo:1900, litres:4, price:180, full:true }];
// economy(G) kmpl: c=50, d=60, e=75; avg 60

test('records on fixture', () => {
  assert.deepEqual(records(F), {
    bestKmpl:{value:60,date:'2026-01-29'}, worstKmpl:{value:50,date:'2026-01-15'},
    cheapest:{value:170,date:'2026-01-01'}, priciest:{value:175,date:'2026-01-15'},
    longestGap:{value:14,date:'2026-01-29'}, biggestMonth:{value:2769,month:'2026-01'} });
});
test('records empty and single', () => {
  assert.ok(Object.values(records([])).every(v => v === null));
  const one = records([F[0]]);
  assert.equal(one.bestKmpl, null); assert.equal(one.longestGap, null);
  assert.deepEqual(one.cheapest, { value:170, date:'2026-01-01' });
});
