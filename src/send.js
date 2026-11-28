// データの送信(S8 で中身を作る)。

// 本番の各セッションの後に呼ぶ途中経過の送信。ファイル名は {pid}_{日時}_s{n}.csv の予定。
// debug のときは送らない判定も S8 でここに入れる。今は何もしない。
export async function sendProgress(jsPsych, config, { pid, startedAt, sessionNum }) {}
