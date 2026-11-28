import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFileName, buildSummaryRow } from '../src/summary.js';

const config = {
  sessionsTotal: 2,
  participantInfoFields: [{ name: 'age' }, { name: 'gender' }],
  environmentFields: [{ name: 'env_pc' }, { name: 'env_audio_device' }],
};

const rows = [
  { row_type: 'participant_info', age: 21, gender: 'female' },
  { row_type: 'environment', env_pc: 'yes', env_audio_device: 'none', env_attempt: 1 },
  { row_type: 'environment', env_pc: 'yes', env_audio_device: 'earphones', env_attempt: 2 },
  { row_type: 'lr_attempt', lr_attempt: 1, passed: false },
  { row_type: 'lr_attempt', lr_attempt: 2, passed: true },
  { block: 'baseline', trial_num: 1, sound_played: false, would_trigger: null },
  { block: 'main', session_num: 1, condition: 'cough_c', trial_num: 1, sound_played: false, would_trigger: false },
  { block: 'main', session_num: 1, condition: 'cough_c', trial_num: 2, sound_played: true, would_trigger: true },
  { block: 'main', session_num: 1, condition: 'cough_c', trial_num: 3, sound_played: true, would_trigger: true },
  { block: 'main', session_num: 2, condition: 'silent', trial_num: 1, sound_played: false, would_trigger: true },
  { row_type: 'session_survey', session_num: 1, sound_played: true }, // 課題の行でないものは数えない
];

const interactions = [
  { event: 'fullscreenexit', trial: 3, time: 100 },
  { event: 'blur', trial: 3, time: 120 },
  { event: 'focus', trial: 3, time: 150 },
  { event: 'fullscreenenter', trial: 4, time: 200 },
  { event: 'blur', trial: 9, time: 300 },
  { event: 'fullscreenexit', trial: 9, time: 310 },
];

const baselineThresholds = {
  congruent: { threshold: 650.5, window_n: 18, fallback: false },
  incongruent: { threshold: 720, window_n: 7, fallback: true },
};

const meta = {
  userAgent: 'UA',
  screenWidth: 1920,
  screenHeight: 1080,
  startedAt: '2026-11-28T03:00:00.000Z',
  endedAt: '2026-11-28T04:00:00.000Z',
  seed: 12345,
  debug: false,
};

test('makeFileName: {pid}_{日時}_{suffix}.csv', () => {
  assert.equal(makeFileName('P01', '20261128_120000', 's1'), 'P01_20261128_120000_s1.csv');
  assert.equal(makeFileName('P10', '20261128_120000', 'final'), 'P10_20261128_120000_final.csv');
  assert.equal(makeFileName('P03', '20261128_120000', 'lrfail'), 'P03_20261128_120000_lrfail.csv');
});

test('buildSummaryRow: すべての列を作る', () => {
  const s = buildSummaryRow({ rows, interactions, baselineThresholds, meta, config });
  assert.deepEqual(s, {
    row_type: 'summary',
    baseline_threshold_congruent: 650.5,
    baseline_window_n_congruent: 18,
    baseline_fallback_congruent: false,
    baseline_threshold_incongruent: 720,
    baseline_window_n_incongruent: 7,
    baseline_fallback_incongruent: true,
    s1_condition: 'cough_c',
    s1_trials: 3,
    s1_played: 2,
    s1_would_trigger: 2,
    s2_condition: 'silent',
    s2_trials: 1,
    s2_played: 0,
    s2_would_trigger: 1,
    age: 21,
    gender: 'female',
    env_pc: 'yes',
    env_audio_device: 'earphones',
    env_attempts: 2,
    lr_attempts: 2,
    fullscreen_exits: 2,
    blurs: 2,
    user_agent: 'UA',
    screen_width: 1920,
    screen_height: 1080,
    started_at: '2026-11-28T03:00:00.000Z',
    ended_at: '2026-11-28T04:00:00.000Z',
    seed: 12345,
    debug: false,
  });
});

test('buildSummaryRow: 基準ブロックの閾値がない・行がないときは null と 0', () => {
  const s = buildSummaryRow({ rows: [], interactions: [], baselineThresholds: null, meta, config });
  assert.equal(s.baseline_threshold_congruent, null);
  assert.equal(s.baseline_window_n_incongruent, null);
  assert.equal(s.baseline_fallback_incongruent, null);
  assert.equal(s.s1_condition, null);
  assert.equal(s.s1_trials, 0);
  assert.equal(s.s2_played, 0);
  assert.equal(s.age, null);
  assert.equal(s.env_audio_device, null);
  assert.equal(s.env_attempts, 0);
  assert.equal(s.lr_attempts, 0);
  assert.equal(s.fullscreen_exits, 0);
  assert.equal(s.blurs, 0);
});
