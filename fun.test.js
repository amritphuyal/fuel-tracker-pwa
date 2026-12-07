import { test } from 'node:test';
import assert from 'node:assert/strict';
import { records, grades, BADGES, earnedBadges, streak } from './fun.js';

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

test('grades relative to own average', () => {
  assert.deepEqual(grades(G), { c:'D', d:'B', e:'A' });
});
test('grades need a baseline', () => {
  assert.deepEqual(grades([F[0], F[1]]), {});
});
test('badges are listed in order', () => {
  assert.deepEqual(BADGES.map(b => b.id), ['first-fill','first-mileage','km-1000','km-5000','km-10000','best-mileage','fills-10','fills-50','streak-3']);
  assert.equal(BADGES[2].label, '1,000 km club');
});
test('badges earned on fixture', () => {
  assert.deepEqual(earnedBadges(G), [
    { id:'first-fill', date:'2026-01-01' }, { id:'first-mileage', date:'2026-01-15' },
    { id:'best-mileage', date:'2026-02-10' }, { id:'streak-3', date:'2026-02-10' } ]);
  assert.equal(streak(G), 3);
  assert.equal(streak([...G, { ...F[1], id:'f', date:'2026-02-20', odo:2000 }]), 0);
});
test('km club uses distance from first fill', () => {
  const far = [...G, { id:'g', vehicleId:'v1', date:'2026-03-01', odo:2050, litres:3, price:180, full:true }];
  assert.deepEqual(earnedBadges(far).find(b => b.id === 'km-1000'), { id:'km-1000', date:'2026-03-01' });
});
test('a single fill earns only the first fill badge', () => {
  assert.deepEqual(earnedBadges([F[0]]), [{ id:'first-fill', date:'2026-01-01' }]);
  assert.deepEqual(earnedBadges([]), []);
  assert.equal(streak([]), 0);
});
