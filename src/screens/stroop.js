// ストループ課題の画面(練習・基準ブロック・本番)。jsPsych の試行を組み立てるだけで、
// 刺激の生成は stimuli.js、閾値の計算は threshold.js に任せる。
// jsPsychHtmlKeyboardResponse は index.html で読み込んだグローバル。

import { generateTrials } from '../stimuli.js';
import { computeThreshold, addToWindow } from '../threshold.js';
import { createSoundState, soundStep } from '../soundLogic.js';
import { playSound } from '../audio.js';

// 画面下の対応表(色見本の■+白い文字。文字自体には色を付けない)
export function keyLegendHtml(config) {
  const items = config.stroopColors
    .map(
      (c) =>
        '<span class="key-legend-item">' +
        `<span class="key-legend-swatch" style="color:${c.hex}">■</span>` +
        `${c.key.toUpperCase()} = ${c.word}</span>`,
    )
    .join('');
  return `<div class="key-legend">${items}</div>`;
}

function wordHtml(trial, config) {
  const color = config.stroopColors.find((c) => c.id === trial.color);
  return `<div class="stroop-word" style="color:${color.hex}">${trial.word}</div>`;
}

function makeTrialList(nTrials, seed, config) {
  return generateTrials({
    nTrials,
    congruentRatio: config.congruentRatio,
    colors: config.stroopColors,
    maxRunLength: config.maxRunLength,
    maxCongruencyRun: config.maxCongruencyRun,
    seed,
  }).trials;
}

// 課題行に付ける列のうち、練習・基準ブロックで値が決まっているもの(CLAUDE.md「データ」)
function fixedColumns(block, trial) {
  return {
    block,
    session_num: null,
    condition: null,
    sound_type: 'none',
    trial_num: trial.trial_num,
    word: trial.word,
    color: trial.color,
    congruency: trial.congruency,
    sound_played: false,
    play_time_ms: null,
    audio_state: null,
    would_trigger: null,
  };
}

// 1試行:単語を反応があるまで(最大 responseTimeoutMs)表示。onScored(data) で列を足す
function wordTrial(trial, config, data, onScored) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: wordHtml(trial, config),
    prompt: keyLegendHtml(config),
    choices: config.stroopColors.map((c) => c.key),
    trial_duration: config.responseTimeoutMs,
    response_ends_trial: true,
    data,
    on_finish: (d) => {
      d.timed_out = d.response === null;
      d.correct = d.response === trial.correct_key;
      onScored(d);
    },
  };
}

function itiTrial(config) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: '',
    prompt: keyLegendHtml(config),
    choices: 'NO_KEYS',
    trial_duration: config.itiMs,
  };
}

