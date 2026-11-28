import { test } from 'node:test';
import assert from 'node:assert/strict';

import { baseConfig, getConfig } from '../src/config.js';
import { isEligiblePosition, wouldTrigger } from '../src/soundLogic.js';

const cfg = baseConfig; // 100試行、最初と最後の10試行は不可、休み10試行
const dbg = getConfig(true); // 30試行、最初と最後の5試行は不可

test('鳴らせる範囲は試行11〜90(本番)', () => {
  const n = cfg.mainTrialsPerSession;
  assert.equal(isEligiblePosition(10, n, null, cfg), false);
  assert.equal(isEligiblePosition(11, n, null, cfg), true);
  assert.equal(isEligiblePosition(90, n, null, cfg), true);
  assert.equal(isEligiblePosition(91, n, null, cfg), false);
});

test('鳴らせる範囲は試行6〜25(debug)', () => {
  const n = dbg.mainTrialsPerSession;
  assert.equal(isEligiblePosition(5, n, null, dbg), false);
  assert.equal(isEligiblePosition(6, n, null, dbg), true);
  assert.equal(isEligiblePosition(25, n, null, dbg), true);
  assert.equal(isEligiblePosition(26, n, null, dbg), false);
});

test('鳴らしたあと10試行は鳴らさない(次は n+11 から)', () => {
  const n = cfg.mainTrialsPerSession;
  assert.equal(isEligiblePosition(30, n, 20, cfg), false);
  assert.equal(isEligiblePosition(31, n, 20, cfg), true);
  assert.equal(isEligiblePosition(21, n, 20, cfg), false);
});

test('wouldTrigger:範囲外なら false', () => {
  assert.equal(wouldTrigger({ rt: 3000, timed_out: false, threshold: 500 }, false), false);
  assert.equal(wouldTrigger({ rt: null, timed_out: true, threshold: 500 }, false), false);
});

test('wouldTrigger:rt > 閾値 のときだけ true(等しいときは false)', () => {
  assert.equal(wouldTrigger({ rt: 501, timed_out: false, threshold: 500 }, true), true);
  assert.equal(wouldTrigger({ rt: 500, timed_out: false, threshold: 500 }, true), false);
  assert.equal(wouldTrigger({ rt: 300, timed_out: false, threshold: 500 }, true), false);
});

test('wouldTrigger:時間切れは鳴らす対象に含める', () => {
  assert.equal(wouldTrigger({ rt: null, timed_out: true, threshold: 500 }, true), true);
});

test('wouldTrigger:閾値が null なら false', () => {
  assert.equal(wouldTrigger({ rt: 3000, timed_out: false, threshold: null }, true), false);
  assert.equal(wouldTrigger({ rt: null, timed_out: true, threshold: null }, true), false);
});

test('毎試行が閾値を超えても1セッション最大8回、間隔は11以上', () => {
  const n = cfg.mainTrialsPerSession;
  let last = null;
  const played = [];
  for (let t = 1; t <= n; t++) {
    const eligible = isEligiblePosition(t, n, last, cfg);
    if (wouldTrigger({ rt: 4000, timed_out: false, threshold: 500 }, eligible)) {
      played.push(t);
      last = t;
    }
  }
  assert.deepEqual(played, [11, 22, 33, 44, 55, 66, 77, 88]);
});
