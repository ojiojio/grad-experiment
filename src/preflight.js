// 開始前の画面(参加者情報・環境の自己申告・左右判定テスト)のロジック。DOM に依存しない純粋な関数だけを置く。

import { createRng, shuffle } from './stimuli.js';

// 左右判定テストの1回分の順番。左・右を lrTestPerSide 回ずつ、seed で決まるランダムな順に並べる
export function makeLrSequence(seed, config) {
  const n = config.lrTestPerSide;
  const list = [...Array(n).fill('left'), ...Array(n).fill('right')];
  return shuffle(list, createRng(seed));
}

// 1回分の採点。全問正解で passed=true
export function scoreLrAttempt(sequence, answers) {
  if (!Array.isArray(answers) || answers.length !== sequence.length) {
    throw new Error(`左右判定テストの答えの数が合いません: ${answers && answers.length} / ${sequence.length}`);
  }
  const n_correct = sequence.filter((ear, i) => answers[i] === ear).length;
  return { passed: n_correct === sequence.length, n_correct };
}

// attemptNum 回目の結果から次を決める:next = 先へ / retry = もう一度 / fail = 終了
export function lrNextStep(attemptNum, passed, maxAttempts) {
  if (!Number.isInteger(attemptNum) || attemptNum < 1 || attemptNum > maxAttempts) {
    throw new Error(`挑戦の回数が不正です: ${attemptNum}`);
  }
  if (passed) return 'next';
  return attemptNum < maxAttempts ? 'retry' : 'fail';
}

// 年齢:ageMin〜ageMax の整数なら数を返し、そうでなければ null
export function validateAge(value, config) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= config.ageMin && n <= config.ageMax ? n : null;
}

// survey-html-form の response({name: 文字列})を列にする。全問必須なので不正な値は throw
//   fields:config の participantInfoFields / environmentFields
//   type 'age' は数にし、type 'radio' は選んだ選択肢の value をそのまま残す
export function formResponseToColumns(response, fields, config) {
  const out = {};
  for (const f of fields) {
    const v = response ? response[f.name] : undefined;
    if (f.type === 'age') {
      const age = validateAge(v, config);
      if (age === null) throw new Error(`年齢が不正です: ${v}`);
      out[f.name] = age;
    } else if (f.type === 'radio') {
      if (!f.options.some((o) => o.value === v)) throw new Error(`回答が不正です: ${f.name}=${v}`);
      out[f.name] = v;
    } else {
      throw new Error(`知らない種類の項目です: ${f.type}`);
    }
  }
  return out;
}

// 列にした回答の中に、retry の印が付いた選択肢(答え直してもらうもの)があれば true
export function needsRetry(columns, fields) {
  return fields.some(
    (f) => f.type === 'radio' && f.options.some((o) => o.retry && columns[f.name] === o.value),
  );
}
