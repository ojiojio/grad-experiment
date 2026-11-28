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

// ---- S5:随伴の判定・非随伴の位置・1試行ごとの処理 ----
import {
  decideContingent,
  generateNonContingentPositions,
  nonContingentRange,
  createSoundState,
  soundStep,
} from '../src/soundLogic.js';
import { createWindow, addToWindow } from '../src/threshold.js';

const slow = { rt: 4000, timed_out: false, threshold: 500 };
const fast = { rt: 300, timed_out: false, threshold: 500 };

test('decideContingent:範囲外(試行10・91)では鳴らさない', () => {
  const n = cfg.mainTrialsPerSession;
  for (const trialNum of [1, 10, 91, 100]) {
    assert.equal(decideContingent({ trialNum, nTrials: n, ...slow, lastPlayedTrial: null }, cfg), false);
  }
  assert.equal(decideContingent({ trialNum: 11, nTrials: n, ...slow, lastPlayedTrial: null }, cfg), true);
  assert.equal(decideContingent({ trialNum: 90, nTrials: n, ...slow, lastPlayedTrial: null }, cfg), true);
});

test('decideContingent:範囲外(debug の試行5・26)では鳴らさない', () => {
  const n = dbg.mainTrialsPerSession;
  assert.equal(decideContingent({ trialNum: 5, nTrials: n, ...slow, lastPlayedTrial: null }, dbg), false);
  assert.equal(decideContingent({ trialNum: 26, nTrials: n, ...slow, lastPlayedTrial: null }, dbg), false);
  assert.equal(decideContingent({ trialNum: 6, nTrials: n, ...slow, lastPlayedTrial: null }, dbg), true);
});

test('decideContingent:鳴らした n のあと n+10 までは鳴らさず、n+11 では鳴らせる', () => {
  const n = cfg.mainTrialsPerSession;
  for (let t = 41; t <= 50; t++) {
    assert.equal(decideContingent({ trialNum: t, nTrials: n, ...slow, lastPlayedTrial: 40 }, cfg), false);
  }
  assert.equal(decideContingent({ trialNum: 51, nTrials: n, ...slow, lastPlayedTrial: 40 }, cfg), true);
});

test('decideContingent:rt > 閾値 のときだけ。時間切れも鳴らす対象', () => {
  const n = cfg.mainTrialsPerSession;
  const base = { trialNum: 50, nTrials: n, lastPlayedTrial: null };
  assert.equal(decideContingent({ ...base, ...fast }, cfg), false);
  assert.equal(decideContingent({ ...base, rt: 500, timed_out: false, threshold: 500 }, cfg), false);
  assert.equal(decideContingent({ ...base, rt: null, timed_out: true, threshold: 500 }, cfg), true);
});

// soundStep で1セッション回す。inputs(t) はその試行の { rt, timed_out, threshold }
function runSession(mode, positions, n, config, inputs) {
  let state = createSoundState();
  const rows = [];
  for (let t = 1; t <= n; t++) {
    const r = soundStep(state, { trialNum: t, nTrials: n, ...inputs(t) }, { mode, positions }, config);
    state = r.state;
    rows.push({ trial_num: t, ...r });
  }
  return rows;
}
const playedOf = (rows) => rows.filter((r) => r.sound_played).map((r) => r.trial_num);
const triggersOf = (rows) => rows.filter((r) => r.would_trigger).map((r) => r.trial_num);

test('随伴:毎試行が閾値を超えても1セッション8回を超えず、間隔は11以上', () => {
  const rows = runSession('contingent', [], 100, cfg, () => slow);
  assert.deepEqual(playedOf(rows), [11, 22, 33, 44, 55, 66, 77, 88]);
  assert.deepEqual(triggersOf(rows), playedOf(rows));
});

test('随伴:時間切れが続いても鳴らす(間隔は守る)', () => {
  const rows = runSession('contingent', [], 100, cfg, () => ({ rt: null, timed_out: true, threshold: 500 }));
  assert.deepEqual(playedOf(rows), [11, 22, 33, 44, 55, 66, 77, 88]);
});

test('無音:would_trigger は記録するが鳴らさず、after_sound は常に false', () => {
  const rows = runSession('none', [], 100, cfg, () => slow);
  assert.deepEqual(triggersOf(rows), [11, 22, 33, 44, 55, 66, 77, 88]);
  assert.deepEqual(playedOf(rows), []);
  assert.ok(rows.every((r) => r.after_sound === false));
});

