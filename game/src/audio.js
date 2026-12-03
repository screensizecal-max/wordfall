// audio.js — tiny WebAudio sounds for Wordfall. No audio files, no
// network: every sound is synthesized. Created lazily on first user
// interaction so browsers never block it.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(520, 0.06, 'sine', 0.12); },
  invalid() { tone(180, 0.18, 'sawtooth', 0.12, 110); },
  valid() {
    [523, 659, 784].forEach((n, i) => setTimeout(() => tone(n, 0.12, 'triangle', 0.16), i * 70));
  },
  level() {
    [523, 659, 784, 1047].forEach((n, i) => setTimeout(() => tone(n, 0.14, 'triangle', 0.16), i * 90));
  },
  hint() { tone(880, 0.1, 'sine', 0.12); setTimeout(() => tone(1175, 0.14, 'sine', 0.1), 90); },
  over() {
    [392, 330, 262, 196].forEach((n, i) => setTimeout(() => tone(n, 0.22, 'triangle', 0.15), i * 160));
  },
  land() { tone(240, 0.05, 'sine', 0.05); },
};
