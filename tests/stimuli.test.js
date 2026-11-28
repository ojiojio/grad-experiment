import { test } from 'node:test';
import assert from 'node:assert/strict';

import { baseConfig } from '../src/config.js';
import { createRng, generateTrials } from '../src/stimuli.js';

const colors = baseConfig.stroopColors;
const ratio = baseConfig.congruentRatio;
const maxRun = baseConfig.maxRunLength;
const maxConRun = baseConfig.maxCongruencyRun;

// 練習20・基準40・本番100・debug本番30
const SIZES = [20, 40, 100, 30];

function make(nTrials, seed) {
  return generateTrials({
    nTrials,
    congruentRatio: ratio,
    colors,
    maxRunLength: maxRun,
    maxCongruencyRun: maxConRun,
    seed,
  });
}

function countBy(list, keyFn) {
  const counts = new Map();
  for (const item of list) {
    const k = keyFn(item);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
}

// 違反があればその内容を文字列で返す。なければ null
function findViolation(trials, nTrials) {
  if (trials.length !== nTrials) return `length ${trials.length}`;

  const nCon = nTrials * ratio;
  const nInc = nTrials - nCon;
  const con = trials.filter((t) => t.congruency === 'congruent');
  const inc = trials.filter((t) => t.congruency === 'incongruent');
  if (con.length !== nCon) return `congruent ${con.length}`;
  if (inc.length !== nInc) return `incongruent ${inc.length}`;

  const wordOf = new Map(colors.map((c) => [c.id, c.word]));
  const keyOf = new Map(colors.map((c) => [c.id, c.key]));
  const words = new Set(colors.map((c) => c.word));

  for (const [i, t] of trials.entries()) {
    if (t.trial_num !== i + 1) return `trial_num at ${i}`;
    if (!keyOf.has(t.color) || !words.has(t.word)) return `unknown word/color at ${i}`;
    if (t.correct_key !== keyOf.get(t.color)) return `correct_key at ${i}`;
    const same = wordOf.get(t.color) === t.word;
    if (t.congruency === 'congruent' && !same) return `congruent mismatch at ${i}`;
    if (t.congruency === 'incongruent' && same) return `incongruent match at ${i}`;
  }

  // 一致:各色 floor〜ceil
  const conCounts = countBy(con, (t) => t.color);
  const cLo = Math.floor(nCon / colors.length);
  const cHi = Math.ceil(nCon / colors.length);
  for (const c of colors) {
    const n = conCounts.get(c.id) || 0;
    if (n < cLo || n > cHi) return `congruent color ${c.id}: ${n}`;
  }

  // 不一致:各組 floor〜ceil
  const nPairs = colors.length * (colors.length - 1);
  const incCounts = countBy(inc, (t) => `${t.word}|${t.color}`);
  const iLo = Math.floor(nInc / nPairs);
  const iHi = Math.ceil(nInc / nPairs);
  for (const w of colors) {
    for (const c of colors) {
      if (w.id === c.id) continue;
      const n = incCounts.get(`${w.word}|${c.id}`) || 0;
      if (n < iLo || n > iHi) return `incongruent pair ${w.word}|${c.id}: ${n}`;
    }
  }

  // 文字色・単語・正解キーは maxRun 回まで、一致・不一致は maxConRun 回まで連続してよい
  const limits = [
    ['color', maxRun],
    ['word', maxRun],
    ['correct_key', maxRun],
    ['congruency', maxConRun],
  ];
  for (const [field, limit] of limits) {
    let run = 1;
    for (let i = 1; i < trials.length; i++) {
      run = trials[i][field] === trials[i - 1][field] ? run + 1 : 1;
      if (run > limit) return `${field} run of ${run} at ${i}`;
    }
  }
  return null;
}

test('config に4色と既定値がある', () => {
  assert.equal(colors.length, 4);
  assert.deepEqual(
    colors.map((c) => [c.id, c.word, c.hex, c.key]),
    [
      ['red', 'あか', '#FF3333', 'd'],
      ['blue', 'あお', '#3399FF', 'f'],
      ['green', 'みどり', '#33CC33', 'j'],
      ['yellow', 'きいろ', '#FFEE00', 'k'],
    ],
  );
  assert.equal(ratio, 0.5);
  assert.equal(maxRun, 2);
  assert.equal(maxConRun, 4);
});

for (const n of SIZES) {
  test(`${n}試行:数・釣り合い・連続の条件を満たす`, () => {
    const { trials } = make(n, 12345);
    assert.equal(findViolation(trials, n), null);
  });
}

test('本番100試行:一致は12〜13回で13回が2色、不一致は全12組が4回以上で5回は2組', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { trials } = make(100, seed);
    const con = countBy(trials.filter((t) => t.congruency === 'congruent'), (t) => t.color);
    const conValues = [...con.values()].sort();
    assert.deepEqual(conValues, [12, 12, 13, 13]);

    const inc = countBy(trials.filter((t) => t.congruency === 'incongruent'), (t) => `${t.word}|${t.color}`);
    assert.equal(inc.size, 12);
    const incValues = [...inc.values()];
    assert.ok(incValues.every((v) => v === 4 || v === 5));
    assert.equal(incValues.filter((v) => v === 5).length, 2);
  }
});

test('13回にする色はセッション(seed)ごとに変わる', () => {
  const patterns = new Set();
  for (let seed = 1; seed <= 50; seed++) {
    const { trials } = make(100, seed);
    const con = countBy(trials.filter((t) => t.congruency === 'congruent'), (t) => t.color);
    patterns.add(colors.filter((c) => con.get(c.id) === 13).map((c) => c.id).join(','));
  }
  assert.ok(patterns.size > 1);
});

test('同じ seed なら同じリスト、違う seed なら違うリスト', () => {
  assert.deepEqual(make(100, 42), make(100, 42));
  assert.notDeepEqual(make(100, 42).trials, make(100, 43).trials);
});

test('戻り値に seed が入る。省略しても整数の seed が返り、それで再現できる', () => {
  assert.equal(make(40, 7).seed, 7);
  const auto = make(40, undefined);
  assert.ok(Number.isInteger(auto.seed));
  assert.deepEqual(make(40, auto.seed).trials, auto.trials);
});

test('一致数が整数にならない入力は例外', () => {
  assert.throws(() =>
    generateTrials({ nTrials: 25, congruentRatio: 0.5, colors, maxRunLength: maxRun, maxCongruencyRun: maxConRun, seed: 1 }),
  );
});

test('連続の上限を渡し忘れると例外(条件が素通りしないように)', () => {
  assert.throws(() => generateTrials({ nTrials: 20, congruentRatio: 0.5, colors, maxRunLength: maxRun, seed: 1 }));
});

test('createRng:同じ seed で同じ列、値は [0, 1)', () => {
  const a = createRng(99);
  const b = createRng(99);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('各試行数で1000回生成しても条件違反が出ない', () => {
  for (const n of SIZES) {
    for (let seed = 1; seed <= 1000; seed++) {
      const { trials } = make(n, seed);
      const v = findViolation(trials, n);
      assert.equal(v, null, `n=${n} seed=${seed}: ${v}`);
    }
  }
});
