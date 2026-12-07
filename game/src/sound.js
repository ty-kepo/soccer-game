// Synthesized WebAudio sounds: whistle, kicks, saves and crowd cheers.
// Everything is generated locally; the game stays complete when muted.

let ctx = null;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return null;
  }
  startCrowd();
  return ctx;
}

function noiseBuffer(seconds = 1) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function startCrowd() {
  if (!ctx || crowdGain) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.015;
  src.connect(filter).connect(crowdGain).connect(ctx.destination);
  src.start();
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}

export function sfx(name, muted) {
  if (muted || !ensureAudio()) return;
  if (name === 'whistle') {
    tone(2350, 0.16, 'square', 0.05);
    setTimeout(() => tone(2350, 0.22, 'square', 0.05), 190);
  } else if (name === 'kick') {
    tone(150, 0.09, 'sine', 0.22, 55);
  } else if (name === 'pass') {
    tone(210, 0.06, 'sine', 0.12, 90);
  } else if (name === 'tackle') {
    tone(110, 0.1, 'triangle', 0.16, 60);
  } else if (name === 'save') {
    tone(320, 0.12, 'triangle', 0.14, 180);
  } else if (name === 'post') {
    tone(880, 0.25, 'square', 0.06, 660);
  } else if (name === 'goal') {
    tone(523, 0.14, 'triangle', 0.14);
    setTimeout(() => tone(659, 0.14, 'triangle', 0.14), 110);
    setTimeout(() => tone(784, 0.3, 'triangle', 0.16), 220);
    if (crowdGain) {
      crowdGain.gain.cancelScheduledValues(ctx.currentTime);
      crowdGain.gain.setValueAtTime(0.09, ctx.currentTime);
      crowdGain.gain.exponentialRampToValueAtTime(0.015, ctx.currentTime + 2.4);
    }
  } else if (name === 'click') {
    tone(660, 0.05, 'sine', 0.08);
  }
}
