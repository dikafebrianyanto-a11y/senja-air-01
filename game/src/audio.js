// audio.js — engine hum, wind rush and ring chimes from WebAudio alone.
// Nothing loads over the network; the first keypress or click wakes it up.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();

  // Engine: two detuned saws through a low-pass, pitch follows throttle.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const sub = ctx.createOscillator();
  sub.type = 'square';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0.0;
  engineOsc.connect(filter);
  sub.connect(filter);
  filter.connect(engineGain).connect(ctx.destination);
  engineOsc.start();
  sub.start();
  engineOsc._sub = sub;
  engineOsc._filter = filter;

  // Wind: filtered noise, louder with speed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 900;
  band.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.0;
  noise.connect(band).connect(windGain).connect(ctx.destination);
  noise.start();
}

export function updateAudio(flight) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const rpm = 46 + flight.throttle * 74;
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
  engineOsc._sub.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
  engineOsc._filter.frequency.setTargetAtTime(300 + flight.throttle * 620, t, 0.1);
  engineGain.gain.setTargetAtTime(flight.phase === 'flying' ? 0.028 + flight.throttle * 0.05 : 0.008, t, 0.12);
  windGain.gain.setTargetAtTime(Math.min(0.09, flight.speed / 1500), t, 0.15);
}

export function ringChime() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  for (const [freq, delay] of [[880, 0], [1318, 0.09], [1760, 0.18]]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.exponentialRampToValueAtTime(0.12, t + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + delay);
    osc.stop(t + delay + 0.55);
  }
}

export function thud(hard) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hard ? 90 : 130, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.35);
  gain.gain.setValueAtTime(hard ? 0.3 : 0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.45);
}

export function toggleMute() {
  muted = !muted;
  if (ctx && muted) {
    engineGain.gain.value = 0;
    windGain.gain.value = 0;
  }
  return muted;
}
