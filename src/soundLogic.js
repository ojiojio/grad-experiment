// 音を鳴らすタイミングの判定(DOMに依存しない純粋な関数)。CLAUDE.md「音のルール」。
// 値は config.js から引数で受け取る:soundExcludeFirst / soundExcludeLast / soundRefractoryTrials
//
// S4 では would_trigger(随伴なら鳴らしていたか)の記録にだけ使う。
// would_trigger=true の試行を「仮に鳴らした」とみなして lastPlayedTrial に入れ、休みを数える。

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
