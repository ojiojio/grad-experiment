import { baseConfig, getConfig } from './config.js';
import { parseParams, checkEnvironment } from './checks.js';
import { createRng, makeSeed } from './stimuli.js';
import { createWindow, computeThreshold } from './threshold.js';
import { buildPractice, buildBaseline, buildMainSession } from './screens/stroop.js';
import { audio, unlockAudio, loadSounds } from './audio.js';
import { nonContingentRange, generateNonContingentPositions, createSoundState } from './soundLogic.js';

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
  const startedAt = formatDateTime(new Date());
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
        `mainTrialsPerSession=${config.mainTrialsPerSession} / restSeconds=${config.restSeconds} / sendToOSF=${config.sendToOSF}<br>` +
        `AudioContext: ${audio.context.state}<br>${durations}` +
        '</div>'
      );
    },
  };

  const practiceSeeds = Array.from({ length: config.practiceMaxAttempts }, nextSeed);
  const practice = buildPractice(jsPsych, config, practiceSeeds);
  const baseline = buildBaseline(config, thresholdState, nextSeed());
  // debug 表示用に、基準ブロック終了時のウィンドウを残しておく
  let baselineWindow = null;
  baseline.on_timeline_finish = () => {
    baselineWindow = thresholdState.window;
  };

  // 本番:order の順で sessionsTotal セッション(アンケート・休憩・途中送信は後のステップ)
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
    return buildMainSession(config, thresholdState, nextSeed(), {
      sessionNum: i + 1,
      condition,
      soundType,
      mode,
      positions,
    });
  });

  // 終了画面:jsPsych の全データを CSV でダウンロードする(S8 で送信に置き換える)
  const fileName = `${params.pid}_${startedAt}_final.csv`;
  const end = {
    type: jsPsychHtmlButtonResponse,
    choices: [text.downloadButton],
    stimulus: () => {
      if (!params.debug) return text.mainEnd;
      const fmt = (c) => {
        const t = computeThreshold(baselineWindow, c, config);
        return `${c}: ${t.threshold === null ? 'null' : t.threshold.toFixed(1)}ms(n=${t.window_n}, fallback=${t.fallback})`;
      };
      const list = (rows) => rows.select('trial_num').values.join(', ') || 'なし';
      const lines = config.conditionOrders[params.order].map((condition, i) => {
        const rows = jsPsych.data.get().filter({ block: 'main', session_num: i + 1 });
        const played = rows.filter({ sound_played: true });
        const triggers = rows.filter({ would_trigger: true });
        return (
          `S${i + 1} ${condition}: ${rows.count()} 試行 / 再生 ${played.count()} 回(${list(played)})` +
          ` / would_trigger ${triggers.count()} 回(${list(triggers)})`
        );
      });
      return (
        text.mainEnd +
        '<div class="debug-info">DEBUG 基準ブロック終了時の閾値<br>' +
        `${fmt('congruent')}<br>${fmt('incongruent')}<br>` +
        `${lines.join('<br>')}<br>` +
        `ファイル名: ${fileName}</div>`
      );
    },
    on_load: () => {
      // ボタンを押しても画面は終わらせず、何度でもダウンロードできるようにする
      const button = document.querySelector('#jspsych-html-button-response-btngroup button');
      button.addEventListener(
        'click',
        (e) => {
          e.stopImmediatePropagation();
          jsPsych.data.get().localSave('csv', fileName);
        },
        true,
      );
    },
  };

  jsPsych.run([start, loading, ready, practice, baseline, ...sessions, end]);
}

main();
