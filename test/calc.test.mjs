import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  calculate,
  formatDropsPerMinute,
  formatDuration,
  formatInterval,
  formatNumber,
  formatPositive,
  parseDropFactor,
  parseDuration,
  parseVolume,
} from '../assets/js/calc.js';

const run = (volumeMl, durationMinutes, dropFactor) => calculate({ volumeMl, durationMinutes, dropFactor });

test('500 ml over 4 h at 20 drops/ml (the specification example)', () => {
  const r = run(500, 240, 20);
  assert.equal(r.flowRateMlPerHour, 125);
  assert.equal(formatDropsPerMinute(r), '42');
  assert.ok(Math.abs(r.dropsPerMinute - 41.6667) < 1e-4);
  // 60 / 41.667 = 1.44 s. The brief expected 1.43, which is 60 / 42 (the rounded rate).
  assert.equal(formatInterval(r.dropIntervalSeconds), '1.44');
});

test('matches the Android app README check: 120 ml, 1 h, 20 drops/ml', () => {
  const r = run(120, 60, 20);
  assert.equal(r.dropsPerMinute, 40);
  assert.equal(formatInterval(r.dropIntervalSeconds), '1.50');
});

test('with a 60 drops/ml set, drops/min equals ml/h', () => {
  for (const [v, m] of [[100, 30], [250, 90], [1000, 480], [37.5, 45]]) {
    const r = run(v, m, 60);
    assert.ok(Math.abs(r.dropsPerMinute - r.flowRateMlPerHour) < 1e-9, `${v} ml / ${m} min`);
  }
});

test('invariants over many inputs', () => {
  for (const v of [1, 7.25, 50, 100, 500, 999.99, 10000]) {
    for (const m of [1, 17, 30, 60, 90, 240, 390, 10080]) {
      for (const f of [1, 10, 15, 20, 60, 100]) {
        const r = run(v, m, f);
        assert.ok(Number.isFinite(r.flowRateMlPerHour) && r.flowRateMlPerHour > 0);
        assert.ok(Number.isFinite(r.dropIntervalSeconds) && r.dropIntervalSeconds > 0);
        // ml/h x factor / 60 is the same as drops/min
        assert.ok(Math.abs((r.flowRateMlPerHour * f) / 60 - r.dropsPerMinute) < 1e-9);
        // interval x drops/min is one minute
        assert.ok(Math.abs(r.dropIntervalSeconds * r.dropsPerMinute - 60) < 1e-9);
      }
    }
  }
});

test('advisories for very fast and very slow rates', () => {
  assert.equal(run(1000, 60, 60).advisories.length, 1); // 1000 drops/min
  assert.equal(run(1, 1000, 1).advisories.length, 1); // 0.001 drops/min
  assert.equal(run(500, 240, 20).advisories.length, 0);
  assert.equal(run(1000, 60, 12).advisories.length, 0); // exactly 200: not above the limit, as in the app
  assert.equal(run(1000, 60, 13).advisories.length, 1); // 216.7
  assert.equal(run(1, 60, 60).advisories.length, 0); // exactly 1: not below 1
});

test('tiny rates never display as zero', () => {
  const r = run(1, 10080, 1);
  assert.equal(formatDropsPerMinute(r), '<1');
  assert.equal(formatPositive(0.001), '<0.01');
  assert.equal(formatNumber(125), '125');
  assert.equal(formatNumber(83.333333), '83.33');
  assert.equal(formatDuration(390), '6 h 30 min');
  assert.equal(formatDuration(45), '45 min');
});

test('calculate rejects values the formulas cannot handle', () => {
  assert.throws(() => run(0, 60, 20), RangeError);
  assert.throws(() => run(-5, 60, 20), RangeError);
  assert.throws(() => run(NaN, 60, 20), RangeError);
  assert.throws(() => run(Infinity, 60, 20), RangeError);
  assert.throws(() => run(100, 0, 20), RangeError);
  assert.throws(() => run(100, 60, 0), RangeError);
});

test('volume validation', () => {
  for (const good of ['500', '500.5', '500,5', ' 12 ', '.5', '0.25', '10000', '10000.00']) {
    assert.ok(parseVolume(good).ok, `accepts ${JSON.stringify(good)}`);
  }
  assert.equal(parseVolume('500,5').value, 500.5);
  for (const bad of ['', '   ', 'abc', '-5', '+5', '0', '0.00', '1,000', '1.234', '10000.01', '10001', '1e3', '5 0', '--', '.', 'Infinity', 'NaN', '٣٠']) {
    const r = parseVolume(bad);
    assert.equal(r.ok, false, `rejects ${JSON.stringify(bad)}`);
    assert.ok(r.error.length > 0);
  }
});

test('duration validation', () => {
  assert.equal(parseDuration('4', '').value, 240);
  assert.equal(parseDuration('', '30').value, 30);
  assert.equal(parseDuration('6', '30').value, 390);
  assert.equal(parseDuration('168', '0').value, 10080);
  assert.equal(parseDuration('0', '59').value, 59);
  for (const [h, m] of [['', ''], ['0', '0'], ['', '0'], ['-1', '0'], ['1.5', '0'], ['1', '2.5'], ['a', '1'], ['169', '0'], ['1', '60'], ['0', '-5'], ['1e1', '0']]) {
    assert.equal(parseDuration(h, m).ok, false, `rejects ${h}h ${m}m`);
  }
});

test('drop factor validation', () => {
  for (const good of ['1', '10', '15', '20', '60', '100', ' 12 ']) assert.ok(parseDropFactor(good).ok, good);
  for (const bad of ['', '0', '-1', '101', '12.5', 'x', '1e1', '20 drops']) assert.equal(parseDropFactor(bad).ok, false, bad);
});

// ---- the guide's worked examples must agree with the calculator -------------------------
test('every worked example in the guide matches the calculator', () => {
  const html = readFileSync(fileURLToPath(new URL('../src/pages/iv-drip-rate-guide.html', import.meta.url)), 'utf8');
  const table = html.slice(html.indexOf('Six worked examples'));
  const rows = [...table.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(rows.length, 6);
  for (const [, vol, dur, factor, flow, drops, interval] of rows) {
    const volume = parseVolume(vol.replace(' ml', '')).value;
    const [, h, m] = /^(?:(\d+) h)?\s*(?:(\d+) min)?$/.exec(dur).map(Number).map((n, i) => (i ? n || 0 : n));
    const minutes = h * 60 + m;
    const r = run(volume, minutes, Number(factor));
    assert.equal(`${formatNumber(r.flowRateMlPerHour)} ml/h`, flow, `${vol} ${dur} flow`);
    assert.equal(`${formatNumber(r.dropsPerMinute)}, so ${r.roundedDropsPerMinute}`, drops, `${vol} ${dur} drops`);
    assert.equal(`${formatInterval(r.dropIntervalSeconds)} s`, interval, `${vol} ${dur} interval`);
  }
});
