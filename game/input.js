// input.js — WORDLOOM controls. One job: mouse and keyboard input.
// Click (or drag across) adjacent tiles to spell; type letters to pick
// them; Enter submits, Backspace un-picks, Esc clears the selection.

import { clearSelection, currentWord, findPathForWord, FREE_ANCHORS, isWordPrefix, pickTile, submitWord, unpickLastTile } from './game.js';
import { soundSelect } from './audio.js';
import { render } from './render.js';

/** The tile under (r, c) is the one the player wants next: pick it. */
function tryPick(state, r, c) {
  const result = pickTile(state, r, c);
  if (result.ok) {
    // A good pick retires any stale warning (e.g. the no-fit keyboard note).
    if (state.messageKind === 'bad') {
      state.message = '';
      state.messageKind = '';
    }
    soundSelect(state.selection.length);
  } else if (result.reason === 'anchor') {
    state.message = `Next word must start with ${state.anchor.toUpperCase()} — pick that letter first.`;
    state.messageKind = 'bad';
  }
  render(state);
}

/** Type a letter: extend the current selection when an adjacent tile fits;
 *  when the current path runs out, re-solve the whole typed word with
 *  depth-first backtracking, so an earlier greedy pick can move to a tile
 *  that keeps the word alive. When no tile fits, say so instead of
 *  staying silent. (The prefix check guards the spelling, not the board:
 *  a typed path can still run out of adjacent tiles.) */
function typeLetter(state, letter) {
  if (state.phase !== 'playing') return;
  const typed = currentWord(state) + letter;
  // The first letter must respect the anchor, same as a mouse pick.
  if (
    state.selection.length === 0 &&
    state.anchor !== null &&
    !state.freePick &&
    !FREE_ANCHORS.has(state.anchor) &&
    letter !== state.anchor
  ) {
    state.message = `Next word must start with ${state.anchor.toUpperCase()} — pick that letter first.`;
    state.messageKind = 'bad';
    render(state);
    return;
  }
  if (!isWordPrefix(typed)) {
    state.message = `No '${letter.toUpperCase()}' fits here — Backspace to retry, or click a tile.`;
    state.messageKind = 'bad';
    render(state);
    return;
  }
  const last = state.selection[state.selection.length - 1];
  const adjacent = [];
  for (let r = 0; r < state.board.length; r++) {
    for (let c = 0; c < state.board[r].length; c++) {
      if (state.board[r][c].letter !== letter) continue;
      if (state.selection.some(([sr, sc]) => sr === r && sc === c)) continue;
      if (last && (Math.abs(r - last[0]) > 1 || Math.abs(c - last[1]) > 1)) continue;
      adjacent.push([r, c]);
    }
  }
  if (adjacent.length > 0) {
    // All adjacent tiles already touch the last pick; take the first in scan order.
    const [r, c] = adjacent[0];
    tryPick(state, r, c);
    return;
  }
  // Dead end on the current path: re-solve the whole typed word so an
  // earlier pick can move (e.g. CAT where only the second C leads to A, T).
  const path = findPathForWord(state.board, typed, state.anchor, state.freePick);
  if (!path) {
    state.message = `No '${letter.toUpperCase()}' fits here — Backspace to retry, or click a tile.`;
    state.messageKind = 'bad';
    render(state);
    return;
  }
  state.selection = path;
  // A good pick retires any stale warning (e.g. the no-fit keyboard note).
  if (state.messageKind === 'bad') {
    state.message = '';
    state.messageKind = '';
  }
  soundSelect(state.selection.length);
  render(state);
}

/** Submit the current word (Enter or the Submit button). */
function trySubmit(state) {
  if (state.phase !== 'playing') return;
  const result = submitWord(state);
  if (!result.ok && result.reason === 'short') {
    state.message = 'Too short — words need at least 3 letters.';
    state.messageKind = 'bad';
  }
  render(state);
}

/** Wire every control on the page to the game state. */
export function bindInput(state, hooks) {
  const board = document.getElementById('board');

  // Mouse: press a tile to pick it (or press the last picked tile to
  // un-pick it); drag across tiles to pick a run of them. A plain click
  // is a press + release, so there is deliberately no 'click' handler:
  // it would fire after pointerdown and undo the pick.
  let dragging = false;
  board.addEventListener('pointerdown', (event) => {
    const tile = event.target.closest('.tile');
    if (!tile || state.phase !== 'playing') return;
    dragging = true;
    const r = Number(tile.dataset.r);
    const c = Number(tile.dataset.c);
    const last = state.selection[state.selection.length - 1];
    if (last && last[0] === r && last[1] === c) {
      unpickLastTile(state);
      render(state);
    } else {
      tryPick(state, r, c);
    }
    event.preventDefault();
  });
  board.addEventListener('pointerover', (event) => {
    if (!dragging) return;
    const tile = event.target.closest('.tile');
    if (!tile || state.phase !== 'playing') return;
    const r = Number(tile.dataset.r);
    const c = Number(tile.dataset.c);
    if (state.selection.some(([sr, sc]) => sr === r && sc === c)) return;
    tryPick(state, r, c);
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });

  document.getElementById('submit-btn').addEventListener('click', () => trySubmit(state));
  document.getElementById('clear-btn').addEventListener('click', () => {
    clearSelection(state);
    render(state);
  });
  document.getElementById('shuffle-btn').addEventListener('click', () => hooks.onShuffle());
  document.getElementById('start-btn').addEventListener('click', () => hooks.onStart());
  document.getElementById('again-btn').addEventListener('click', () => hooks.onRestart());
  document.getElementById('sound-btn').addEventListener('click', () => hooks.onToggleSound());

  // Keyboard: letters pick tiles, Enter submits, Backspace un-picks, Esc clears.
  window.addEventListener('keydown', (event) => {
    if (state.phase !== 'playing') {
      if (event.key === 'Enter' && state.phase === 'start') hooks.onStart();
      if (event.key === 'Enter' && state.phase === 'end') hooks.onRestart();
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(state, event.key.toLowerCase());
    } else if (event.key === 'Enter') {
      trySubmit(state);
    } else if (event.key === 'Backspace') {
      unpickLastTile(state);
      render(state);
    } else if (event.key === 'Escape') {
      clearSelection(state);
      render(state);
    }
  });
}
