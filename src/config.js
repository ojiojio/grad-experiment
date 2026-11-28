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

  // 試行(S3)
  responseTimeoutMs: 5000, // 単語を表示する最大時間。これを過ぎたら時間切れ
  itiMs: 1000, // 試行間の黒い画面
  feedbackMs: 800, // 練習の ○/×/時間切れ の表示時間
  practiceTrials: 20,
  practicePassRate: 0.7, // 練習の正答率がこれ未満なら説明に戻ってやり直す
  practiceMaxAttempts: 2, // 練習は最大2回(2回目は結果に関係なく先へ)
  baselineTrials: 40,

  // 閾値のスライディングウィンドウ(S3)
  thresholdPercentile: 90, // 直近の反応時間の何パーセンタイルを閾値にするか
  thresholdWindowSize: 20, // 同じ種類(一致/不一致)の直近何個を使うか
  thresholdMinN: 8, // これ未満なら一致・不一致を合わせて計算する(threshold_fallback=true)
  minValidRt: 200, // これ未満の rt はウィンドウに入れない(ms)

  // 本番
  sessionsTotal: 5,
  mainTrialsPerSession: 100,
  soundExcludeFirst: 10, // 最初のこの試行数の直後は鳴らさない
  soundExcludeLast: 10, // 最後のこの試行数の直後は鳴らさない
  soundRefractoryTrials: 10, // 鳴らしたあと、この試行数は鳴らさない
  nonContingentCount: 5, // 非随伴で1セッションに鳴らす回数(仮。CLAUDE.md「未決定」)
  soundVolume: 1.0, // 再生の音量(固定。参加者には PC 本体の音量で調整してもらう)
  restSeconds: 120, // セッション間の休憩(最後のセッションの後は休憩なし)
  restTickMs: 250, // 休憩のカウントダウン表示を更新する間隔

  // 各セッション後のアンケート(S6)。5件法・全問必須。文言は CLAUDE.md「アンケート」のまま。
  // name はデータの列名(値は 1〜5)。reversed は逆転項目の印で、画面には出さない(逆転は分析で行う)
  sessionSurveyItems: [
    { name: 'sq1', text: 'このセッション中、誰かがそばにいるように感じた', reversed: false },
    { name: 'sq2', text: '音(または特に何も)が作業の妨げになった', reversed: false },
    { name: 'sq3', text: '一人で作業しているという感覚が強かった', reversed: true },
    { name: 'sq4', text: '課題に集中して取り組めた', reversed: false },
    { name: 'sq5', text: '気が散ることなく落ち着いて作業できた', reversed: true },
  ],
  // 5件法の選択肢(左から 1〜5)。文言は両端だけ
  likertLabels: ['1<br>全くそう思わない', '2', '3', '4', '5<br>とてもそう思う'],

  // 条件(S5)。soundType は soundFiles のキーで、sound_type 列の値にもなる
  // mode:none = 鳴らさない / contingent = 随伴(rt > 閾値)/ noncontingent = 非随伴(決めた位置)
  conditions: {
    silent: { soundType: 'none', mode: 'none' },
    cough_c: { soundType: 'cough', mode: 'contingent' },
    cough_nc: { soundType: 'cough', mode: 'noncontingent' },
    nonsoc_c: { soundType: 'nonsocial', mode: 'contingent' },
    nonsoc_nc: { soundType: 'nonsocial', mode: 'noncontingent' },
  },
  // 条件の順番(Williams計画)。URL の order → 5セッションの条件
  conditionOrders: {
    1: ['silent', 'cough_c', 'nonsoc_nc', 'cough_nc', 'nonsoc_c'],
    2: ['cough_c', 'cough_nc', 'silent', 'nonsoc_c', 'nonsoc_nc'],
    3: ['cough_nc', 'nonsoc_c', 'cough_c', 'nonsoc_nc', 'silent'],
    4: ['nonsoc_c', 'nonsoc_nc', 'cough_nc', 'silent', 'cough_c'],
    5: ['nonsoc_nc', 'silent', 'nonsoc_c', 'cough_c', 'cough_nc'],
    6: ['nonsoc_c', 'cough_nc', 'nonsoc_nc', 'cough_c', 'silent'],
    7: ['nonsoc_nc', 'nonsoc_c', 'silent', 'cough_nc', 'cough_c'],
    8: ['silent', 'nonsoc_nc', 'cough_c', 'nonsoc_c', 'cough_nc'],
    9: ['cough_c', 'silent', 'cough_nc', 'nonsoc_nc', 'nonsoc_c'],
    10: ['cough_nc', 'cough_c', 'nonsoc_c', 'silent', 'nonsoc_nc'],
  },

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
    ready: '<p>準備ができました。Enter キーを押して進んでください。</p>',

    // ストループ課題(仮の文章。あとで差し替える)
    practiceIntro:
      '<p>画面の中央に色の名前が表示されます。<br>' +
      '<strong>文字の意味ではなく、文字の色</strong>に対応するキーをできるだけ速く、正確に押してください。</p>' +
      '<p>D = あか / F = あお / J = みどり / K = きいろ<br>(対応表は画面の下にずっと表示されます)</p>' +
      '<p>まず練習をします。押すたびに正解なら ○、まちがいなら × が出ます。</p>' +
      '<p>準備ができたら Enter キーを押してください。</p>',
    practiceRetry: '<p class="notice">正答率が低かったので、もう一度練習します。</p>',
    baselineIntro:
      '<p>練習は終わりです。</p>' +
      '<p>ここからは ○ や × は出ません。同じように、文字の色に対応するキーをできるだけ速く、正確に押してください。</p>' +
      '<p>準備ができたら Enter キーを押してください。</p>',
    feedbackCorrect: '○',
    feedbackWrong: '×',
    feedbackTimeout: '時間切れ',
    // {n} と {total} を置き換えて使う。どんな音が鳴るかは伝えない
    sessionStart: '<p>セッション{n}/{total}を始めます。準備ができたらEnter</p>',
    // セッション間(S6)。{n} はセッション番号、{time} は残り時間(m:ss)。仮の文章
    sessionSurveyPreamble: '<p>セッション{n}について、あてはまるものを選んでください(すべて必須)。</p>',
    surveyButton: '次へ',
    restCountdown:
      '<p>休憩です。そのまま少し休んでください(スキップはできません)。</p>' +
      '<p class="rest-time">残り {time}</p>',
    restEnd: '<p>休憩は終わりです。準備ができたらEnter</p>',
    // 終了画面(仮の文章。S8 で送信と合わせて差し替える)
    mainEnd:
      '<p>ここまでです。ボタンを押してデータ(CSV)をダウンロードしてから、このページを閉じてください。</p>',
    downloadButton: 'データをダウンロード(CSV)',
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
  nonContingentCount: 2, // 試行6〜25・休み10試行では最大2回
  restSeconds: 5,
  sendToOSF: false,
};

export function getConfig(debug) {
  return debug ? { ...baseConfig, ...debugOverrides } : { ...baseConfig };
}
