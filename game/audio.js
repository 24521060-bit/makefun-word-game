// audio.js — original synthesized sounds for WORDLOOM (Web Audio only).
// One job: small bleeps and chimes, no audio files, no network.
// Every sound is built from oscillators, so the game stays fully offline.

let audioContext = null;
let enabled = true;

/** Turn sound on or off. Returns the new state. */
export function setSoundEnabled(on) {
  enabled = on;
  return enabled;
}

export function isSoundEnabled() {
  return enabled;
}

function context() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

/** Play one short oscillator note. */
function note(freq, startAt, duration, type, volume) {
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startAt);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startAt);
  osc.stop(ctx.currentTime + startAt + duration + 0.05);
}

function play(notes) {
  if (!enabled) return;
  try {
    for (const n of notes) note(n[0], n[1], n[2], n[3], n[4]);
  } catch {
    // Audio is decoration: never break the game if it fails.
  }
}

/** Soft click when a tile is picked. Pitch rises with the word length. */
export function soundSelect(wordLength) {
  play([[440 + wordLength * 40, 0, 0.07, 'triangle', 0.12]]);
}

/** Bright rising chime for a valid word. */
export function soundValid() {
  play([
    [523.25, 0, 0.12, 'triangle', 0.16],
    [659.25, 0.08, 0.12, 'triangle', 0.16],
    [783.99, 0.16, 0.2, 'triangle', 0.18],
  ]);
}

/** Low buzz for a rejected word. */
export function soundInvalid() {
  play([
    [160, 0, 0.16, 'sawtooth', 0.08],
    [120, 0.1, 0.18, 'sawtooth', 0.08],
  ]);
}

/** Short tick for the last ten seconds. */
export function soundTick() {
  play([[880, 0, 0.05, 'square', 0.05]]);
}

/** Little fanfare for the end of a round. */
export function soundGameOver() {
  play([
    [392.0, 0, 0.15, 'triangle', 0.16],
    [523.25, 0.14, 0.15, 'triangle', 0.16],
    [659.25, 0.28, 0.25, 'triangle', 0.18],
  ]);
}
