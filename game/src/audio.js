// Button House — synthesized rink sounds, no audio files: the rumble of
// granite on pebbled ice, broom swishes, the clack of a takeout and a
// small chime when an end is counted.

let ctx = null;
let master = null;
let rumbleGain = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);

  // Looping filtered noise is the stone's rumble; its gain follows speed.
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  source.connect(filter).connect(rumbleGain).connect(master);
  source.start();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

// speed is the fastest moving stone in px/s; sweeping adds a swish layer.
export function setSlideSound(speed, sweeping) {
  if (!ctx || !rumbleGain) return;
  const target = Math.min(0.16, speed / 2600) + (sweeping ? 0.05 : 0);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

function noiseBurst(duration, frequency, gainValue, type = 'bandpass') {
  if (!ensureContext()) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter).connect(gain).connect(master);
  source.start();
}

function tone(frequency, duration, gainValue, delay = 0, type = 'sine') {
  if (!ensureContext()) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

// Granite on granite: a bright crack whose weight follows the impact.
export function playClack(impactSpeed) {
  const weight = Math.min(1, impactSpeed / 320);
  noiseBurst(0.09, 2400, 0.12 + weight * 0.3);
  tone(1180 + weight * 500, 0.16, 0.05 + weight * 0.1);
}

export function playRelease() {
  noiseBurst(0.25, 700, 0.08, 'lowpass');
}

export function playSweepSwish() {
  noiseBurst(0.16, 3200, 0.045, 'highpass');
}

export function playScore(points) {
  const base = points >= 3 ? 784 : 659;
  tone(base, 0.35, 0.12);
  tone(base * 1.25, 0.4, 0.12, 0.13);
  if (points >= 2) tone(base * 1.5, 0.55, 0.13, 0.26);
}

export function playBlankEnd() {
  tone(392, 0.4, 0.09);
  tone(330, 0.55, 0.09, 0.16);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 0.13, i * 0.16, 'triangle'));
}

export function playLose() {
  [440, 415, 392, 330].forEach((f, i) => tone(f, 0.6, 0.11, i * 0.18, 'triangle'));
}
