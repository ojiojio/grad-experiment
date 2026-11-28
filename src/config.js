// 調整する可能性がある値はすべてここに置く(CLAUDE.md「守ること」)。
// debug=1 のときは debugOverrides で上書きされる。

export const baseConfig = {
  // URL
  pidPattern: /^P\d{2}$/,
  orderMin: 1,
  orderMax: 10,

  // 環境
  // userAgentData.brands が使えるときはこの名前で判定する
  allowedBrandNames: ['Google Chrome', 'Microsoft Edge'],
  // UA文字列で判定するとき、Chrome/ を含んでいても止めるもの
  excludedChromiumTokens: ['OPR/', 'YaBrowser/', 'SamsungBrowser/', 'Vivaldi/', 'Brave/'],
  // スマホ・タブレットとみなす UA の文字列
  mobileTokens: ['Android', 'iPhone', 'iPad', 'iPod', 'Mobile', 'CriOS', 'EdgiOS'],
  minScreenWidth: 1000,

  // 音
  soundFiles: {
    cough: 'audio/throatclearingStereo.wav',
    nonsocial: 'audio/nonsocialStereo.wav',
  },

  // ストループ課題の刺激(S2)
  // id はデータの color 列、word は word 列、key は正解キー(jsPsych の key は小文字)
  stroopColors: [
    { id: 'red', word: 'あか', hex: '#FF3333', key: 'd' },
    { id: 'blue', word: 'あお', hex: '#3399FF', key: 'f' },
    { id: 'green', word: 'みどり', hex: '#33CC33', key: 'j' },
    { id: 'yellow', word: 'きいろ', hex: '#FFEE00', key: 'k' },
  ],
  congruentRatio: 0.5, // 一致試行の割合(練習・基準・本番で共通)
  maxRunLength: 2, // 文字色・単語が同じでよい連続回数の上限(3回連続は禁止)
  maxCongruencyRun: 4, // 一致・不一致が同じでよい連続回数の上限(5回連続は禁止)

  // 閾値のスライディングウィンドウ(S3)
  thresholdPercentile: 90, // 直近の反応時間の何パーセンタイルを閾値にするか
  thresholdWindowSize: 20, // 同じ種類(一致/不一致)の直近何個を使うか
  thresholdMinN: 8, // これ未満なら一致・不一致を合わせて計算する(threshold_fallback=true)
  minValidRt: 200, // これ未満の rt はウィンドウに入れない(ms)

  // 本番(S4以降で使う)
  mainTrialsPerSession: 100,
  soundExcludeFirst: 10,
  soundExcludeLast: 10,
  restSeconds: 120,

  // 送信(S8で使う)
  sendToOSF: true,
  dataPipeExperimentId: '', // 未取得の間は空

  // 画面の文言
  text: {
    startMessage:
      '<p>この実験では音を使います。イヤホンかヘッドホンを付けてください。</p>' +
      '<p>ボタンを押すと全画面になります。</p>',
    startButton: 'クリックして開始',
    loading: '<p>準備しています。しばらくお待ちください…</p>',
    ready: '<p>準備完了</p>',
    errorTitle: 'この実験を開始できません',
    errorInvalidUrl:
      'URLが正しくありません。受け取ったURLをそのまま開いているか確認してください。',
    errorMobile:
      'スマートフォン・タブレットでは実施できません。パソコンで開いてください。',
    errorBrowser:
      'このブラウザには対応していません。パソコンの Google Chrome か Microsoft Edge で開いてください。',
    errorScreen:
      '画面の幅が足りません(横1000ピクセル以上が必要です)。より大きな画面のパソコンで開いてください。',
    errorAudio:
      '音声ファイルを読み込めませんでした。インターネット接続を確認して、ページを開き直してください。',
  },
};

export const debugOverrides = {
  mainTrialsPerSession: 30,
  soundExcludeFirst: 5,
  soundExcludeLast: 5,
  restSeconds: 5,
  sendToOSF: false,
};

export function getConfig(debug) {
  return debug ? { ...baseConfig, ...debugOverrides } : { ...baseConfig };
}
