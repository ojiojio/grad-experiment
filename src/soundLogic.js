// 音を鳴らすタイミングの判定(DOMに依存しない純粋な関数)。CLAUDE.md「音のルール」。
// 値は config.js から引数で受け取る:soundExcludeFirst / soundExcludeLast / soundRefractoryTrials
//
// would_trigger(随伴なら鳴らしていたか)は全条件で記録する。would_trigger=true の試行を
// 「仮に鳴らした」とみなして lastPlayedTrial に入れ、休みを数える(S4 と同じ)。
// 実際に鳴らすか(sound_played)は条件で決まり、would_trigger とは別に数える(S5)。

import { createRng } from './stimuli.js';

// 試行 trialNum(1始まり)の直後に鳴らせる位置か。
// 鳴らせるのは soundExcludeFirst+1 〜 nTrials-soundExcludeLast の直後だけ。
// 鳴らしたあと soundRefractoryTrials 試行は鳴らさない(次は lastPlayedTrial + soundRefractoryTrials + 1 から)
export function isEligiblePosition(trialNum, nTrials, lastPlayedTrial, config) {
  if (trialNum <= config.soundExcludeFirst) return false;
  if (trialNum > nTrials - config.soundExcludeLast) return false;
  if (lastPlayedTrial !== null && trialNum <= lastPlayedTrial + config.soundRefractoryTrials) return false;
  return true;
}

// 随伴なら鳴らすか:鳴らせる位置で、rt > 閾値(時間切れは含める。正誤は見ない)。
// 閾値が null(計算できない)なら鳴らさない
export function wouldTrigger({ rt, timed_out, threshold }, eligible) {
  if (!eligible) return false;
  if (threshold === null) return false;
  if (timed_out) return true;
  return typeof rt === 'number' && rt > threshold;
}

// (a) 随伴の判定:試行 trialNum の直後に鳴らすか。
// 鳴らせる位置で、rt > その試行の閾値(時間切れは含める)。lastPlayedTrial は直前に鳴らした試行(なければ null)
export function decideContingent({ trialNum, nTrials, rt, timed_out, threshold, lastPlayedTrial }, config) {
  const eligible = isEligiblePosition(trialNum, nTrials, lastPlayedTrial, config);
  return wouldTrigger({ rt, timed_out, threshold }, eligible);
}

// 非随伴の位置を置ける範囲と間隔(随伴と同じ制約)。minGap は隣り合う位置の差の最小値
export function nonContingentRange(nTrials, config) {
  return {
    from: config.soundExcludeFirst + 1,
    to: nTrials - config.soundExcludeLast,
    minGap: config.soundRefractoryTrials + 1,
  };
}

// (b) 非随伴の位置:from〜to の中から、どの2つも minGap 以上離れた count 個の試行番号を昇順で返す。
// 条件を満たす並びの中から一様に選ぶ(必ず count 個になる)。
// 間隔の分を詰めた m = (to-from+1) - (count-1)*(minGap-1) 個から count 個を選び、i 番目に i*(minGap-1) を足して戻す。
// 置けない回数ならエラー
export function generateNonContingentPositions({ from, to, minGap, count, seed }) {
  if (!Number.isInteger(count) || count < 0) throw new Error(`回数が不正です(${count})`);
  const m = to - from + 1 - (count - 1) * (minGap - 1);
  if (count > 0 && m < count) {
    throw new Error(`試行${from}〜${to}・間隔${minGap}以上では ${count} 回置けません`);
  }
  const rng = createRng(seed);
  // 0〜m-1 から count 個を重複なく選ぶ(Fisher-Yates の途中まで)
  const pool = Array.from({ length: m }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (m - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool
    .slice(0, count)
    .sort((a, b) => a - b)
    .map((y, i) => from + y + i * (minGap - 1));
}

// セッションの始めに作り直す状態。
// lastWouldTrigger:would_trigger の休みを数えるための直前の試行。prevPlayed:直前の試行で実際に鳴らしたか
export function createSoundState() {
  return { lastWouldTrigger: null, prevPlayed: false };
}

// 1試行ぶんの処理。mode は 'none' | 'contingent' | 'noncontingent'、positions は非随伴の位置。
// 戻り値:{ would_trigger, sound_played, after_sound, state }(元の state は変えない)
//   after_sound:直前の試行で実際に鳴らしたか(true ならこの試行はウィンドウに入れない)
export function soundStep(state, { trialNum, nTrials, rt, timed_out, threshold }, { mode, positions = [] }, config) {
  const would_trigger = decideContingent(
    { trialNum, nTrials, rt, timed_out, threshold, lastPlayedTrial: state.lastWouldTrigger },
    config,
  );
  let sound_played;
  if (mode === 'contingent') sound_played = would_trigger;
  else if (mode === 'noncontingent') sound_played = positions.includes(trialNum);
  else if (mode === 'none') sound_played = false;
  else throw new Error(`mode が不正です(${mode})`);
  return {
    would_trigger,
    sound_played,
    after_sound: state.prevPlayed,
    state: {
      lastWouldTrigger: would_trigger ? trialNum : state.lastWouldTrigger,
      prevPlayed: sound_played,
    },
  };
}
