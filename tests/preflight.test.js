import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeLrSequence,
  scoreLrAttempt,
  lrNextStep,
  validateAge,
  formResponseToColumns,
  needsRetry,
} from '../src/preflight.js';

const config = { lrTestPerSide: 2, ageMin: 18, ageMax: 99 };

test('makeLrSequence: 左と右がちょうど lrTestPerSide 回ずつ', () => {
  for (let seed = 0; seed < 200; seed++) {
    const seq = makeLrSequence(seed, config);
    assert.equal(seq.length, 4);
    assert.equal(seq.filter((e) => e === 'left').length, 2);
    assert.equal(seq.filter((e) => e === 'right').length, 2);
  }
});

test('makeLrSequence: seed が同じなら同じ順、seed によって順が変わる', () => {
  assert.deepEqual(makeLrSequence(123, config), makeLrSequence(123, config));
  const orders = new Set();
  for (let seed = 0; seed < 200; seed++) orders.add(makeLrSequence(seed, config).join(','));
  assert.equal(orders.size, 6); // 4C2 通りすべて出る
});

test('scoreLrAttempt: 全問正解なら passed=true', () => {
  const seq = ['left', 'right', 'right', 'left'];
  assert.deepEqual(scoreLrAttempt(seq, ['left', 'right', 'right', 'left']), { passed: true, n_correct: 4 });
});

test('scoreLrAttempt: 1問でも違えば passed=false', () => {
  const seq = ['left', 'right', 'right', 'left'];
  assert.deepEqual(scoreLrAttempt(seq, ['left', 'right', 'left', 'left']), { passed: false, n_correct: 3 });
});

test('scoreLrAttempt: 答えの数が合わなければ throw', () => {
  assert.throws(() => scoreLrAttempt(['left', 'right'], ['left']));
});

test('lrNextStep: 合格なら next、不合格で残りがあれば retry、最後の挑戦で不合格なら fail', () => {
  assert.equal(lrNextStep(1, true, 3), 'next');
  assert.equal(lrNextStep(3, true, 3), 'next');
  assert.equal(lrNextStep(1, false, 3), 'retry');
  assert.equal(lrNextStep(2, false, 3), 'retry');
  assert.equal(lrNextStep(3, false, 3), 'fail');
});

test('lrNextStep: 挑戦番号が範囲外なら throw', () => {
  assert.throws(() => lrNextStep(0, false, 3));
  assert.throws(() => lrNextStep(4, false, 3));
});

test('validateAge: ageMin〜ageMax の整数だけ通す(文字列も可)', () => {
  assert.equal(validateAge('18', config), 18);
  assert.equal(validateAge(99, config), 99);
  assert.equal(validateAge(' 25 ', config), 25);
  assert.equal(validateAge('17', config), null);
  assert.equal(validateAge('100', config), null);
  assert.equal(validateAge('20.5', config), null);
  assert.equal(validateAge('', config), null);
  assert.equal(validateAge('abc', config), null);
  assert.equal(validateAge(undefined, config), null);
});

const fields = [
  { name: 'age', type: 'age', label: '年齢' },
  { name: 'gender', type: 'radio', label: '性別', options: [{ value: 'male' }, { value: 'female' }] },
];

test('formResponseToColumns: 年齢は数にし、選択肢はそのまま値で残す', () => {
  assert.deepEqual(formResponseToColumns({ age: '21', gender: 'female' }, fields, config), {
    age: 21,
    gender: 'female',
  });
});

test('formResponseToColumns: 未回答・選択肢にない値・範囲外の年齢は throw', () => {
  assert.throws(() => formResponseToColumns({ age: '21' }, fields, config));
  assert.throws(() => formResponseToColumns({ age: '21', gender: 'x' }, fields, config));
  assert.throws(() => formResponseToColumns({ age: '5', gender: 'male' }, fields, config));
});

const envFields = [
  { name: 'env_pc', type: 'radio', options: [{ value: 'yes' }, { value: 'no' }] },
  {
    name: 'env_audio_device',
    type: 'radio',
    options: [{ value: 'earphones' }, { value: 'headphones' }, { value: 'none', retry: true }],
  },
];

test('needsRetry: retry の印が付いた選択肢を選んでいれば true', () => {
  assert.equal(needsRetry({ env_pc: 'yes', env_audio_device: 'none' }, envFields), true);
  assert.equal(needsRetry({ env_pc: 'no', env_audio_device: 'none' }, envFields), true);
});

test('needsRetry: retry の印がない選択肢だけなら false(PC でない等は記録だけ)', () => {
  assert.equal(needsRetry({ env_pc: 'no', env_audio_device: 'earphones' }, envFields), false);
  assert.equal(needsRetry({ env_pc: 'yes', env_audio_device: 'headphones' }, envFields), false);
});
