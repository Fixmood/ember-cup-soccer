// Original WebAudio synthesis: whistle, kicks, post, crowd. No audio files.

let ctx = null;
let master = null;
let crowdGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  startCrowd();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}
export const isMuted = () => muted;

// Looping filtered noise = stadium murmur; excitement swells it.
function noiseBuffer() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // soften
    d[i] = last * 1.6;
  }
  return buf;
}

function startCrowd() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.45;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.045;
  src.connect(filter).connect(crowdGain).connect(master);
  src.start();
}

export function setExcitement(level) {
  if (!ctx || !crowdGain) return;
  const target = 0.04 + Math.min(1, level) * 0.11;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.35);
}

function tone({ type = 'sine', from = 440, to = null, dur = 0.15, gain = 0.2, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({ dur = 0.2, gain = 0.2, freq = 900, q = 0.8, delay = 0, swell = false }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  if (swell) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  } else {
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  kick(power = 0.5) {
    tone({ from: 150 + power * 60, to: 48, dur: 0.16, gain: 0.3 + power * 0.35 });
    tone({ from: 72, to: 40, dur: 0.2, gain: 0.18 + power * 0.22 });
    noiseBurst({ dur: 0.06, gain: 0.08 + power * 0.1, freq: 700 });
  },
  fullCharge() {
    tone({ type: 'triangle', from: 880, dur: 0.09, gain: 0.12 });
    tone({ type: 'triangle', from: 1320, dur: 0.14, gain: 0.1 });
  },
  overload() {
    tone({ type: 'sawtooth', from: 220, to: 660, dur: 0.35, gain: 0.08 });
    noiseBurst({ dur: 0.4, gain: 0.1, freq: 1200, swell: true });
  },
  pass() { tone({ from: 130, to: 60, dur: 0.09, gain: 0.16 }); },
  tackle() { noiseBurst({ dur: 0.16, gain: 0.16, freq: 380 }); },
  bounce() { tone({ from: 110, to: 70, dur: 0.07, gain: 0.08 }); },
  post() {
    tone({ type: 'triangle', from: 1240, dur: 0.5, gain: 0.16 });
    tone({ type: 'triangle', from: 1860, dur: 0.32, gain: 0.07 });
  },
  save() {
    noiseBurst({ dur: 0.25, gain: 0.22, freq: 800, swell: true });
    tone({ from: 100, to: 50, dur: 0.14, gain: 0.2 });
  },
  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      if (!ctx) return;
      const t0 = ctx.currentTime + i * 0.34;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      lfo.frequency.value = 38;
      lfoGain.gain.value = 320;
      lfo.connect(lfoGain).connect(osc.frequency);
      const dur = times > 1 && i === times - 1 ? 0.55 : 0.2;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.02);
      g.gain.setValueAtTime(0.055, t0 + dur - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(master);
      osc.start(t0); lfo.start(t0);
      osc.stop(t0 + dur + 0.02); lfo.stop(t0 + dur + 0.02);
    }
  },
  goal() {
    noiseBurst({ dur: 2.6, gain: 0.5, freq: 750, q: 0.35, swell: true });
    noiseBurst({ dur: 2.2, gain: 0.3, freq: 1400, q: 0.5, swell: true, delay: 0.08 });
    [523, 659, 784, 1046].forEach((f, i) =>
      tone({ type: 'triangle', from: f, dur: 0.5, gain: 0.12, delay: i * 0.11 }));
  },
  ooh() { noiseBurst({ dur: 0.9, gain: 0.2, freq: 600, q: 0.5, swell: true }); },
  click() { tone({ type: 'triangle', from: 740, to: 520, dur: 0.07, gain: 0.1 }); },
};
