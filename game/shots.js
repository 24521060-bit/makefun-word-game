// shots.js — deterministic screenshot states for WORDLOOM.
// One job: drive the real game into a chosen state from the URL, so
// screenshots are true renders of the app's own code in a browser.
// Usage: index.html?shot=start | ?shot=play&seed=1 | ?shot=end&seed=1
// (the same ?shot= pattern the kit's starter uses in shots.json).
// The clock is frozen in shot mode, so the picture never changes.
// Staging rule (v4, PA2): the played words must form ONE clean chain —
// every word after the first starts with the previous word's last letter.
// The solver never free-picks here: when the anchor has no word, staging
// stops, so the log on screen always reads as a real chain.

import { endRound, findWordOnBoard, pickTile, startRound, submitWord } from './game.js';
import { render } from './render.js';

/** Play one word the solver finds that follows the anchor (strict chain).
 *  Returns false when no anchored word exists — staging stops instead of
 *  free-picking, so the log never shows a word that breaks the chain. */
function autoPlayWord(state) {
  if (state.freePick) return false;
  const anchor = state.anchor; // null before the first word: any word goes
  const found = anchor === null
    ? findWordOnBoard(state.board, null)
    : findWordOnBoard(state.board, anchor);
  if (!found) return false;
  // The solver treats rare anchors (q/x/z) as free, so it may return a
  // word that does not start with the anchor: stop instead of breaking
  // the chain on screen.
  if (anchor !== null && found.word[0] !== anchor) return false;
  for (const [r, c] of found.path) {
    if (!pickTile(state, r, c).ok) return false;
  }
  return submitWord(state).ok;
}

/** Play up to `count` words in a row (stops when the chain runs dry). */
function autoPlayWords(state, count) {
  let played = 0;
  for (let i = 0; i < count; i++) {
    if (!autoPlayWord(state)) break;
    played++;
  }
  return played;
}

/** Leave one more word picked (not submitted) so the shot shows a word in
 *  progress. Strict: the picked word must start with the anchor, and the
 *  feedback message from the last submitted word is kept — it carries the
 *  full score breakdown (base/chain/quick/gold). The generic hint used to
 *  overwrite that breakdown here (v3); it no longer does. */
function leaveWordPicked(state) {
  if (state.freePick) return false;
  const anchor = state.anchor;
  if (anchor === null) return false;
  const found = findWordOnBoard(state.board, anchor);
  if (!found || found.word[0] !== anchor) return false;
  for (const [r, c] of found.path) pickTile(state, r, c);
  return true;
}

/**
 * Drive the game into the screenshot state named by the URL.
 * Returns the shot name ('start' | 'play' | 'end').
 */
export function applyShot(state) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'start';
  if (shot === 'play') {
    startRound(state);
    autoPlayWords(state, 3);
    leaveWordPicked(state);
    state.timeLeft = 45;
    state.timerFrozen = true;
    render(state);
    return 'play';
  }
  if (shot === 'end') {
    startRound(state);
    autoPlayWords(state, 5);
    state.timeLeft = 0;
    state.timerFrozen = true;
    endRound(state);
    render(state);
    return 'end';
  }
  render(state);
  return 'start';
}
