// セッション間の画面(アンケート → 途中経過の送信 → 休憩)。
// 並びは sessionBreak.js の sessionBreakSteps で決める(最後のセッションの後は休憩なし)。
// jsPsychSurveyLikert / jsPsychCallFunction / jsPsychHtmlKeyboardResponse は index.html で読み込んだグローバル。

import { scoreSurvey, formatRemaining, sessionBreakSteps } from '../sessionBreak.js';

// 5問を1画面に出す。全問必須。回答は1行に sq1〜sq5(1〜5)として残す
export function buildSessionSurvey(config, { sessionNum, condition, soundType }) {
  const items = config.sessionSurveyItems;
  return {
    type: jsPsychSurveyLikert,
    preamble: config.text.sessionSurveyPreamble.replace('{n}', String(sessionNum)),
    questions: items.map((it) => ({
      prompt: it.text,
      name: it.name,
      labels: config.likertLabels,
      required: true,
    })),
    randomize_question_order: false,
    button_label: config.text.surveyButton,
    data: {
      row_type: 'session_survey',
      session_num: sessionNum,
      condition,
      sound_type: soundType,
    },
    on_finish: (d) => {
      Object.assign(d, scoreSurvey(d.response, items, config.likertLabels.length));
    },
  };
}

// 途中経過の送信。send は { ok, status, skipped, error } の Promise を返す関数(send.js)。失敗しても先へ進む。
// 結果は progress_send の行に残す(この行自体は送った CSV には入らない)
export function buildSend(send, sessionNum) {
  let result = null;
  return {
    type: jsPsychCallFunction,
    async: true,
    func: (done) => {
      result = null;
      Promise.resolve()
        .then(send)
        .then((r) => {
          result = r;
        })
        .catch((err) => console.error(err))
        .finally(() => done());
    },
    data: { row_type: 'progress_send', session_num: sessionNum },
    on_finish: (d) => {
      d.send_ok = result ? result.ok : false;
      d.send_status = result ? result.status : null;
      d.send_skipped = result ? result.skipped : false;
      d.send_error = result ? result.error : null;
    },
  };
}

// 休憩:restSeconds 秒のカウントダウン(キーでは進めない)→ 終わったら Enter
export function buildRest(config, sessionNum) {
  const text = config.text;
  const durationMs = config.restSeconds * 1000;
  const html = (ms) => `<div class="instructions">${text.restCountdown.replace('{time}', formatRemaining(ms))}</div>`;
  let timer = null;

  const countdown = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: html(durationMs),
    choices: 'NO_KEYS',
    trial_duration: durationMs,
    data: { row_type: 'rest', rest_phase: 'countdown', session_num: sessionNum },
    on_load: () => {
      const startedAt = performance.now();
      const el = document.querySelector('#jspsych-html-keyboard-response-stimulus');
      timer = setInterval(() => {
        el.innerHTML = html(durationMs - (performance.now() - startedAt));
      }, config.restTickMs);
    },
    on_finish: () => {
      clearInterval(timer);
      timer = null;
    },
  };

  const end = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div class="instructions">${text.restEnd}</div>`,
    choices: ['Enter'],
    data: { row_type: 'rest', rest_phase: 'end', session_num: sessionNum },
  };

  return { timeline: [countdown, end] };
}

// セッション sessionNum の後に入れる画面をまとめる
export function buildSessionBreak(config, { sessionNum, condition, soundType, send }) {
  const builders = {
    survey: () => buildSessionSurvey(config, { sessionNum, condition, soundType }),
    send: () => buildSend(send, sessionNum),
    rest: () => buildRest(config, sessionNum),
  };
  return { timeline: sessionBreakSteps(sessionNum, config.sessionsTotal).map((s) => builders[s]()) };
}