test('非随伴:鳴らすのは決めた位置だけ。would_trigger は別に数える', () => {
  const positions = [15, 40, 60];
  // 試行 20〜25 と 50 だけ遅い
  const inputs = (t) => ((t >= 20 && t <= 25) || t === 50 ? slow : fast);
  const rows = runSession('noncontingent', positions, 100, cfg, inputs);
  assert.deepEqual(playedOf(rows), positions);
  // 鳴らした位置(15)に関係なく、would_trigger 自身の休みで数える
  assert.deepEqual(triggersOf(rows), [20, 50]);
});

test('非随伴:鳴らした位置が近くても would_trigger は止まらない', () => {
  const rows = runSession('noncontingent', [11], 100, cfg, (t) => (t === 12 ? slow : fast));
  assert.deepEqual(playedOf(rows), [11]);
  assert.deepEqual(triggersOf(rows), [12]);
});

test('音の直後の試行がウィンドウに入らない(随伴・非随伴)', () => {
  const cases = [
    { mode: 'contingent', positions: [], inputs: (t) => (t === 30 ? slow : fast), played: 30 },
    { mode: 'noncontingent', positions: [45], inputs: () => fast, played: 45 },
  ];
  for (const { mode, positions, inputs, played } of cases) {
    const rows = runSession(mode, positions, 100, cfg, inputs);
    assert.deepEqual(playedOf(rows), [played]);
    let win = createWindow();
    for (const r of rows) {
      // どの試行も正答・rt 有効。after_sound だけが違う
      const added = addToWindow(
        win,
        { congruency: 'congruent', correct: true, rt: 600, timed_out: false, after_sound: r.after_sound },
        cfg,
      );
      win = added.window;
      r.in_window = added.in_window;
    }
    const afterRows = rows.filter((r) => r.after_sound).map((r) => r.trial_num);
    assert.deepEqual(afterRows, [played + 1]);
    assert.equal(rows[played].in_window, false); // 試行 played+1(0始まりの添字 played)
    assert.equal(rows[played - 1].in_window, true); // 鳴らした試行そのものは入る
    assert.equal(rows[played + 1].in_window, true);
  }
});

test('非随伴の範囲:本番は11〜90・間隔11、debug は6〜25', () => {
  assert.deepEqual(nonContingentRange(100, cfg), { from: 11, to: 90, minGap: 11 });
  assert.deepEqual(nonContingentRange(30, dbg), { from: 6, to: 25, minGap: 11 });
});

function checkPositions(pos, { from, to, minGap, count }) {
  assert.equal(pos.length, count);
  for (let i = 0; i < pos.length; i++) {
    assert.ok(Number.isInteger(pos[i]));
    assert.ok(pos[i] >= from && pos[i] <= to, `範囲外: ${pos[i]}`);
    if (i > 0) assert.ok(pos[i] - pos[i - 1] >= minGap, `間隔不足: ${pos}`);
  }
}

test('非随伴:どの seed でも必ず指定の回数で、範囲内・間隔11以上・昇順', () => {
  const range = nonContingentRange(100, cfg);
  for (const count of [1, cfg.nonContingentCount, 8]) {
    for (let seed = 1; seed <= 500; seed++) {
      const pos = generateNonContingentPositions({ ...range, count, seed });
      checkPositions(pos, { ...range, count });
    }
  }
});

test('非随伴:debug(2回)も必ず作れる', () => {
  assert.equal(dbg.nonContingentCount, 2);
  const range = nonContingentRange(dbg.mainTrialsPerSession, dbg);
  for (let seed = 1; seed <= 500; seed++) {
    const pos = generateNonContingentPositions({ ...range, count: dbg.nonContingentCount, seed });
    checkPositions(pos, { ...range, count: 2 });
  }
});

test('非随伴:同じ seed なら同じ位置、違う seed ならばらつく', () => {
  const args = { ...nonContingentRange(100, cfg), count: 5 };
  assert.deepEqual(
    generateNonContingentPositions({ ...args, seed: 123 }),
    generateNonContingentPositions({ ...args, seed: 123 }),
  );
  const firsts = new Set();
  for (let seed = 1; seed <= 200; seed++) firsts.add(generateNonContingentPositions({ ...args, seed })[0]);
  assert.ok(firsts.size > 5);
});

test('非随伴:置けない回数ならエラー(本番9回、debug 3回)', () => {
  assert.throws(() => generateNonContingentPositions({ ...nonContingentRange(100, cfg), count: 9, seed: 1 }));
  assert.throws(() => generateNonContingentPositions({ ...nonContingentRange(30, dbg), count: 3, seed: 1 }));
});
