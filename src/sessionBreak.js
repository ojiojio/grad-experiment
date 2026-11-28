// セッション間(アンケート・途中送信・休憩)のロジック。DOM に依存しない純粋な関数だけを置く。

// survey-likert の response({name: 選んだ位置 0〜nPoints-1})を 1〜nPoints の点数にする。
// 逆転項目もそのままの点数で残す(逆転は分析のときに行う)。全問必須なので未回答は throw。
export function scoreSurvey(response, items, nPoints) {
  const scores = {};
  for (const { name } of items) {
    const v = response ? response[name] : undefined;
    if (!Number.isInteger(v) || v < 0 || v >= nPoints) {
      throw new Error(`アンケートの回答が不正です: ${name}=${v}`);
    }
    scores[name] = v + 1;
  }
  return scores;
}

// 残り時間(ms)を m:ss にする。秒は切り上げ(残り 0.5 秒は 0:01)。0 以下は 0:00
export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// セッション sessionNum の後に入れる画面の並び。最後のセッションの後は休憩なし
export function sessionBreakSteps(sessionNum, sessionsTotal) {
  if (!Number.isInteger(sessionNum) || sessionNum < 1 || sessionNum > sessionsTotal) {
    throw new Error(`セッション番号が不正です: ${sessionNum}`);
  }
  return sessionNum < sessionsTotal ? ['survey', 'send', 'rest'] : ['survey', 'send'];
}
