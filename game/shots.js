// shots.js — deterministic screenshot states for WORDLOOM.
// One job: drive the real game into a chosen state from the URL, so
// screenshots are true renders of the app's own code in a browser.
// Usage: index.html?shot=start | ?shot=play&seed=1 | ?shot=end&seed=1
// (the same ?shot= pattern the kit's starter uses in shots.json).
// The clock is frozen in shot mode, so the picture never changes.

import { endRound, findWordOnBoard, pickTile, startRound, submitWord } from './game.js';
import { render } from './render.js';

/** Play one word the solver finds, through the real pick/submit path. */
function autoPlayWord(state) {
  const anchor = state.freePick || state.anchor === null ? null : state.anchor;
  // Fall back to any word: the anchor may have no word on this board
  // (free-pick state) or be a rare anchor with no word starting with it.
  const found = findWordOnBoard(state.board, anchor) ?? findWordOnBoard(state.board, null);
  if (!found) return false;
  for (const [r, c] of found.path) {
    if (!pickTile(state, r, c).ok) return false;
  }
  return submitWord(state).ok;
}

/** Play up to `count` words in a row (stops when the board runs dry). */
function autoPlayWords(state, count) {
  let played = 0;
  for (let i = 0; i < count; i++) {
    if (!autoPlayWord(state)) break;
    played++;
  }
  return played;
}

/** Leave one more word picked (not submitted) so the shot shows a word in progress. */
function leaveWordPicked(state) {
  const anchor = state.freePick || state.anchor === null ? null : state.anchor;
  const found = findWordOnBoard(state.board, anchor) ?? findWordOnBoard(state.board, null);
  if (!found) return false;
  for (const [r, c] of found.path) pickTile(state, r, c);
  state.message = 'Keep chaining — every word starts with the last letter!';
  state.messageKind = '';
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
