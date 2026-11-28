// 音の読み込みと再生(Web Audio API)。HRTF 処理や音量調整はせず、wav をそのまま鳴らす。

export const audio = {
  context: null,
  buffers: {}, // { cough: AudioBuffer, nonsocial: AudioBuffer }
};

// 最初のクリックで呼ぶ(AudioContext はユーザーの操作がないと有効にならない)
export function unlockAudio() {
  if (!audio.context) audio.context = new AudioContext();
  if (audio.context.state === 'suspended') audio.context.resume();
}

export async function loadSounds(soundFiles) {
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

// 左右判定テストの音。正弦波を ear('left' | 'right')の片方のチャンネルだけに鳴らす(反対側は無音)。
// 始めと終わりは rampMs かけて音量を上げ下げする。戻り値は playSound と同じ { time, state }
export async function playTone(ear, { hz, seconds, gain, rampMs }) {
  const ctx = audio.context;
  const state = ctx.state;
  if (state !== 'running') await ctx.resume();
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = hz;
  const amp = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  const t0 = ctx.currentTime;
  const ramp = rampMs / 1000;
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + ramp);
  amp.gain.setValueAtTime(gain, t0 + seconds - ramp);
  amp.gain.linearRampToValueAtTime(0, t0 + seconds);
  osc.connect(amp);
  amp.connect(merger, 0, ear === 'left' ? 0 : 1);
  merger.connect(ctx.destination);
  const time = performance.now();
  osc.start(t0);
  osc.stop(t0 + seconds);
  osc.onended = () => merger.disconnect();
  return { time, state };
}

// 読み込んだ音 name を鳴らす。戻り値:{ time, state }
//   state:鳴らそうとした時点の audio.context.state(resume する前の値)
//   time:鳴らした時刻(performance.now())。running でなければ resume() の完了を待ってから鳴らすので、その分遅れる
export async function playSound(name, volume) {
  const buffer = audio.buffers[name];
  if (!buffer) throw new Error(`音が読み込まれていません(${name})`);
  const state = audio.context.state;
  if (state !== 'running') await audio.context.resume();
  const source = audio.context.createBufferSource();
  source.buffer = buffer;
  const gain = audio.context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(audio.context.destination);
  const time = performance.now();
  source.start();
  return { time, state };
}
