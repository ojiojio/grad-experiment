import { test } from 'node:test';
import assert from 'node:assert/strict';

import { baseConfig } from '../src/config.js';
import {
  percentile,
  createWindow,
  isValidForWindow,
  computeThreshold,
  addToWindow,
} from '../src/threshold.js';

const cfg = baseConfig;

// 有効な試行(正答・時間切れなし・音の直後でない)
function ok(congruency, rt) {
  return { congruency, rt, correct: true, timed_out: false, after_sound: false };
}

// trials を順にウィンドウへ入れる
function fill(trials, win = createWindow()) {
  let w = win;
  for (const t of trials) w = addToWindow(w, t, cfg).window;
  return w;
}

function range(from, to) {
  const out = [];
  for (let i = from; i <= to; i++) out.push(i);
  return out;
}

test('config の値が CLAUDE.md どおり', () => {
  assert.equal(cfg.thresholdPercentile, 90);
  assert.equal(cfg.thresholdWindowSize, 20);
  assert.equal(cfg.thresholdMinN, 8);
  assert.equal(cfg.minValidRt, 200);
});

// ---- パーセンタイル ----

test('percentile:線形補間', () => {
  assert.ok(Math.abs(percentile(range(1, 10), 90) - 9.1) < 1e-9);
  assert.equal(percentile([5], 90), 5);
  assert.equal(percentile([1, 2], 50), 1.5);
  assert.equal(percentile([300, 100, 200], 50), 200); // 並び順によらない
  assert.equal(percentile([100, 200, 300], 100), 300);
  assert.equal(percentile([100, 200, 300], 0), 100);
});

test('percentile:渡した配列を並べ替えない', () => {
  const values = [3, 1, 2];
  percentile(values, 90);
  assert.deepEqual(values, [3, 1, 2]);
});

// ---- 一致/不一致で別々に持つ ----

test('一致と不一致のウィンドウは別々', () => {
  const con = range(1, 10).map((i) => ok('congruent', 400 + i));
  const inc = range(1, 10).map((i) => ok('incongruent', 900 + i));
  const w = fill([...con, ...inc]);

  const c = computeThreshold(w, 'congruent', cfg);
  const i = computeThreshold(w, 'incongruent', cfg);
  assert.equal(c.fallback, false);
  assert.equal(i.fallback, false);
  assert.equal(c.window_n, 10);
  assert.equal(i.window_n, 10);
  assert.ok(Math.abs(c.threshold - percentile(range(401, 410), 90)) < 1e-9);
  assert.ok(Math.abs(i.threshold - percentile(range(901, 910), 90)) < 1e-9);
});

// ---- 直近20個だけ ----

test('直近20個だけ使う', () => {
  // 古い5個は極端に遅い。残っていれば閾値が大きく上がる
  const old = range(1, 5).map(() => ok('congruent', 4000));
  const recent = range(1, 20).map((i) => ok('congruent', 500 + i));
  const w = fill([...old, ...recent]);

  const r = computeThreshold(w, 'congruent', cfg);
  assert.equal(r.window_n, 20);
  assert.ok(Math.abs(r.threshold - percentile(range(501, 520), 90)) < 1e-9);
});

test('20個未満ならある分で計算する', () => {
  const w = fill(range(1, 12).map((i) => ok('incongruent', 600 + i)));
  const r = computeThreshold(w, 'incongruent', cfg);
  assert.equal(r.window_n, 12);
  assert.equal(r.fallback, false);
  assert.ok(Math.abs(r.threshold - percentile(range(601, 612), 90)) < 1e-9);
});

// ---- 無効な試行は入らない ----

test('無効な試行(誤答・200ms未満・時間切れ・音の直後)は入らない', () => {
  const cases = {
    誤答: { ...ok('congruent', 500), correct: false },
    '200ms未満': ok('congruent', 199),
    時間切れ: { congruency: 'congruent', rt: null, correct: false, timed_out: true, after_sound: false },
    '時間切れ(rt あり)': { ...ok('congruent', 5000), timed_out: true },
    音の直後: { ...ok('congruent', 500), after_sound: true },
  };
  for (const [name, trial] of Object.entries(cases)) {
    assert.equal(isValidForWindow(trial, cfg), false, name);
    const before = createWindow();
    const { window, in_window } = addToWindow(before, trial, cfg);
    assert.equal(in_window, false, name);
    assert.deepEqual(window, createWindow(), name);
  }
});

test('rt がちょうど 200ms なら入る', () => {
  const t = ok('congruent', 200);
  assert.equal(isValidForWindow(t, cfg), true);
  const { window, in_window } = addToWindow(createWindow(), t, cfg);
  assert.equal(in_window, true);
  assert.equal(window.congruent.length, 1);
});

test('無効な試行が混ざっても、有効な試行だけで計算する', () => {
  const trials = [];
  for (const i of range(1, 10)) {
    trials.push(ok('congruent', 500 + i));
    trials.push({ ...ok('congruent', 3000), correct: false });
  }
  const r = computeThreshold(fill(trials), 'congruent', cfg);
  assert.equal(r.window_n, 10);
  assert.ok(Math.abs(r.threshold - percentile(range(501, 510), 90)) < 1e-9);
});

