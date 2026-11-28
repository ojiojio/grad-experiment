// データの送信(S8 で中身を作る)。

// 本番の各セッションの後に呼ぶ途中経過の送信。ファイル名は {pid}_{日時}_s{n}.csv の予定。
// debug のときは送らない判定も S8 でここに入れる。今は何もしない。
export async function sendProgress(jsPsych, config, { pid, startedAt, sessionNum }) {}

// 左右判定テストに3回とも失敗したときの送信(そのことだけを送る)。中身は S8 で作る。今は何もしない。
export async function sendLrFailure(jsPsych, config, { pid, startedAt }) {}
