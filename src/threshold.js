// 閾値のスライディングウィンドウ(DOMに依存しない純粋な関数)。CLAUDE.md「音のルール」の閾値の項。
// 値は config.js から引数で受け取る:
//   thresholdPercentile / thresholdWindowSize / thresholdMinN / minValidRt
//
// 使い方(1試行ごと):
//   const t = computeThreshold(win, trial.congruency, config); // 判定はこの値(入れる前)
//   const { window, in_window } = addToWindow(win, trial, config);
//   win = window;
// ウィンドウは基準ブロックから本番の最後まで同じものを引き継ぐ(練習は入れない)。

// values の p パーセンタイル(0〜100)。線形補間(位置 = (n-1) * p/100)
export function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const pos = ((sorted.length - 1) * p) / 100;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// 空のウィンドウ。congruent / incongruent はそれぞれの直近、all は種類を問わない直近(fallback 用)。
// どれも rt の配列で、古い順に並び、thresholdWindowSize 個までしか持たない
export function createWindow() {
  return { congruent: [], incongruent: [], all: [] };
}

// 有効試行 = 正答、rt >= minValidRt、時間切れでない、音を鳴らした直後の試行でない
export function isValidForWindow({ correct, rt, timed_out, after_sound }, config) {
  return (
    correct === true &&
    timed_out !== true &&
    after_sound !== true &&
    typeof rt === 'number' &&
    rt >= config.minValidRt
  );
}

// その試行の判定に使う閾値。
// 同じ種類の有効試行が thresholdMinN 個以上ならそれだけで計算する。
// 未満なら一致・不一致を合わせた直近 thresholdWindowSize 個で計算し fallback=true。
// 使える試行が0個なら threshold=null
// 戻り値:{ threshold, window_n, fallback }
export function computeThreshold(win, congruency, config) {
  const same = win[congruency];
  if (!same) throw new Error(`congruency が不正です(${congruency})`);
  const fallback = same.length < config.thresholdMinN;
  const values = fallback ? win.all : same;
  return {
    threshold: percentile(values, config.thresholdPercentile),
    window_n: values.length,
    fallback,
  };
}

function pushLimited(list, value, limit) {
  const next = [...list, value];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

// 試行をウィンドウに入れる。無効な試行なら入れずに同じウィンドウを返す。
// trial = { congruency, correct, rt, timed_out, after_sound }
// 戻り値:{ window, in_window }(元のウィンドウは変えない)
export function addToWindow(win, trial, config) {
  if (!isValidForWindow(trial, config)) return { window: win, in_window: false };
  if (!win[trial.congruency]) throw new Error(`congruency が不正です(${trial.congruency})`);
  const size = config.thresholdWindowSize;
  return {
    window: {
      ...win,
      [trial.congruency]: pushLimited(win[trial.congruency], trial.rt, size),
      all: pushLimited(win.all, trial.rt, size),
    },
    in_window: true,
  };
}
