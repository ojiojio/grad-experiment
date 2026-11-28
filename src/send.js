// データの送信(DataPipe → Google Drive)。datapipe-client(index.html で読み込むグローバル DataPipe)の saveData を使う。
// saveData は { ok, status, body } を返す(201 保存 / 202 受付 は ok=true)。
// ここではどの場合も throw せず { ok, status, skipped, error } を返す。

import { makeFileName } from './summary.js';

// csv を filename で送る。config.sendToDataPipe が false(debug)なら送らずに skipped=true
export async function saveCsv(config, filename, csv, client) {
  if (!config.sendToDataPipe) return { ok: false, status: null, skipped: true, error: null };
  if (!client || typeof client.saveData !== 'function') {
    return { ok: false, status: 0, skipped: false, error: 'CLIENT_NOT_LOADED' };
  }
  try {
    const r = await client.saveData({ experiment_id: config.dataPipeExperimentId, filename, data: csv });
    const ok = Boolean(r && r.ok);
    const error = ok ? null : (r && r.body && r.body.error) || null;
    return { ok, status: r ? r.status : 0, skipped: false, error };
  } catch (err) {
    console.error(err);
    return { ok: false, status: 0, skipped: false, error: String(err && err.message ? err.message : err) };
  }
}

function sendAll(jsPsych, config, { pid, startedAt, client }, suffix) {
  const filename = makeFileName(pid, startedAt, suffix);
  return saveCsv(config, filename, jsPsych.data.get().csv(), client === undefined ? globalThis.DataPipe : client);
}

// 本番の各セッションの後:{pid}_{日時}_s{n}.csv
export function sendProgress(jsPsych, config, { pid, startedAt, sessionNum, client }) {
  return sendAll(jsPsych, config, { pid, startedAt, client }, `s${sessionNum}`);
}

// 最後:{pid}_{日時}_final.csv
export function sendFinal(jsPsych, config, { pid, startedAt, client }) {
  return sendAll(jsPsych, config, { pid, startedAt, client }, 'final');
}

// 左右判定テストに3回とも失敗したとき:その時点までのデータを {pid}_{日時}_lrfail.csv で送る
export function sendLrFailure(jsPsych, config, { pid, startedAt, client }) {
  return sendAll(jsPsych, config, { pid, startedAt, client }, 'lrfail');
}
