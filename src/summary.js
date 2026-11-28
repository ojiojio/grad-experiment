// 送信のファイル名と、最後に入れる row_type=summary の行。DOM に依存しない純粋な関数だけを置く。

// {pid}_{日時}_{suffix}.csv(suffix:s1〜s5 / final / lrfail)
export function makeFileName(pid, startedAt, suffix) {
  return `${pid}_${startedAt}_${suffix}.csv`;
}

const pick = (row, name) => (row && row[name] !== undefined ? row[name] : null);

// summary 行の列を作る。
//   rows:jsPsych の全データ(values())
//   interactions:jsPsych の interaction data(values())。fullscreenexit / blur を数える
//   baselineThresholds:基準ブロック終了時の computeThreshold の結果 { congruent, incongruent }(なければ null)
//   meta:{ userAgent, screenWidth, screenHeight, startedAt, endedAt, seed, debug }
export function buildSummaryRow({ rows, interactions, baselineThresholds, meta, config }) {
  const out = { row_type: 'summary' };

  for (const c of ['congruent', 'incongruent']) {
    const t = baselineThresholds ? baselineThresholds[c] : null;
    out[`baseline_threshold_${c}`] = pick(t, 'threshold');
    out[`baseline_window_n_${c}`] = pick(t, 'window_n');
    out[`baseline_fallback_${c}`] = pick(t, 'fallback');
  }

  for (let n = 1; n <= config.sessionsTotal; n++) {
    const trials = rows.filter((r) => r.block === 'main' && r.session_num === n);
    out[`s${n}_condition`] = trials.length ? trials[0].condition : null;
    out[`s${n}_trials`] = trials.length;
    out[`s${n}_played`] = trials.filter((r) => r.sound_played === true).length;
    out[`s${n}_would_trigger`] = trials.filter((r) => r.would_trigger === true).length;
  }

  const info = rows.find((r) => r.row_type === 'participant_info');
  for (const f of config.participantInfoFields) out[f.name] = pick(info, f.name);

  const envRows = rows.filter((r) => r.row_type === 'environment');
  const env = envRows[envRows.length - 1];
  for (const f of config.environmentFields) out[f.name] = pick(env, f.name);
  out.env_attempts = envRows.length;

  out.lr_attempts = rows.filter((r) => r.row_type === 'lr_attempt').length;
  out.fullscreen_exits = interactions.filter((e) => e.event === 'fullscreenexit').length;
  out.blurs = interactions.filter((e) => e.event === 'blur').length;

  out.user_agent = meta.userAgent;
  out.screen_width = meta.screenWidth;
  out.screen_height = meta.screenHeight;
  out.started_at = meta.startedAt;
  out.ended_at = meta.endedAt;
  out.seed = meta.seed;
  out.debug = meta.debug;
  return out;
}
