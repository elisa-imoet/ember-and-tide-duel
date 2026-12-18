// WebAudio synth for Ember & Tide: card snaps, clash hits, gifts and win/loss
// flourishes. No audio files; everything is oscillators and filtered noise.
let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, delay = 0, slideTo = null } = {}) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start); osc.stop(start + dur + 0.02);
}

function noiseBurst({ dur = 0.12, gain = 0.1, delay = 0, freq = 1800 } = {}) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource(); source.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ctx.createGain(); amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

export const sounds = {
  select() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }); },
  deal() { noiseBurst({ dur: 0.09, gain: 0.07, freq: 2600 }); },
  play() { noiseBurst({ dur: 0.14, gain: 0.12, freq: 1400 }); tone(220, { type: 'triangle', dur: 0.16, gain: 0.1, slideTo: 330 }); },
  hit() { tone(140, { type: 'sawtooth', dur: 0.22, gain: 0.13, slideTo: 70 }); noiseBurst({ dur: 0.16, gain: 0.1, freq: 700 }); },
  hurt() { tone(196, { type: 'square', dur: 0.2, gain: 0.08, slideTo: 110 }); },
  gift() { [880, 1174, 1568].forEach((f, i) => tone(f, { type: 'sine', dur: 0.22, gain: 0.08, delay: i * 0.07 })); },
  discard() { noiseBurst({ dur: 0.1, gain: 0.06, freq: 2000 }); tone(440, { type: 'triangle', dur: 0.1, gain: 0.05 }); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.42, gain: 0.12, delay: i * 0.13 })); },
  loss() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, gain: 0.11, delay: i * 0.17 })); },
};

export function toggleMute() {
  muted = !muted;
  if (!muted) sounds.select();
  return muted;
}
export function isMuted() { return muted; }
