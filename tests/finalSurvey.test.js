import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSoundOrder, canAnswerSound, finalSurveyToColumns } from '../src/finalSurvey.js';

const config = {
  finalSurveySounds: ['cough', 'nonsocial'],
  likertLabels: ['1', '2', '3', '4', '5'],
};

const valid = {
  fs_human_cough: '5',
  fs_human_nonsocial: '1',
  fs_timing: '3',
  fs_interrupted: 'no',
  fs_interrupt_detail: '',
  fs_free_text: '',
};

test('makeSoundOrder: 2つの音を1回ずつ含む', () => {
  for (let seed = 0; seed < 100; seed++) {
    const order = makeSoundOrder(seed, config.finalSurveySounds);
    assert.deepEqual(order.slice().sort(), ['cough', 'nonsocial']);
  }
});

test('makeSoundOrder: seed が同じなら同じ順、seed によって両方の順が出る', () => {
  assert.deepEqual(makeSoundOrder(42, config.finalSurveySounds), makeSoundOrder(42, config.finalSurveySounds));
  const firsts = new Set();
  for (let seed = 0; seed < 100; seed++) firsts.add(makeSoundOrder(seed, config.finalSurveySounds)[0]);
  assert.deepEqual([...firsts].sort(), ['cough', 'nonsocial']);
});

test('canAnswerSound: 1回以上再生していれば答えられる', () => {
  assert.equal(canAnswerSound(0), false);
  assert.equal(canAnswerSound(1), true);
  assert.equal(canAnswerSound(3), true);
});

test('finalSurveyToColumns: 5件法は数にし、中断なしなら内容は空文字', () => {
  assert.deepEqual(finalSurveyToColumns(valid, config), {
    fs_human_cough: 5,
    fs_human_nonsocial: 1,
    fs_timing: 3,
    fs_interrupted: 'no',
    fs_interrupt_detail: '',
    fs_free_text: '',
  });
});

test('finalSurveyToColumns: 中断なしで内容が書かれていても空文字にする', () => {
  const cols = finalSurveyToColumns({ ...valid, fs_interrupt_detail: 'あああ' }, config);
  assert.equal(cols.fs_interrupt_detail, '');
});

test('finalSurveyToColumns: 中断ありなら内容(前後の空白を除く)を残す', () => {
  const cols = finalSurveyToColumns({ ...valid, fs_interrupted: 'yes', fs_interrupt_detail: '  電話に出た ' }, config);
  assert.equal(cols.fs_interrupted, 'yes');
  assert.equal(cols.fs_interrupt_detail, '電話に出た');
});

test('finalSurveyToColumns: 中断ありで内容が空なら throw', () => {
  assert.throws(() => finalSurveyToColumns({ ...valid, fs_interrupted: 'yes', fs_interrupt_detail: '  ' }, config));
  assert.throws(() => finalSurveyToColumns({ ...valid, fs_interrupted: 'yes', fs_interrupt_detail: undefined }, config));
});

test('finalSurveyToColumns: 自由記述は任意(なくても空文字)、あれば前後の空白を除いて残す', () => {
  const { fs_free_text, ...rest } = valid;
  assert.equal(finalSurveyToColumns(rest, config).fs_free_text, '');
  assert.equal(finalSurveyToColumns({ ...valid, fs_free_text: ' 楽しかった\n' }, config).fs_free_text, '楽しかった');
});

test('finalSurveyToColumns: 5件法が範囲外・未回答なら throw', () => {
  for (const bad of [undefined, '', '0', '6', '2.5', 'a']) {
    assert.throws(() => finalSurveyToColumns({ ...valid, fs_timing: bad }, config), `fs_timing=${bad}`);
    assert.throws(() => finalSurveyToColumns({ ...valid, fs_human_cough: bad }, config), `fs_human_cough=${bad}`);
  }
});

test('finalSurveyToColumns: 中断の回答が yes/no 以外なら throw', () => {
  assert.throws(() => finalSurveyToColumns({ ...valid, fs_interrupted: undefined }, config));
  assert.throws(() => finalSurveyToColumns({ ...valid, fs_interrupted: 'maybe' }, config));
});
