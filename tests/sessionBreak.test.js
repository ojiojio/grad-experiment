import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSurvey, formatRemaining, sessionBreakSteps } from '../src/sessionBreak.js';

const items = [
  { name: 'sq1' },
  { name: 'sq2' },
  { name: 'sq3' },
  { name: 'sq4' },
  { name: 'sq5' },
];

test('scoreSurvey: 0〜4 の選択位置を 1〜5 の点数にする', () => {
  assert.deepEqual(scoreSurvey({ sq1: 0, sq2: 1, sq3: 2, sq4: 3, sq5: 4 }, items, 5), {
    sq1: 1,
    sq2: 2,
    sq3: 3,
    sq4: 4,
    sq5: 5,
  });
});

test('scoreSurvey: 逆転項目もそのままの点数で残す(逆転は分析で行う)', () => {
  const reversed = items.map((it, i) => ({ ...it, reversed: i === 2 || i === 4 }));
  assert.deepEqual(scoreSurvey({ sq1: 4, sq2: 4, sq3: 4, sq4: 4, sq5: 4 }, reversed, 5), {
    sq1: 5,
    sq2: 5,
    sq3: 5,
    sq4: 5,
    sq5: 5,
  });
});

test('scoreSurvey: 未回答があれば throw', () => {
  assert.throws(() => scoreSurvey({ sq1: 0, sq2: 0, sq3: 0, sq4: 0 }, items, 5));
  assert.throws(() => scoreSurvey({ sq1: 0, sq2: 0, sq3: 0, sq4: 0, sq5: null }, items, 5));
});

test('scoreSurvey: 範囲外・整数でない値は throw', () => {
  assert.throws(() => scoreSurvey({ sq1: 5, sq2: 0, sq3: 0, sq4: 0, sq5: 0 }, items, 5));
  assert.throws(() => scoreSurvey({ sq1: -1, sq2: 0, sq3: 0, sq4: 0, sq5: 0 }, items, 5));
  assert.throws(() => scoreSurvey({ sq1: 1.5, sq2: 0, sq3: 0, sq4: 0, sq5: 0 }, items, 5));
});

test('formatRemaining: 秒は切り上げて m:ss にする', () => {
  assert.equal(formatRemaining(120000), '2:00');
  assert.equal(formatRemaining(119001), '2:00');
  assert.equal(formatRemaining(119000), '1:59');
  assert.equal(formatRemaining(60000), '1:00');
  assert.equal(formatRemaining(5000), '0:05');
  assert.equal(formatRemaining(1), '0:01');
  assert.equal(formatRemaining(0), '0:00');
  assert.equal(formatRemaining(-300), '0:00');
});

test('sessionBreakSteps: 最後のセッション以外は アンケート → 送信 → 休憩', () => {
  for (let n = 1; n <= 4; n++) {
    assert.deepEqual(sessionBreakSteps(n, 5), ['survey', 'send', 'rest']);
  }
});

test('sessionBreakSteps: 最後のセッションの後は休憩なし', () => {
  assert.deepEqual(sessionBreakSteps(5, 5), ['survey', 'send']);
});

test('sessionBreakSteps: 範囲外のセッション番号は throw', () => {
  assert.throws(() => sessionBreakSteps(0, 5));
  assert.throws(() => sessionBreakSteps(6, 5));
});
