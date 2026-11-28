import { baseConfig, getConfig } from './config.js';
import { parseParams, checkEnvironment } from './checks.js';
import { createRng, makeSeed } from './stimuli.js';
import { createWindow, computeThreshold } from './threshold.js';
import { buildPractice, buildBaseline, buildMainSession } from './screens/stroop.js';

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

// ---- 音 ----
// S5 以降で使うので、ここで持っておく
const audio = {
  context: null,
  buffers: {}, // { cough: AudioBuffer, nonsocial: AudioBuffer }
};

function unlockAudio() {
  if (!audio.context) audio.context = new AudioContext();
  if (audio.context.state === 'suspended') audio.context.resume();
}

async function loadSounds(soundFiles) {
  const entries = Object.entries(soundFiles);
  await Promise.all(
    entries.map(async ([name, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      const data = await res.arrayBuffer();
      audio.buffers[name] = await audio.context.decodeAudioData(data);
    }),
  );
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
  // lastWouldTrigger は would_trigger の休みを数えるためのもの(セッションごとに null に戻す)
  const thresholdState = { window: createWindow(), lastWouldTrigger: null };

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

  // 本番(S4 では silent のセッションを1つだけ。order による順番は後のステップ)
  const mainSession = buildMainSession(config, thresholdState, nextSeed(), {
    sessionNum: 1,
    condition: 'silent',
    soundType: 'none',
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
      const main = jsPsych.data.get().filter({ block: 'main' });
      const triggers = main.filter({ would_trigger: true }).select('trial_num').values;
      return (
        text.mainEnd +
        '<div class="debug-info">DEBUG 基準ブロック終了時の閾値<br>' +
        `${fmt('congruent')}<br>${fmt('incongruent')}<br>` +
        `本番 ${main.count()} 試行 / would_trigger ${triggers.length} 回(試行 ${triggers.join(', ') || 'なし'})<br>` +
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

  jsPsych.run([start, loading, ready, practice, baseline, mainSession, end]);
}

main();
