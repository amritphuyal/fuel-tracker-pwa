import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineChart, barChart, dial } from './chart.js';

const fmt = n => n.toFixed(1);
const tips = svg => [...svg.matchAll(/data-tip="([^"]*)"/g)].map(m => m[1]);

test('charts return empty string when not enough data', () => {
  assert.equal(lineChart([5], fmt), '');
  assert.equal(barChart([], fmt), '');
});
test('lineChart has one tap target per point, labelled', () => {
  const svg = lineChart([50, 60, 55], fmt, ['Jan', 'Feb', 'Mar']);
  assert.deepEqual(tips(svg), ['Jan: 50.0', 'Feb: 60.0', 'Mar: 55.0']);
  assert.ok(svg.startsWith('<svg'));
});
test('flat or zero data never produces NaN', () => {
  assert.ok(!lineChart([5, 5, 5], fmt).includes('NaN'));
  assert.ok(!barChart([{ label: 'a', value: 0 }, { label: 'b', value: 0 }], fmt).includes('NaN'));
});
test('barChart tips use label and formatted value', () => {
  assert.deepEqual(tips(barChart([{ label: 'Jan', value: 2769 }], fmt)), ['Jan: 2769.0']);
});
const angle = svg => Number(svg.match(/data-angle="([^"]+)"/)[1]);
test('dial needle maps value against average', () => {
  assert.equal(angle(dial(60, 60)), 0);
  assert.equal(angle(dial(66, 60)), 24);
  assert.equal(angle(dial(90, 60)), 120);
  assert.equal(angle(dial(10, 60)), -120);
  assert.equal(dial(null, 60), '');
});
test('charts carry an accessible summary', () => {
  assert.match(lineChart([50, 60], fmt, ['1 Jan', '9 Jan'], { title: 'Mileage' }), /aria-label="Mileage, 50.0 on 1 Jan to 60.0 on 9 Jan, high 60.0"/);
  assert.match(barChart([{ label: 'Jan', value: 2769 }], fmt, { title: 'Monthly spend' }), /aria-label="Monthly spend, Jan 2769.0"/);
});
test('line chart top label carries the unit', () => {
  assert.match(lineChart([50, 60], fmt, ['a', 'b'], { unit: 'km/L' }), />60.0 km\/L</);
});