function instructionScreen(html, config) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div class="instructions">${html}</div>`,
    prompt: keyLegendHtml(config),
    choices: ['Enter'],
  };
}

// ---- 練習 ----
// 説明 → practiceTrials 試行(フィードバックあり)。正答率が practicePassRate 未満なら
// 説明に戻って1回だけやり直す。2回目は結果に関係なく先へ(practiceMaxAttempts)。
// 練習は閾値のウィンドウに入れない。
export function buildPractice(jsPsych, config, seeds) {
  const text = config.text;

  function attempt(attemptNum) {
    const trials = makeTrialList(config.practiceTrials, seeds[attemptNum - 1], config);
    const timeline = [];
    const intro =
      attemptNum === 1 ? text.practiceIntro : text.practiceRetry + text.practiceIntro;
    timeline.push(instructionScreen(intro, config));

    for (const t of trials) {
      let last = null;
      const data = {
        ...fixedColumns('practice', t),
        practice_attempt: attemptNum,
        threshold_used: null,
        window_n: null,
        threshold_fallback: null,
        in_window: false,
      };
      timeline.push(
        wordTrial(t, config, data, (d) => {
          last = d;
        }),
      );
      timeline.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: () => {
          if (last.timed_out) return `<div class="feedback feedback-ng">${text.feedbackTimeout}</div>`;
          if (last.correct) return `<div class="feedback feedback-ok">${text.feedbackCorrect}</div>`;
          return `<div class="feedback feedback-ng">${text.feedbackWrong}</div>`;
        },
        prompt: keyLegendHtml(config),
        choices: 'NO_KEYS',
        trial_duration: config.feedbackMs,
      });
      timeline.push(itiTrial(config));
    }
    return { timeline };
  }

  const nodes = [attempt(1)];
  for (let n = 2; n <= config.practiceMaxAttempts; n++) {
    const node = attempt(n);
    node.conditional_function = () => {
      const prev = jsPsych.data.get().filter({ block: 'practice', practice_attempt: n - 1 });
      const accuracy = prev.filter({ correct: true }).count() / prev.count();
      return accuracy < config.practicePassRate;
    };
    nodes.push(node);
  }
  return { timeline: nodes };
}

// その試行を入れる前の閾値を d に記録する。戻り値は閾値の値(would_trigger の判定に使う)
function recordThreshold(d, t, state, config) {
  const th = computeThreshold(state.window, t.congruency, config);
  d.threshold_used = th.threshold;
  d.window_n = th.window_n;
  d.threshold_fallback = th.fallback;
  return th.threshold;
}

// 試行をウィンドウに入れ、入れたかを d.in_window に記録する
function recordWindow(d, t, state, config, afterSound) {
  const added = addToWindow(
    state.window,
    { congruency: t.congruency, correct: d.correct, rt: d.rt, timed_out: d.timed_out, after_sound: afterSound },
    config,
  );
  state.window = added.window;
  d.in_window = added.in_window;
}

// ---- 基準ブロック ----
// baselineTrials 試行、無音、フィードバックなし。各試行で、その試行を入れる前の閾値を記録してから
// ウィンドウに入れる。state.window は本番にそのまま引き継ぐ。
export function buildBaseline(config, state, seed) {
  const trials = makeTrialList(config.baselineTrials, seed, config);
  const timeline = [instructionScreen(config.text.baselineIntro, config)];

  for (const t of trials) {
    timeline.push(
      wordTrial(t, config, fixedColumns('baseline', t), (d) => {
        recordThreshold(d, t, state, config);
        recordWindow(d, t, state, config, false);
      }),
    );
    timeline.push(itiTrial(config));
  }
  return { timeline };
}

// ---- 本番セッション ----
// 「セッションN/5を始めます」→ mainTrialsPerSession 試行(フィードバックなし)。
// state.window は基準ブロックから引き継ぎ、セッションをまたいでも消さない。
// 音は mode で決める:none = 鳴らさない / contingent = 随伴 / noncontingent = positions の試行の直後。
// would_trigger(随伴なら鳴らしていたか)は全条件で記録し、実際に鳴らしたか(sound_played)とは別に数える。
// 音の状態(state.sound)はセッションの始めに作り直す。
// 鳴らすときは、その試行の直後の ITI の開始と同時に鳴らし、時刻を単語試行の行の play_time_ms に、
// 鳴らそうとした時点の AudioContext の state を audio_state に入れる(running でなければ resume してから鳴らす)。
// 鳴らした試行の次の試行は after_sound としてウィンドウに入れない。
export function buildMainSession(config, state, seed, { sessionNum, condition, soundType, mode, positions = [] }) {
  const nTrials = config.mainTrialsPerSession;
  const trials = makeTrialList(nTrials, seed, config);
  const startHtml = config.text.sessionStart
    .replace('{n}', String(sessionNum))
    .replace('{total}', String(config.sessionsTotal));
  const start = instructionScreen(startHtml, config);
  start.on_finish = () => {
    state.sound = createSoundState();
  };
  const timeline = [start];

  for (const t of trials) {
    // この試行の行(ITI で play_time_ms を書き込むために持っておく)
    let row = null;
    const data = {
      ...fixedColumns('main', t),
      session_num: sessionNum,
      condition,
      sound_type: soundType,
    };
    timeline.push(
      wordTrial(t, config, data, (d) => {
        const threshold = recordThreshold(d, t, state, config);
        const step = soundStep(
          state.sound,
          { trialNum: t.trial_num, nTrials, rt: d.rt, timed_out: d.timed_out, threshold },
          { mode, positions },
          config,
        );
        state.sound = step.state;
        d.would_trigger = step.would_trigger;
        d.sound_played = step.sound_played;
        recordWindow(d, t, state, config, step.after_sound);
        row = d;
      }),
    );
    const iti = itiTrial(config);
    iti.on_start = () => {
      if (!row || !row.sound_played) return;
      const target = row;
      playSound(soundType, config.soundVolume)
        .then(({ time, state: audioState }) => {
          target.play_time_ms = time;
          target.audio_state = audioState;
        })
        .catch((err) => console.error(err));
    };
    timeline.push(iti);
  }
  return { timeline };
}
