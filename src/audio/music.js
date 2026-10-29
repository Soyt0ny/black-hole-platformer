import { audioOut } from './sfx.js';

// Short synthesized loops, one per zone, plus the boss fight.
// Each track: tempo, a 4-chord progression (MIDI notes), and which parts play.
const TRACKS = {
  meadow: { bpm: 118, chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], lead: 'square', arpEvery: 2, bass8ths: false, hats: true, kick: false },
  sunset: { bpm: 92, chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], lead: 'triangle', arpEvery: 2, bass8ths: false, hats: false, kick: false },
  lava: { bpm: 128, chords: [[62, 65, 69], [58, 62, 65], [60, 64, 67], [57, 61, 64]], lead: 'square', arpEvery: 2, bass8ths: true, hats: true, kick: true },
  boss: { bpm: 150, chords: [[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 63, 66]], lead: 'sawtooth', arpEvery: 1, bass8ths: true, hats: true, kick: true },
};

const LOOKAHEAD = 0.15;
const freq = (m) => 440 * 2 ** ((m - 69) / 12);

export function createMusic() {
  let bus = null;
  let noiseBuf = null;
  let track = 'meadow';
  let pending = 'meadow';
  let step = 0;
  let nextTime = 0;
  let timer = null;

  function voice(ctx, type, f, t, dur, vol) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function hat(ctx, t) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp).connect(g).connect(bus);
    src.start(t);
    src.stop(t + 0.06);
  }

  function kick(ctx, t) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  function schedule(ctx, t) {
    // Track changes land on a bar boundary so the beat never stumbles.
    if (step % 16 === 0) track = pending;
    const tr = TRACKS[track];
    const sixteenth = 60 / tr.bpm / 4;
    const s = step % 16;
    const chord = tr.chords[Math.floor(step / 16) % 4];

    if (tr.bass8ths ? s % 2 === 0 : s % 8 === 0) {
      voice(ctx, 'triangle', freq(chord[0] - 24), t, tr.bass8ths ? sixteenth * 1.8 : sixteenth * 7, 0.32);
    }
    if (s % tr.arpEvery === 0) {
      const i = (s / tr.arpEvery) % 4;
      const note = i === 3 ? chord[1] + 12 : chord[i];
      voice(ctx, tr.lead, freq(note), t, sixteenth * tr.arpEvery * 0.9, 0.07);
    }
    if (tr.hats && s % 4 === 2) hat(ctx, t);
    if (tr.kick && s % 4 === 0) kick(ctx, t);
    step += 1;
    return sixteenth;
  }

  function tick() {
    const out = audioOut();
    if (!out) return;
    const { ctx } = out;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + LOOKAHEAD) nextTime += schedule(ctx, nextTime);
  }

  return {
    // Needs a user gesture first (browsers block audio before one).
    start() {
      const out = audioOut();
      if (!out || timer) return;
      const { ctx, master } = out;
      bus = ctx.createGain();
      bus.gain.value = 0.5;
      bus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      timer = setInterval(tick, 25);
    },
    setTrack(name) {
      if (TRACKS[name]) pending = name;
    },
  };
}
