// 全体アンケートのロジック。DOM に依存しない純粋な関数だけを置く。

import { createRng, shuffle } from './stimuli.js';

// 音を出す順(config.finalSurveySounds を seed でシャッフル)
export function makeSoundOrder(seed, sounds) {
  return shuffle(sounds, createRng(seed));
}

// その音を1回以上再生していれば答えられる
export function canAnswerSound(plays) {
  return plays > 0;
}

// 5件法の回答('1'〜'n')を数にする。不正なら throw
function toLikert(value, name, nPoints) {
  const s = value === undefined || value === null ? '' : String(value).trim();
  if (!/^\d+$/.test(s)) throw new Error(`アンケートの回答が不正です: ${name}=${value}`);
  const n = Number(s);
  if (n < 1 || n > nPoints) throw new Error(`アンケートの回答が不正です: ${name}=${value}`);
  return n;
}

function toText(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}

// survey-html-form の response({name: 文字列})を列にする。
//   fs_human_{音}・fs_timing:1〜5(全問必須)
//   fs_interrupted:yes/no。yes なら fs_interrupt_detail は必須、no なら空文字にする
//   fs_free_text:任意(空文字可)
export function finalSurveyToColumns(response, config) {
  const r = response || {};
  const nPoints = config.likertLabels.length;
  const out = {};
  for (const sound of config.finalSurveySounds) {
    const name = `fs_human_${sound}`;
    out[name] = toLikert(r[name], name, nPoints);
  }
  out.fs_timing = toLikert(r.fs_timing, 'fs_timing', nPoints);
  if (r.fs_interrupted !== 'yes' && r.fs_interrupted !== 'no') {
    throw new Error(`アンケートの回答が不正です: fs_interrupted=${r.fs_interrupted}`);
  }
  out.fs_interrupted = r.fs_interrupted;
  const detail = toText(r.fs_interrupt_detail);
  if (r.fs_interrupted === 'yes' && detail === '') {
    throw new Error('中断の内容が書かれていません');
  }
  out.fs_interrupt_detail = r.fs_interrupted === 'yes' ? detail : '';
  out.fs_free_text = toText(r.fs_free_text);
  return out;
}
