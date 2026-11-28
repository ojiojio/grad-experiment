// 開始前の画面:説明と同意 → 参加者情報 → 環境の自己申告 → 開始前の注意 → 音量の調整 → 左右判定テスト。
// 判定のロジックは preflight.js に置く。
// jsPsychSurveyHtmlForm / jsPsychHtmlKeyboardResponse / jsPsychHtmlButtonResponse / jsPsychCallFunction は
// index.html で読み込んだグローバル。

import { makeLrSequence, scoreLrAttempt, lrNextStep, formResponseToColumns, needsRetry } from '../preflight.js';
import { playSound, playTone } from '../audio.js';

const BUTTON_SELECTOR = '#jspsych-html-button-response-btngroup button';

// ボタンを押しても画面を終わらせず、onClick だけを実行する(何度でも押せるボタン)
function makeRepeatButton(index, onClick) {
  const button = document.querySelectorAll(BUTTON_SELECTOR)[index];
  button.addEventListener(
    'click',
    (e) => {
      e.stopImmediatePropagation();
      onClick();
    },
    true,
  );
}

function enterScreen(html, data) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div class="instructions">${html}</div>`,
    choices: ['Enter'],
    data,
  };
}

// ---- 説明と同意 ----
// チェックを入れないと「開始」で進めない(required)
export function buildConsent(config) {
  const text = config.text;
  return {
    type: jsPsychSurveyHtmlForm,
    html:
      `<div class="instructions">${text.consent}` +
      '<label class="form-option consent-check">' +
      `<input type="checkbox" name="consent" value="yes" required>${text.consentCheck}</label></div>`,
    button_label: text.consentButton,
    data: { row_type: 'consent' },
    on_finish: (d) => {
      d.consent = d.response.consent === 'yes';
    },
  };
}

// ---- 参加者情報・環境の自己申告 ----
function fieldHtml(f, config) {
  if (f.type === 'age') {
    return (
      '<div class="form-field">' +
      `<label class="form-label" for="form-${f.name}">${f.label}</label>` +
      `<input id="form-${f.name}" type="number" name="${f.name}" inputmode="numeric" ` +
      `min="${config.ageMin}" max="${config.ageMax}" step="1" required> 歳</div>`
    );
  }
  const options = f.options
    .map(
      (o) =>
        `<label class="form-option"><input type="radio" name="${f.name}" value="${o.value}" required>${o.label}</label>`,
    )
    .join('');
  return `<fieldset class="form-field"><legend class="form-label">${f.label}</legend>${options}</fieldset>`;
}

// preamble は文字列か、文字列を返す関数(表示するたびに呼ぶ)
function buildForm(config, { preamble, fields, rowType }) {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: () => `<div class="instructions">${typeof preamble === 'function' ? preamble() : preamble}</div>`,
    html: `<div class="instructions">${fields.map((f) => fieldHtml(f, config)).join('')}</div>`,
    button_label: config.text.formButton,
    data: { row_type: rowType },
    on_finish: (d) => {
      Object.assign(d, formResponseToColumns(d.response, fields, config));
    },
  };
}

export function buildParticipantInfo(config) {
  return buildForm(config, {
    preamble: config.text.participantInfoPreamble,
    fields: config.participantInfoFields,
    rowType: 'participant_info',
  });
}

// retry の印が付いた選択肢(イヤホン・ヘッドホンなし)を選んだら、environmentRetry を出して同じ質問に戻す。
// それ以外はどう答えても先へ進む(除外するかは分析で決める)。答えるたびに1行残し、env_attempt に何回目かを入れる
export function buildEnvironment(config) {
  const text = config.text;
  const fields = config.environmentFields;
  let attempt = 0;
  let retry = false;
  const form = buildForm(config, {
    preamble: () => (retry ? text.environmentRetry : '') + text.environmentPreamble,
    fields,
    rowType: 'environment',
  });
  const toColumns = form.on_finish;
  form.on_finish = (d) => {
    toColumns(d);
    attempt++;
    retry = needsRetry(d, fields);
    d.env_attempt = attempt;
    d.env_retry = retry;
  };
  return { timeline: [form], loop_function: () => retry };
}

// ---- 開始前の注意 ----
export function buildNotice(config) {
  return enterScreen(config.text.preStartNotice, { row_type: 'notice' });
}

// ---- 音量の調整 ----
// 咳払いを何度でも再生できる。再生した回数を volume_plays に残す
export function buildVolumeAdjust(config) {
  const text = config.text;
  let plays = 0;
  return {
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="instructions">${text.volumeAdjust}</div>`,
    choices: [text.volumePlayButton, text.volumeNextButton],
    data: { row_type: 'volume_adjust' },
    on_load: () => {
      plays = 0;
      makeRepeatButton(0, () => {
        plays++;
        playSound('cough', config.soundVolume).catch((err) => console.error(err));
      });
    },
    on_finish: (d) => {
      d.volume_plays = plays;
    },
  };
}

