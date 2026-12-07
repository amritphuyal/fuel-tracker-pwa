import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineChart, barChart } from './chart.js';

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
