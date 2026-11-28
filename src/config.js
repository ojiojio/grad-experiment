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

  // 開始前の画面(S7)
  // 参加者情報・環境の自己申告。全問必須。name はデータの列名、value はデータに残す値
  // type:age = 数字入力(ageMin〜ageMax の整数)/ radio = 1つ選ぶ
  ageMin: 18,
  ageMax: 99,
  participantInfoFields: [
    { name: 'age', type: 'age', label: '年齢' },
    {
      name: 'gender',
      type: 'radio',
      label: '性別',
      options: [
        { value: 'male', label: '男性' },
        { value: 'female', label: '女性' },
        { value: 'other', label: 'その他' },
        { value: 'no_answer', label: '回答しない' },
      ],
    },
    {
      name: 'color_vision',
      type: 'radio',
      label: '色の見え方(色覚)に問題がありますか',
      options: [
        { value: 'no_problem', label: '問題なし' },
        { value: 'problem', label: '問題あり' },
      ],
    },
    {
      name: 'hearing',
      type: 'radio',
      label: '聞こえ(聴力)に問題がありますか',
      options: [
        { value: 'no_problem', label: '問題なし' },
        { value: 'problem', label: '問題あり' },
      ],
    },
  ],
  // retry: true の選択肢を選んだら、text.environmentRetry を出して同じ質問に戻す。それ以外はどう答えても記録だけして先へ
  environmentFields: [
    {
      name: 'env_pc',
      type: 'radio',
      label: 'パソコンで実施していますか',
      options: [
        { value: 'yes', label: 'はい' },
        { value: 'no', label: 'いいえ' },
      ],
    },
    {
      name: 'env_quiet',
      type: 'radio',
      label: '静かな部屋にいますか',
      options: [
        { value: 'yes', label: 'はい' },
        { value: 'no', label: 'いいえ' },
      ],
    },
    {
      name: 'env_alone',
      type: 'radio',
      label: '部屋に一人ですか',
      options: [
        { value: 'yes', label: 'はい' },
        { value: 'no', label: 'いいえ' },
      ],
    },
    {
      name: 'env_audio_device',
      type: 'radio',
      label: 'イヤホンとヘッドホンのどちらを使っていますか',
      options: [
        { value: 'earphones', label: 'イヤホン' },
        { value: 'headphones', label: 'ヘッドホン' },
        { value: 'none', label: 'どちらも使っていない', retry: true },
      ],
    },
  ],
  // 左右判定テスト
  lrToneHz: 1000,
  lrToneSeconds: 0.5,
  lrToneGain: 0.3, // 仮
  lrToneRampMs: 10, // 音の始めと終わりの立ち上がり・立ち下がり(プチ音を防ぐ。仮)
  lrTestPerSide: 2, // 左・右それぞれ何回鳴らすか
  lrTestMaxAttempts: 3,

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

  // 全体アンケート(S8)。soundFiles のキー。画面に出す順は seed でランダムに決める
  finalSurveySounds: ['cough', 'nonsocial'],

  // 送信(S8)。DataPipe 経由で Google Drive に保存する
  sendToDataPipe: true,
  dataPipeExperimentId: '8RL3fJrFp1xg',

  // 画面の文言
  text: {
    startMessage:
      '<p>この実験では音を使います。イヤホンかヘッドホンを付けてください。</p>' +
      '<p>ボタンを押すと全画面になります。</p>',
    startButton: 'クリックして開始',
    loading: '<p>準備しています。しばらくお待ちください…</p>',
    ready: '<p>準備ができました。Enter キーを押して進んでください。</p>',

    // 開始前の画面(S7)。すべて仮の文章(研究室の確認後に差し替える)
    consent:
      '<h2>実験の説明</h2>' +
      '<p>この実験では、画面に表示される文字の色をキーで答える課題を行います。</p>' +
      '<p>途中で音が聞こえることがあります。イヤホンかヘッドホンを付けて行ってください。</p>' +
      '<p>参加は自由です。<strong>途中でやめたくなったら、いつでもこのページを閉じてやめることができます。</strong>やめても不利益はありません。</p>' +
      '<p>氏名・メールアドレスなど、個人を特定できる情報は集めません。データは研究の目的にのみ使います。</p>',
    consentCheck: '上の説明を読み、実験に参加することに同意します',
    consentButton: '開始',
    participantInfoPreamble: '<p>あなたについて教えてください(すべて必須)。</p>',
    environmentPreamble: '<p>いまの環境について教えてください(すべて必須)。</p>',
    environmentRetry: '<p class="notice">イヤホンかヘッドホンを付けてから答え直してください。</p>',
    formButton: '次へ',
    preStartNotice:
      '<p>始める前に、次のことをお願いします。</p>' +
      '<ul>' +
      '<li>スマートフォンは手の届かないところに置いてください</li>' +
      '<li>パソコンやスマートフォンの通知をオフにしてください</li>' +
      '<li>実験の途中で中断しないでください</li>' +
      '<li>日本語入力をオフ(半角英数)にしてください</li>' +
      '</ul>' +
      '<p>準備ができたら Enter キーを押してください。</p>',
    volumeAdjust:
      '<p>音量を調整します。下のボタンで音を何度でも再生できます。</p>' +
      '<p><strong>パソコン本体の音量で</strong>、はっきり聞こえて不快でない大きさに合わせてください。</p>' +
      '<p class="notice">ここで合わせたあとは、最後まで音量を変えないでください。</p>',
    volumePlayButton: '音を再生する',
    volumeNextButton: '音量を合わせたので次へ',
    lrIntro:
      '<p>イヤホン・ヘッドホンの左右を確認します。</p>' +
      '<p>「ピー」という音が左右どちらか片方の耳だけから聞こえます。聞こえた方のボタンを押してください。全部で4回です。</p>' +
      '<p>準備ができたら Enter キーを押してください。</p>',
    lrRetry: '<p class="notice">正しく答えられなかった問題がありました。左右が逆になっていないか確認して、もう一度行ってください。</p>',
    // {n} と {total} を置き換えて使う
    lrQuestion: '<p>{n}/{total}:どちらの耳から聞こえましたか?</p>',
    lrLeft: '左',
    lrRight: '右',
    lrReplay: 'もう一度鳴らす',
    lrFailEnd:
      '<p>左右の確認ができなかったため、ここで終了します。</p>' +
      '<p>ご協力ありがとうございました。このページを閉じてください。</p>',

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
    // 全体アンケート(S8)。仮の文章。{n} は音の番号(画面に出す順)
    finalSurveyPreamble: '<p>最後に、実験全体について教えてください。</p>',
    finalSoundPlay: '音{n}を再生する',
    finalSoundQuestion: '音{n}:この音は、人が出した音に聞こえた',
    finalSoundLocked: '(再生すると答えられます)',
    finalSoundNotPlayed: '<p class="notice">再生していない音があります。ボタンで再生してから答えてください。</p>',
    finalTimingQuestion: '音の鳴るタイミングが、自分の反応と関係していると感じた',
    finalInterruptQuestion: '実験の途中で、中断したり他のことをしたりしましたか',
    finalInterruptYes: 'はい',
    finalInterruptNo: 'いいえ',
    finalInterruptDetail: '「はい」の場合、何をしたか書いてください(「はい」なら必須)',
    finalFreeText: '実験について気づいたことや感想があれば、自由に書いてください(任意)',
    finalSurveyButton: '次へ',

    // 終了画面(S8)。仮の文章
    endSending: '<p>データを送信しています。このページを閉じずに、しばらくお待ちください…</p>',
    endOk:
      '<p>データの送信が完了しました。ご協力ありがとうございました。</p>' +
      '<p><strong>このページを閉じて終了してください。</strong></p>',
    endFail:
      '<p class="notice">データを送信できませんでした。</p>' +
      '<p>下のボタンでデータ(CSV)をダウンロードし、実験者に送ってください。そのあと、このページを閉じてください。</p>',
    endDebug: '<p>debug モードのため送信していません。下のボタンでデータ(CSV)をダウンロードできます。</p>',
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
  sendToDataPipe: false,
};

export function getConfig(debug) {
  return debug ? { ...baseConfig, ...debugOverrides } : { ...baseConfig };
}
