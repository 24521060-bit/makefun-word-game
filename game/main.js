// main.js — WORDLOOM bootstrap. One job: wire the pieces and run the clock.
// Reads ?seed= and ?shot= from the URL, builds the game, binds input,
// ticks the timer ten times a second, and re-renders.

import { createGame, findWordOnBoard, pickTile, randomSeed, reshuffleBoard, startRound, submitWord, tick } from './game.js';
import { setSoundEnabled } from './audio.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : randomSeed();

const state = createGame(seed);
// Debug/testing hook (also lets a headless check drive the game).
window.__wordloom = { state, findWordOnBoard, pickTile, submitWord };

bindInput(state, {
  onStart() {
    startRound(state);
    render(state);
  },
  onRestart() {
    startRound(state);
    render(state);
  },
  onShuffle() {
    if (!reshuffleBoard(state)) {
      state.message = 'No shuffles left this round.';
      state.messageKind = 'bad';
    }
    render(state);
  },
  onToggleSound() {
    state.soundOn = setSoundEnabled(!state.soundOn);
    render(state);
  },
});

render(state);
applyShot(state);

// Ten ticks a second: the clock, and a fresh draw of the screen.
window.setInterval(() => {
  tick(state, 0.1);
  render(state);
}, 100);
