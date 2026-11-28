// ストループ課題の試行リストを作る(DOMに依存しない純粋な関数)。
// 値は config.js から引数で受け取る。

const MAX_ATTEMPTS = 1000;

// ---- 乱数 ----
// mulberry32。seed(32bit整数)が同じなら同じ列を返す。値は 0 以上 1 未満
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// seed を渡されなかったときに使う 32bit 整数
export function makeSeed() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0];
}

export function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// items にできるだけ均等に total 回を割り振る。
// floor(total / 個数) 回ずつ使い、余りの分は重ならないようにランダムに選んで 1 回ずつ足す
function spreadEvenly(items, total, rng) {
  const base = Math.floor(total / items.length);
  const extra = new Set(shuffle(items, rng).slice(0, total % items.length));
  const out = [];
  for (const item of items) {
    const n = base + (extra.has(item) ? 1 : 0);
    for (let i = 0; i < n; i++) out.push(item);
  }
  return out;
}

// 直前の limit 試行がすべて同じ値なら、同じ値の候補は置けない
function breaksRun(sequence, candidate, field, limit) {
  if (sequence.length < limit) return false;
  for (let i = sequence.length - limit; i < sequence.length; i++) {
    if (sequence[i][field] !== candidate[field]) return false;
  }
  return true;
}

// 山から1つずつランダムに引き、文字色・単語・一致/不一致が連続しすぎる候補は除く。行き詰まったら null
function orderOnce(pool, maxRunLength, maxCongruencyRun, rng) {
  const rest = pool.slice();
  const sequence = [];
  while (rest.length > 0) {
    const ok = [];
    for (let i = 0; i < rest.length; i++) {
      const c = rest[i];
      if (breaksRun(sequence, c, 'color', maxRunLength)) continue;
      if (breaksRun(sequence, c, 'word', maxRunLength)) continue;
      if (breaksRun(sequence, c, 'congruency', maxCongruencyRun)) continue;
      ok.push(i);
    }
    if (ok.length === 0) return null;
    const pick = ok[Math.floor(rng() * ok.length)];
    sequence.push(rest[pick]);
    rest.splice(pick, 1);
  }
  return sequence;
}

// 試行リストを作る。
//   nTrials:試行数 / congruentRatio:一致の割合 / colors:config.stroopColors
//   maxRunLength:同じ文字色・単語が続いてよい回数
//   maxCongruencyRun:一致・不一致が続いてよい回数 / seed:省略すると自動で作る
// 戻り値:{ seed, trials }。trials[i] = { trial_num, word, color, congruency, correct_key }
export function generateTrials({ nTrials, congruentRatio, colors, maxRunLength, maxCongruencyRun, seed }) {
  const nCongruent = nTrials * congruentRatio;
  if (!Number.isInteger(nTrials) || nTrials <= 0 || !Number.isInteger(nCongruent)) {
    throw new Error(`一致試行の数が整数になりません(nTrials=${nTrials}, congruentRatio=${congruentRatio})`);
  }
  for (const [name, v] of [['maxRunLength', maxRunLength], ['maxCongruencyRun', maxCongruencyRun]]) {
    if (!Number.isInteger(v) || v < 1) throw new Error(`${name} は1以上の整数にしてください(${v})`);
  }
  const nIncongruent = nTrials - nCongruent;
  const usedSeed = seed === undefined || seed === null ? makeSeed() : seed;
  const rng = createRng(usedSeed);

  // 一致:4色をできるだけ均等に
  const congruent = spreadEvenly(colors, nCongruent, rng).map((c) => ({
    word: c.word,
    color: c.id,
    congruency: 'congruent',
    correct_key: c.key,
  }));

  // 不一致:単語と色の12通りの組をできるだけ均等に
  const pairs = [];
  for (const w of colors) {
    for (const c of colors) {
      if (w.id !== c.id) pairs.push({ word: w.word, color: c });
    }
  }
  const incongruent = spreadEvenly(pairs, nIncongruent, rng).map((p) => ({
    word: p.word,
    color: p.color.id,
    congruency: 'incongruent',
    correct_key: p.color.key,
  }));

  const pool = [...congruent, ...incongruent];
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const sequence = orderOnce(pool, maxRunLength, maxCongruencyRun, rng);
    if (sequence) {
      return {
        seed: usedSeed,
        trials: sequence.map((t, i) => ({ trial_num: i + 1, ...t })),
      };
    }
  }
  throw new Error(`連続の条件を満たす並びを作れませんでした(nTrials=${nTrials}, seed=${usedSeed})`);
}