// ---- 左右判定テスト ----
// 1回の挑戦 = 説明 → lrTestPerSide×2 問(各問:音が鳴る → 左/右で答える。「もう一度鳴らす」で聞き直せる)→ 判定。
// 全問正解で先へ。不正解があれば再挑戦(最大 lrTestMaxAttempts 回)。すべて失敗したら onFail() を呼んで終了画面で止める。
// seeds:挑戦ごとの seed(lrTestMaxAttempts 個)
export function buildLrTest(jsPsych, config, seeds, { debug, onFail }) {
  const text = config.text;
  const max = config.lrTestMaxAttempts;
  const tone = {
    hz: config.lrToneHz,
    seconds: config.lrToneSeconds,
    gain: config.lrToneGain,
    rampMs: config.lrToneRampMs,
  };
  // 直前の挑戦の結果(lrNextStep の値)
  const state = { step: null };

  function question(n, i, ear, total, answers) {
    let replays = 0;
    const play = () => playTone(ear, tone).catch((err) => console.error(err));
    const q = text.lrQuestion.replace('{n}', String(i + 1)).replace('{total}', String(total));
    const debugHtml = debug ? `<div class="debug-info">DEBUG 正解: ${ear}</div>` : '';
    return {
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="instructions">${q}${debugHtml}</div>`,
      choices: [text.lrLeft, text.lrRight, text.lrReplay],
      data: { row_type: 'lr_trial', lr_attempt: n, lr_question: i + 1, ear },
      on_load: () => {
        replays = 0;
        play();
        makeRepeatButton(2, () => {
          replays++;
          play();
        });
      },
      on_finish: (d) => {
        d.answer = ['left', 'right'][d.response];
        d.correct = d.answer === ear;
        d.replays = replays;
        answers.push(d.answer);
      },
    };
  }

  function attempt(n) {
    const sequence = makeLrSequence(seeds[n - 1], config);
    const answers = [];
    const intro = n === 1 ? text.lrIntro : text.lrRetry + text.lrIntro;
    const timeline = [enterScreen(intro, { row_type: 'lr_intro', lr_attempt: n })];
    sequence.forEach((ear, i) => timeline.push(question(n, i, ear, sequence.length, answers)));

    let result = null;
    timeline.push({
      type: jsPsychCallFunction,
      func: () => {
        result = scoreLrAttempt(sequence, answers);
        state.step = lrNextStep(n, result.passed, max);
      },
      data: { row_type: 'lr_attempt', lr_attempt: n },
      on_finish: (d) => {
        d.passed = result.passed;
        d.n_correct = result.n_correct;
        d.lr_sequence = sequence.join(',');
        d.lr_next = state.step;
      },
    });

    const node = { timeline };
    if (n > 1) node.conditional_function = () => state.step === 'retry';
    return node;
  }

  const nodes = Array.from({ length: max }, (_, i) => attempt(i + 1));

  // すべて失敗:失敗したことを送ってから終了画面(お礼)で止める。送信に失敗しても止める
  nodes.push({
    timeline: [
      {
        type: jsPsychCallFunction,
        async: true,
        func: () => {
          Promise.resolve()
            .then(onFail)
            .catch((err) => console.error(err))
            .finally(() => jsPsych.abortExperiment(`<div class="instructions">${text.lrFailEnd}</div>`));
        },
        data: { row_type: 'lr_fail' },
      },
    ],
    conditional_function: () => state.step === 'fail',
  });

  return { timeline: nodes };
}
