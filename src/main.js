import { baseConfig, getConfig } from './config.js';

// ---- URL確認 ----
// pid と order が正しければ { ok: true, pid, order, debug }、そうでなければ { ok: false }
export function parseParams(search, config) {
  const params = new URLSearchParams(search);
  const pid = params.get('pid');
  const orderText = params.get('order');
  const debug = params.get('debug') === '1';

  if (pid === null || !config.pidPattern.test(pid)) return { ok: false };
  if (orderText === null || !/^\d+$/.test(orderText)) return { ok: false };
  const order = Number(orderText);
  if (order < config.orderMin || order > config.orderMax) return { ok: false };

  return { ok: true, pid, order, debug };
}

// ---- 環境確認 ----
// 問題がなければ { ok: true }、あれば { ok: false, reason: 'mobile' | 'browser' | 'screen' }
export function checkEnvironment(nav, scr, config) {
  const ua = nav.userAgent || '';
  const uaData = nav.userAgentData;

  const isMobile =
    (uaData && uaData.mobile === true) ||
    config.mobileTokens.some((token) => ua.includes(token));
  if (isMobile) return { ok: false, reason: 'mobile' };

  let isAllowedBrowser;
  if (uaData && Array.isArray(uaData.brands) && uaData.brands.length > 0) {
    isAllowedBrowser = uaData.brands.some((b) => config.allowedBrandNames.includes(b.brand));
  } else {
    const isEdge = ua.includes('Edg/');
    const isChrome =
      ua.includes('Chrome/') && !config.excludedChromiumTokens.some((t) => ua.includes(t));
    isAllowedBrowser = isEdge || isChrome;
  }
  if (!isAllowedBrowser) return { ok: false, reason: 'browser' };

  if (scr.width < config.minScreenWidth) return { ok: false, reason: 'screen' };

  return { ok: true };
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
  jsPsych.data.addProperties({
    participant_id: params.pid,
    order: params.order,
    debug: params.debug,
  });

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
    choices: 'NO_KEYS',
    stimulus: () => {
      if (!params.debug) return text.ready;
      const durations = Object.entries(audio.buffers)
        .map(([name, b]) => `${name}: ${b.duration.toFixed(3)}秒(${b.length}サンプル, ${b.numberOfChannels}ch, ${b.sampleRate}Hz)`)
        .join('<br>');
      return (
        text.ready +
        '<div class="debug-info">' +
        `DEBUG<br>pid=${params.pid} / order=${params.order} / debug=${params.debug}<br>` +
        `mainTrialsPerSession=${config.mainTrialsPerSession} / restSeconds=${config.restSeconds} / sendToOSF=${config.sendToOSF}<br>` +
        `AudioContext: ${audio.context.state}<br>${durations}` +
        '</div>'
      );
    },
  };

  jsPsych.run([start, loading, ready]);
}

main();
