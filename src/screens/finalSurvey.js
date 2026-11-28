// 全体アンケートの画面(1画面)。回答を列にするロジックは finalSurvey.js に置く。
// jsPsychSurveyHtmlForm は index.html で読み込んだグローバル。

import { makeSoundOrder, canAnswerSound, finalSurveyToColumns } from '../finalSurvey.js';
import { playSound } from '../audio.js';

function likertHtml(name, labels, disabled) {
  const options = labels
    .map(
      (label, i) =>
        `<label class="form-option likert-option"><input type="radio" name="${name}" value="${i + 1}" required` +
        `${disabled ? ' disabled' : ''}>${label}</label>`,
    )
    .join('');
  return `<div class="likert-row">${options}</div>`;
}

// 音は seed で決めた順に「音1」「音2」として出す(どちらが咳払いかは書かない)。
// 再生ボタンを押すまでその音の選択肢は押せない。押さずに進もうとしたら止めて知らせる。
// 再生した回数を fs_plays_{音}、出した順を fs_sound_order に残す
export function buildFinalSurvey(config, seed) {
  const text = config.text;
  const order = makeSoundOrder(seed, config.finalSurveySounds);
  const plays = {};
  let onSubmitCapture = null;

  const soundBlocks = order
    .map((sound, i) => {
      const n = String(i + 1);
      return (
        `<fieldset class="form-field" data-sound="${sound}">` +
        `<legend class="form-label">${text.finalSoundQuestion.replace('{n}', n)}</legend>` +
        `<button type="button" class="jspsych-btn fs-play" data-sound="${sound}">${text.finalSoundPlay.replace('{n}', n)}</button>` +
        `<span class="fs-locked" data-sound="${sound}">${text.finalSoundLocked}</span>` +
        likertHtml(`fs_human_${sound}`, config.likertLabels, true) +
        '</fieldset>'
      );
    })
    .join('');

  const html =
    '<div class="instructions">' +
    text.finalSurveyPreamble +
    '<div id="fs-not-played"></div>' +
    soundBlocks +
    `<fieldset class="form-field"><legend class="form-label">${text.finalTimingQuestion}</legend>` +
    likertHtml('fs_timing', config.likertLabels, false) +
    '</fieldset>' +
    `<fieldset class="form-field"><legend class="form-label">${text.finalInterruptQuestion}</legend>` +
    `<label class="form-option"><input type="radio" name="fs_interrupted" value="yes" required>${text.finalInterruptYes}</label>` +
    `<label class="form-option"><input type="radio" name="fs_interrupted" value="no" required>${text.finalInterruptNo}</label>` +
    `<label class="form-label fs-text-label" for="fs-interrupt-detail">${text.finalInterruptDetail}</label>` +
    '<textarea id="fs-interrupt-detail" name="fs_interrupt_detail" rows="3"></textarea>' +
    '</fieldset>' +
    `<div class="form-field"><label class="form-label" for="fs-free-text">${text.finalFreeText}</label>` +
    '<textarea id="fs-free-text" name="fs_free_text" rows="4"></textarea></div>' +
    '</div>';

  return {
    type: jsPsychSurveyHtmlForm,
    html,
    button_label: text.finalSurveyButton,
    data: { row_type: 'final_survey' },
    on_load: () => {
      for (const sound of order) plays[sound] = 0;
      const form = document.querySelector('#jspsych-survey-html-form');

      for (const button of form.querySelectorAll('.fs-play')) {
        button.addEventListener('click', () => {
          const sound = button.dataset.sound;
          plays[sound]++;
          playSound(sound, config.soundVolume).catch((err) => console.error(err));
          if (canAnswerSound(plays[sound])) {
            for (const input of form.querySelectorAll(`input[name="fs_human_${sound}"]`)) input.disabled = false;
            form.querySelector(`.fs-locked[data-sound="${sound}"]`).textContent = '';
          }
        });
      }

      // 「はい」のときだけ内容を必須にする
      const detail = form.querySelector('#fs-interrupt-detail');
      for (const input of form.querySelectorAll('input[name="fs_interrupted"]')) {
        input.addEventListener('change', () => {
          detail.required = input.value === 'yes' && input.checked;
        });
      }

      // 選択肢が押せない(=未再生)の音は必須チェックの対象外になるので、送信の前に止める。
      // プラグインの submit より先に動くよう、親要素の capture で受ける
      onSubmitCapture = (e) => {
        if (e.target !== form) return;
        if (order.every((s) => canAnswerSound(plays[s]))) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        document.querySelector('#fs-not-played').innerHTML = text.finalSoundNotPlayed;
        window.scrollTo(0, 0);
      };
      document.querySelector('.jspsych-display-element').addEventListener('submit', onSubmitCapture, true);
    },
    on_finish: (d) => {
      document.querySelector('.jspsych-display-element').removeEventListener('submit', onSubmitCapture, true);
      Object.assign(d, finalSurveyToColumns(d.response, config));
      for (const sound of order) d[`fs_plays_${sound}`] = plays[sound];
      d.fs_sound_order = order.join(',');
    },
  };
}
