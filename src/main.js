import { baseConfig, getConfig } from './config.js';
import { parseParams, checkEnvironment } from './checks.js';
import { createRng, makeSeed } from './stimuli.js';
import { createWindow, computeThreshold } from './threshold.js';
import { buildPractice, buildBaseline, buildMainSession } from './screens/stroop.js';
import { audio, unlockAudio, loadSounds } from './audio.js';
import { nonContingentRange, generateNonContingentPositions, createSoundState } from './soundLogic.js';
import { buildSessionBreak } from './screens/sessionBreak.js';
import { sendProgress, sendLrFailure, sendFinal } from './send.js';
import { makeFileName, buildSummaryRow } from './summary.js';
import { buildFinalSurvey } from './screens/finalSurvey.js';
import {
  buildConsent,
  buildParticipantInfo,
  buildEnvironment,
  buildNotice,
  buildVolumeAdjust,
  buildLrTest,
} from './screens/preflight.js';

// ファイル名に使う日時(YYYYMMDD_HHMMSS、端末の時刻)
function formatDateTime(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// ---- エラー画面(jsPsych を使わずに表示して止める) ----
function showError(text, message) {
  document.body.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'error-screen';
  const title = document.createElement('h1');
  title.textContent = text.errorTitle;
  const body = document.createElement('p');
  body.textContent = message;
  box.append(title, body);
  document.body.append(box);
}

// ---- 起動 ----
function main() {
  const params = parseParams(location.search, baseConfig);
  if (!params.ok) {
    showError(baseConfig.text, baseConfig.text.errorInvalidUrl);
    return;
  }

  const config = getConfig(params.debug);
  const text = config.text;

  const env = checkEnvironment(navigator, screen, config);
  if (!env.ok) {
    const messages = {
      mobile: text.errorMobile,
      browser: text.errorBrowser,
      screen: text.errorScreen,
    };
    showError(text, messages[env.reason]);
    return;
  }

  const jsPsych = initJsPsych();
  // seed は1つだけ作ってデータに残し、各ブロックの刺激の seed はここから決める
  const seed = makeSeed();
  const startedDate = new Date();
  const startedAt = formatDateTime(startedDate);
  const seedRng = createRng(seed);
  const nextSeed = () => Math.floor(seedRng() * 4294967296);
  jsPsych.data.addProperties({
    participant_id: params.pid,
    order: params.order,
    debug: params.debug,
    seed,
  });

  // 閾値のウィンドウ。基準ブロックで埋め、本番の最後まで引き継ぐ。
  // sound は would_trigger の休みと「直前に鳴らしたか」を持つ(セッションごとに作り直す)
  const thresholdState = { window: createWindow(), sound: createSoundState() };

  const start = {
    type: jsPsychFullscreen,
    fullscreen_mode: true,
    message: text.startMessage,
    button_label: text.startButton,
    on_load: () => {
      // 全画面にするのと同じクリックで AudioContext を有効にする
      const button = document.querySelector('#jspsych-fullscreen-btn');
      button.addEventListener('click', unlockAudio, { once: true });
    },
  };

  const loading = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: text.loading,
    choices: 'NO_KEYS',
    on_load: () => {
      loadSounds(config.soundFiles)
        .then(() => jsPsych.finishTrial())
        .catch((err) => {
          console.error(err);
          jsPsych.abortExperiment(`<p class="error-screen">${text.errorAudio}</p>`);
        });
    },
  };

  const ready = {
    type: jsPsychHtmlKeyboardResponse,
    choices: ['Enter'],
    stimulus: () => {
      if (!params.debug) return text.ready;
      const durations = Object.entries(audio.buffers)
        .map(([name, b]) => `${name}: ${b.duration.toFixed(3)}秒(${b.length}サンプル, ${b.numberOfChannels}ch, ${b.sampleRate}Hz)`)
        .join('<br>');
      return (
        text.ready +
        '<div class="debug-info">' +
        `DEBUG<br>pid=${params.pid} / order=${params.order} / debug=${params.debug} / seed=${seed}<br>` +
        `mainTrialsPerSession=${config.mainTrialsPerSession} / restSeconds=${config.restSeconds} / sendToDataPipe=${config.sendToDataPipe}<br>` +
        `AudioContext: ${audio.context.state}<br>${durations}` +
        '</div>'
      );
    },
  };

  // 開始前の画面(S7):説明と同意 → 参加者情報 → 環境の自己申告 → 開始前の注意 → 音量の調整 → 左右判定テスト
  const lrSeeds = Array.from({ length: config.lrTestMaxAttempts }, nextSeed);
  const preflight = {
    timeline: [
      buildConsent(config),
      buildParticipantInfo(config),
      buildEnvironment(config),
      buildNotice(config),
      buildVolumeAdjust(config),
      buildLrTest(jsPsych, config, lrSeeds, {
        debug: params.debug,
        onFail: () => sendLrFailure(jsPsych, config, { pid: params.pid, startedAt }),
      }),
    ],
  };

  const practiceSeeds = Array.from({ length: config.practiceMaxAttempts }, nextSeed);
  const practice = buildPractice(jsPsych, config, practiceSeeds);
  const baseline = buildBaseline(config, thresholdState, nextSeed());
  // summary 行と debug 表示用に、基準ブロック終了時の閾値(一致/不一致)を残しておく
  let baselineThresholds = null;
  baseline.on_timeline_finish = () => {
    const win = thresholdState.window;
    baselineThresholds = {
      congruent: computeThreshold(win, 'congruent', config),
      incongruent: computeThreshold(win, 'incongruent', config),
    };
  };

  // 本番:order の順で sessionsTotal セッション。
  // 各セッションの後に アンケート → 途中経過の送信 → 休憩(最後のセッションの後は休憩なし)
  const sessions = config.conditionOrders[params.order].map((condition, i) => {
    const { soundType, mode } = config.conditions[condition];
    const positions =
      mode === 'noncontingent'
        ? generateNonContingentPositions({
            ...nonContingentRange(config.mainTrialsPerSession, config),
            count: config.nonContingentCount,
            seed: nextSeed(),
          })
        : [];
    const sessionNum = i + 1;
    const session = buildMainSession(config, thresholdState, nextSeed(), {
      sessionNum,
      condition,
      soundType,
      mode,
      positions,
    });
    const afterSession = buildSessionBreak(config, {
      sessionNum,
      condition,
      soundType,
      send: () => sendProgress(jsPsych, config, { pid: params.pid, startedAt, sessionNum }),
    });
    return { timeline: [session, afterSession] };
  });

  // 全体アンケート → summary 行 → 終了画面
  const finalSurvey = buildFinalSurvey(config, nextSeed());

  const summary = {
    type: jsPsychCallFunction,
    func: () => {},
    data: { row_type: 'summary' },
    on_finish: (d) => {
      Object.assign(
        d,
        buildSummaryRow({
          rows: jsPsych.data.get().values(),
          interactions: jsPsych.data.getInteractionData().values(),
          baselineThresholds,
          meta: {
            userAgent: navigator.userAgent,
            screenWidth: screen.width,
            screenHeight: screen.height,
            startedAt: startedDate.toISOString(),
            endedAt: new Date().toISOString(),
            seed,
            debug: params.debug,
          },
          config,
        }),
      );
    },
  };

  // 終了画面:最終データを送り、完了してから「閉じてOK」を出す。
  // 失敗したとき・debug(送らない)のときは CSV のダウンロードボタンを出す(何度でも押せる)
  const fileName = makeFileName(params.pid, startedAt, 'final');
  const debugHtml = () => {
    if (!params.debug) return '';
    const fmt = (c) => {
      const t = baselineThresholds && baselineThresholds[c];
      if (!t) return `${c}: なし`;
      return `${c}: ${t.threshold === null ? 'null' : t.threshold.toFixed(1)}ms(n=${t.window_n}, fallback=${t.fallback})`;
    };
    const list = (rows) => rows.select('trial_num').values.join(', ') || 'なし';
    const lines = config.conditionOrders[params.order].map((condition, i) => {
      const rows = jsPsych.data.get().filter({ block: 'main', session_num: i + 1 });
      const played = rows.filter({ sound_played: true });
      const triggers = rows.filter({ would_trigger: true });
      const survey = jsPsych.data.get().filter({ row_type: 'session_survey', session_num: i + 1 }).values()[0];
      const answers = survey ? config.sessionSurveyItems.map((it) => `${it.name}=${survey[it.name]}`).join(' ') : 'なし';
      const sent = jsPsych.data.get().filter({ row_type: 'progress_send', session_num: i + 1 }).values()[0];
      const sendInfo = sent ? `ok=${sent.send_ok} skipped=${sent.send_skipped}` : 'なし';
      return (
        `S${i + 1} ${condition}: ${rows.count()} 試行 / 再生 ${played.count()} 回(${list(played)})` +
        ` / would_trigger ${triggers.count()} 回(${list(triggers)}) / アンケート ${answers} / 途中送信 ${sendInfo}`
      );
    });
    const fs = jsPsych.data.get().filter({ row_type: 'final_survey' }).values()[0];
    const fsInfo = fs
      ? `順=${fs.fs_sound_order} cough=${fs.fs_human_cough}(再生${fs.fs_plays_cough}) nonsocial=${fs.fs_human_nonsocial}` +
        `(再生${fs.fs_plays_nonsocial}) timing=${fs.fs_timing} 中断=${fs.fs_interrupted}`
      : 'なし';
    return (
      '<div class="debug-info">DEBUG 基準ブロック終了時の閾値<br>' +
      `${fmt('congruent')}<br>${fmt('incongruent')}<br>` +
      `${lines.join('<br>')}<br>全体アンケート ${fsInfo}<br>` +
      `ファイル名: ${fileName}</div>`
    );
  };

  const end = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div class="instructions" id="end-screen">${text.endSending}</div>`,
    choices: 'NO_KEYS',
    on_load: () => {
      const box = document.querySelector('#end-screen');
      sendFinal(jsPsych, config, { pid: params.pid, startedAt }).then((result) => {
        if (result.ok) {
          box.innerHTML = text.endOk + debugHtml();
          return;
        }
        if (!result.skipped) console.error('最終データを送信できませんでした', result);
        box.innerHTML =
          (result.skipped ? text.endDebug : text.endFail) +
          `<p><button type="button" class="jspsych-btn" id="end-download">${text.downloadButton}</button></p>` +
          debugHtml();
        box.querySelector('#end-download').addEventListener('click', () => {
          jsPsych.data.get().localSave('csv', fileName);
        });
      });
    },
  };

  jsPsych.run([start, loading, ready, preflight, practice, baseline, ...sessions, finalSurvey, summary, end]);
}

main();