// ---- 8個未満なら合算 ----

test('同じ種類が8個未満なら一致・不一致を合わせて計算し fallback=true', () => {
  const con = range(1, 7).map((i) => ok('congruent', 400 + i));
  const inc = range(1, 10).map((i) => ok('incongruent', 800 + i));
  const w = fill([...con, ...inc]);

  const c = computeThreshold(w, 'congruent', cfg);
  assert.equal(c.fallback, true);
  assert.equal(c.window_n, 17);
  assert.ok(Math.abs(c.threshold - percentile([...range(401, 407), ...range(801, 810)], 90)) < 1e-9);

  // 不一致は10個あるので合算しない
  const i = computeThreshold(w, 'incongruent', cfg);
  assert.equal(i.fallback, false);
  assert.equal(i.window_n, 10);
});

test('同じ種類がちょうど8個なら合算しない', () => {
  const w = fill([
    ...range(1, 8).map((i) => ok('congruent', 400 + i)),
    ...range(1, 8).map((i) => ok('incongruent', 800 + i)),
  ]);
  const c = computeThreshold(w, 'congruent', cfg);
  assert.equal(c.fallback, false);
  assert.equal(c.window_n, 8);
});

test('合算するときも、一致・不一致を合わせた直近20個だけ使う', () => {
  // 不一致を30個入れたあと一致を3個。一致の閾値は「全体の直近20個」=不一致17個+一致3個
  const inc = range(1, 30).map((i) => ok('incongruent', 700 + i));
  const con = range(1, 3).map((i) => ok('congruent', 400 + i));
  const w = fill([...inc, ...con]);

  const c = computeThreshold(w, 'congruent', cfg);
  assert.equal(c.fallback, true);
  assert.equal(c.window_n, 20);
  assert.ok(Math.abs(c.threshold - percentile([...range(714, 730), ...range(401, 403)], 90)) < 1e-9);
});

test('有効な試行が0個なら threshold=null', () => {
  const r = computeThreshold(createWindow(), 'congruent', cfg);
  assert.equal(r.threshold, null);
  assert.equal(r.window_n, 0);
  assert.equal(r.fallback, true);
});

test('有効な試行が1個でもあれば計算する', () => {
  const w = fill([ok('incongruent', 650)]);
  const r = computeThreshold(w, 'congruent', cfg);
  assert.equal(r.threshold, 650);
  assert.equal(r.window_n, 1);
  assert.equal(r.fallback, true);
});

// ---- 判定はその試行を入れる前の値 ----

test('判定にはその試行を入れる前の閾値を使う(compute → add の順)', () => {
  let w = fill(range(1, 10).map((i) => ok('congruent', 500 + i)));
  const trial = ok('congruent', 4000);

  const before = computeThreshold(w, 'congruent', cfg);
  const added = addToWindow(w, trial, cfg);
  const after = computeThreshold(added.window, 'congruent', cfg);

  assert.equal(added.in_window, true);
  assert.ok(Math.abs(before.threshold - percentile(range(501, 510), 90)) < 1e-9);
  assert.equal(before.window_n, 10);
  assert.ok(before.threshold < trial.rt); // 入れる前なので、4000 は閾値を超える
  assert.ok(after.threshold > before.threshold);
  assert.equal(after.window_n, 11);
});

test('addToWindow は元のウィンドウを変えない', () => {
  const w = fill([ok('congruent', 500)]);
  const snapshot = JSON.parse(JSON.stringify(w));
  addToWindow(w, ok('congruent', 600), cfg);
  assert.deepEqual(w, snapshot);
});

// ---- ブロックをまたいで引き継ぐ ----

test('基準ブロックのウィンドウを本番に引き継ぎ、ブロックをまたいでも消さない', () => {
  // 基準ブロック40試行(一致20・不一致20)
  const baseline = [];
  for (const i of range(1, 20)) {
    baseline.push(ok('congruent', 500 + i));
    baseline.push(ok('incongruent', 700 + i));
  }
  const afterBaseline = fill(baseline);
  const s1 = computeThreshold(afterBaseline, 'congruent', cfg);
  assert.equal(s1.window_n, 20);
  assert.equal(s1.fallback, false);

  // 本番セッション1の最初の試行は、基準ブロックの値で判定される
  assert.ok(Math.abs(s1.threshold - percentile(range(501, 520), 90)) < 1e-9);

  // セッション1で一致を5個入れたあと、セッション2の最初でも続きから計算される
  const afterSession1 = fill(range(1, 5).map((i) => ok('congruent', 600 + i)), afterBaseline);
  const s2 = computeThreshold(afterSession1, 'congruent', cfg);
  assert.equal(s2.window_n, 20);
  assert.ok(Math.abs(s2.threshold - percentile([...range(506, 520), ...range(601, 605)], 90)) < 1e-9);
});
