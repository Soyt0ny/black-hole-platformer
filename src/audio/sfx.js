// Every sound is synthesized with WebAudio, so there are no audio files to license.
let ctx = null;
let master = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
}

// The music shares the same context and master volume, so mute covers both.
export const audioOut = () => (ctx ? { ctx, master } : null);

function tone({ type = 'square', from, to = from, dur, vol = 0.5, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise({ dur, vol = 0.5, freq = 800, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

const SOUNDS = {
  jump: () => tone({ from: 260, to: 620, dur: 0.12, vol: 0.18 }),
  land: () => noise({ dur: 0.08, vol: 0.25, freq: 400 }),
  wallJump: () => { tone({ from: 320, to: 760, dur: 0.1, vol: 0.18 }); noise({ dur: 0.06, vol: 0.2, freq: 1500 }); },
  bump: () => tone({ type: 'square', from: 160, to: 110, dur: 0.08, vol: 0.25 }),
  shieldBreak: () => { noise({ dur: 0.3, vol: 0.5, freq: 4000 }); [1320, 990, 660].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.12, vol: 0.25, delay: i * 0.05 })); },
  coin: () => { tone({ from: 990, dur: 0.06, vol: 0.2 }); tone({ from: 1320, dur: 0.14, vol: 0.2, delay: 0.06 }); },
  star: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.18, vol: 0.3, delay: i * 0.07 })),
  spring: () => tone({ type: 'sine', from: 180, to: 900, dur: 0.35, vol: 0.45 }),
  stomp: () => { noise({ dur: 0.12, vol: 0.5, freq: 1200 }); tone({ from: 500, to: 120, dur: 0.15, vol: 0.25 }); },
  death: () => { tone({ type: 'sawtooth', from: 440, to: 60, dur: 0.4, vol: 0.3 }); noise({ dur: 0.25, vol: 0.3, freq: 600 }); },
  checkpoint: () => [660, 880].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.15, vol: 0.3, delay: i * 0.09 })),
  bossStart: () => { tone({ type: 'sawtooth', from: 90, to: 45, dur: 1.1, vol: 0.4 }); noise({ dur: 0.9, vol: 0.25, freq: 200 }); },
  bossLand: () => noise({ dur: 0.35, vol: 0.7, freq: 250 }),
  bossCrash: () => { noise({ dur: 0.4, vol: 0.8, freq: 350 }); tone({ type: 'square', from: 140, to: 50, dur: 0.3, vol: 0.3 }); },
  bossHit: () => { tone({ type: 'square', from: 300, to: 80, dur: 0.3, vol: 0.4 }); noise({ dur: 0.2, vol: 0.5, freq: 900 }); },
  bossBlock: () => tone({ type: 'square', from: 200, to: 180, dur: 0.08, vol: 0.2 }),
  bossDefeated: () => { noise({ dur: 0.8, vol: 0.7, freq: 500 }); [392, 523, 659, 784].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.3, vol: 0.3, delay: 0.3 + i * 0.12 })); },
  doorsClose: () => noise({ dur: 0.5, vol: 0.5, freq: 180 }),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.22, vol: 0.3, delay: i * 0.11 })),
  portalOpen: () => { tone({ type: 'sine', from: 60, to: 420, dur: 0.9, vol: 0.4 }); noise({ dur: 0.7, vol: 0.2, freq: 300 }); },
  absorbStart: () => { tone({ type: 'sawtooth', from: 380, to: 40, dur: 1.2, vol: 0.3 }); tone({ type: 'sine', from: 900, to: 120, dur: 1.2, vol: 0.2 }); noise({ dur: 1.1, vol: 0.25, freq: 250 }); },
};

export function playSound(name) {
  if (ctx && !muted && SOUNDS[name]) SOUNDS[name]();
}
