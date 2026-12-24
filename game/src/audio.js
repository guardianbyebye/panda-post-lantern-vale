// Tiny synthesized soundscape: pentatonic plucks for the dusk breeze, chimes
// for deliveries and fireflies, a soft splash on the raft. No audio files.
let ctx = null;
let master = null;
let breezeTimer = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slide = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

export function tickAudio(dt, mode) {
  if (!ctx) return;
  breezeTimer -= dt;
  if (breezeTimer <= 0) {
    breezeTimer = 1.6 + Math.random() * 2.4;
    const base = SCALE[(Math.random() * SCALE.length) | 0];
    tone(base, 1.4, 'triangle', 0.05);
    if (Math.random() < 0.5) tone(base * 1.5, 1.8, 'sine', 0.035, 0.35);
    if (mode === 'balloon') tone(98, 2.2, 'sine', 0.04);
  }
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.08, 'sine', 0.03); },
  splash() { tone(320, 0.25, 'sine', 0.06, 0, -180); },
  collect(n) { tone(SCALE[n % SCALE.length] * 2, 0.5, 'sine', 0.12); tone(SCALE[n % SCALE.length] * 3, 0.4, 'sine', 0.05, 0.06); },
  deliver() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, 'triangle', 0.14, i * 0.11)); },
  board() { tone(392, 0.4, 'triangle', 0.1); tone(587, 0.6, 'triangle', 0.1, 0.12); },
  hop() { tone(440, 0.22, 'sine', 0.08, 0, 260); },
  win() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.6, 'triangle', 0.15, i * 0.16)); },
};
