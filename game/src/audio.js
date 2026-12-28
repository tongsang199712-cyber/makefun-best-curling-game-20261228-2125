// Generated sound only — no audio files. A low ice rumble that follows the stone,
// granite clacks, broom swishes, and a soft chime when points are banked.

let ctx = null;
let rumbleGain = null;
let rumbleFilter = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  // Looping filtered noise = stone on pebbled ice; gain tracks speed each frame.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // brown-ish
    data[i] = last * 1.6;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 420;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  source.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
  source.start();
}

export function setRumble(speed, sweeping) {
  if (!ctx || !rumbleGain) return;
  const target = muted ? 0 : Math.min(0.16, speed * 0.045) * (sweeping > 0.1 ? 1.35 : 1);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  rumbleFilter.frequency.setTargetAtTime(320 + speed * 260 + sweeping * 500, ctx.currentTime, 0.08);
}

function burst(freq, q, gain, decay, type = "bandpass") {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * decay);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start();
}

export function clack(impact) {
  const strength = Math.min(1, impact / 2.2);
  burst(2400 + Math.random() * 700, 7, 0.22 * strength + 0.02, 0.09);
  burst(620, 3, 0.1 * strength, 0.14, "lowpass");
}

export function swish() {
  burst(1500 + Math.random() * 500, 1.1, 0.05, 0.22);
}

export function releaseSound() {
  burst(900, 2, 0.05, 0.3, "lowpass");
}

function tone(freq, at, dur, gain = 0.06) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function scoreChime(points) {
  const base = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) tone(base[i], i * 0.13, 0.7);
}

export function blankTone() {
  tone(392, 0, 0.5, 0.045);
  tone(329.63, 0.16, 0.7, 0.045);
}

export function uiClick() {
  tone(880, 0, 0.08, 0.03);
}

export function toggleMute() {
  muted = !muted;
  if (muted) setRumble(0, 0);
  return muted;
}

export function isMuted() {
  return muted;
}
