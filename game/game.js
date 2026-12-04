// game.js — WORDLOOM rules and state. One job: the game itself.
// Board, anchor chain, scoring, gravity, timer and the word finder.
// Rendering lives in render.js, input in input.js, sounds in audio.js.

import { WORDS } from './words.js';
import { drawLetter, makeRng, randomInt } from './random.js';
import { soundGameOver, soundInvalid, soundTick, soundValid } from './audio.js';

export const GRID = 5;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const ROUND_SECONDS = 90;
export const GOLD_CHANCE = 0.08;
export const SHUFFLES_PER_ROUND = 3;

/** Anchors with almost no words in the list: any starting letter is allowed. */
export const FREE_ANCHORS = new Set(['q', 'x', 'z']);

/** A fresh game state. Seed replays the same boards (used by ?shot=). */
export function createGame(seed) {
  const rng = makeRng(seed >>> 0 || 1);
  const state = {
    phase: 'start', // 'start' | 'playing' | 'end'
    rng,
    seed: seed >>> 0 || 1,
    board: createBoard(rng),
    selection: [], // [[row, col], ...] in pick order
    anchor: null, // last letter of the previous word; null before the first word
    freePick: false, // true when no word starts with the anchor: any first letter goes
    score: 0,
    chain: 0, // words found this round (also the streak)
    bestWord: null, // { word, points }
    wordsFound: [], // [{ word, points }] newest last
    timeLeft: ROUND_SECONDS,
    shufflesLeft: SHUFFLES_PER_ROUND,
    lastWordAt: 0, // ms timestamp of the last accepted word (quick bonus)
    message: '',
    messageKind: '', // 'good' | 'bad' | ''
    timerFrozen: false, // screenshot mode: the clock does not run
    soundOn: true,
    _lastTickSecond: -1,
  };
  return state;
}

/** A 5x5 board of { letter, gold } tiles. Regenerates until a word exists. */
export function createBoard(rng) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const board = [];
    for (let r = 0; r < GRID; r++) {
      const row = [];
      for (let c = 0; c < GRID; c++) {
        row.push({ letter: drawLetter(rng), gold: rng() < GOLD_CHANCE });
      }
      board.push(row);
    }
    if (findWordOnBoard(board, null)) return board;
  }
  // Extremely unlikely fallback: force a known word onto the top row.
  const board = [];
  for (let r = 0; r < GRID; r++) {
    const row = [];
    for (let c = 0; c < GRID; c++) row.push({ letter: drawLetter(rng), gold: false });
    board.push(row);
  }
  'weave'.split('').forEach((letter, c) => {
    board[0][c] = { letter, gold: false };
  });
  return board;
}

/** All proper prefixes of dictionary words, for pruning the search. */
const PREFIXES = (() => {
  const set = new Set();
  for (const word of WORDS) {
    for (let i = 1; i < word.length; i++) set.add(word.slice(0, i));
  }
  return set;
})();

/** Is `str` the start of some dictionary word (or a word itself)? */
export function isWordPrefix(str) {
  return WORDS.has(str) || PREFIXES.has(str);
}

/**
 * Find a path spelling exactly `word` (depth-first search with
 * backtracking). The path is adjacent (8 directions), never reuses a tile,
 * and its first letter obeys the anchor rule (unless freePick or the anchor
 * is rare). Returns the path [[r, c], ...] or null. Used by keyboard
 * typing so an earlier greedy pick can move when the typed word needs a
 * different tile for its next letter.
 */
export function findPathForWord(board, word, anchor, freePick) {
  if (word.length === 0) return null;
  if (anchor !== null && !freePick && !FREE_ANCHORS.has(anchor) && word[0] !== anchor) return null;
  const visited = Array.from({ length: GRID }, () => Array(GRID).fill(false));

  function dfs(r, c, i, path) {
    if (i === word.length - 1) return [...path];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID || visited[nr][nc]) continue;
        if (board[nr][nc].letter !== word[i + 1]) continue;
        visited[nr][nc] = true;
        path.push([nr, nc]);
        const found = dfs(nr, nc, i + 1, path);
        if (found) return found;
        path.pop();
        visited[nr][nc] = false;
      }
    }
    return null;
  }

  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      if (board[r][c].letter !== word[0]) continue;
      visited[r][c] = true;
      const found = dfs(r, c, 0, [[r, c]]);
      visited[r][c] = false;
      if (found) return found;
    }
  }
  return null;
}

/**
 * Find a valid word on the board (depth-first over adjacent tiles).
 * anchor: required first letter, or null for any start. Returns
 * { word, path } for the longest word found, or null.
 * Pruned by the prefix set, so random letter strings die early.
 */
export function findWordOnBoard(board, anchor) {
  const free = anchor === null || FREE_ANCHORS.has(anchor);
  let best = null;
  const visited = Array.from({ length: GRID }, () => Array(GRID).fill(false));

  function dfs(r, c, word, path) {
    if (word.length >= MIN_WORD && WORDS.has(word)) {
      if (!best || word.length > best.word.length) best = { word, path: [...path] };
    }
    if (word.length >= MAX_WORD) return;
    // No dictionary word starts with this string: stop growing it.
    if (!PREFIXES.has(word)) return;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID || visited[nr][nc]) continue;
        visited[nr][nc] = true;
        path.push([nr, nc]);
        dfs(nr, nc, word + board[nr][nc].letter, path);
        path.pop();
        visited[nr][nc] = false;
      }
    }
  }

  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const letter = board[r][c].letter;
      if (!free && letter !== anchor) continue;
      visited[r][c] = true;
      dfs(r, c, letter, [[r, c]]);
      visited[r][c] = false;
      if (best && best.word.length >= 6) return best; // good enough, stop early
    }
  }
  return best;
}

/** The word the current selection spells ('' when nothing is picked). */
export function currentWord(state) {
  return state.selection.map(([r, c]) => state.board[r][c].letter).join('');
}

/** Is (r, c) unused and next to the last picked tile (or any tile, first pick)? */
export function canPick(state, r, c) {
  if (state.phase !== 'playing') return { ok: false, reason: 'phase' };
  if (state.selection.some(([sr, sc]) => sr === r && sc === c)) return { ok: false, reason: 'used' };
  const letter = state.board[r][c].letter;
  if (state.selection.length === 0) {
    if (
      state.anchor !== null &&
      !state.freePick &&
      !FREE_ANCHORS.has(state.anchor) &&
      letter !== state.anchor
    ) {
      return { ok: false, reason: 'anchor' };
    }
    return { ok: true };
  }
  const [lr, lc] = state.selection[state.selection.length - 1];
  if (Math.abs(lr - r) > 1 || Math.abs(lc - c) > 1) return { ok: false, reason: 'far' };
  return { ok: true };
}

/** Pick a tile. Returns { ok, reason? }. */
export function pickTile(state, r, c) {
  const check = canPick(state, r, c);
  if (!check.ok) return check;
  state.selection.push([r, c]);
  return { ok: true };
}

/** Un-pick the last tile. Returns true when something was removed. */
export function unpickLastTile(state) {
  return state.selection.pop() !== undefined;
}

/** Clear the whole selection. */
export function clearSelection(state) {
  state.selection = [];
}

/** Points for a word: length squared x10, chain bonus, quick bonus, gold x2. */
export function scoreWord(word, chain, usedGold, quick) {
  let points = word.length * word.length * 10 + (chain - 1) * 15 + (quick ? 25 : 0);
  if (usedGold) points *= 2;
  return points;
}

/**
 * Submit the current selection as a word.
 * Returns { ok, word?, points?, reason? }.
 * reason: 'short' | 'notword'. Anchor errors are stopped earlier, at pick time.
 */
export function submitWord(state) {
  const word = currentWord(state);
  if (state.selection.length < MIN_WORD) {
    return { ok: false, reason: 'short', word };
  }
  if (!WORDS.has(word)) {
    soundInvalid();
    state.message = `"${word.toUpperCase()}" is not in the word list — try another.`;
    state.messageKind = 'bad';
    return { ok: false, reason: 'notword', word };
  }
  const usedGold = state.selection.some(([r, c]) => state.board[r][c].gold);
  const now = Date.now();
  const quick = state.lastWordAt !== 0 && now - state.lastWordAt < 10000;
  state.chain += 1;
  const points = scoreWord(word, state.chain, usedGold, quick);
  state.score += points;
  state.lastWordAt = now;
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  state.wordsFound.push({ word, points });
  state.anchor = word[word.length - 1];
  state.freePick = false;
  clearUsedTiles(state);
  clearSelection(state);
  soundValid();
  // Show every component so the total adds up: base + chain + quick,
  // doubled when a gold tile was used. (Gold doubles the whole sum.)
  const base = word.length * word.length * 10;
  const chainBonus = (state.chain - 1) * 15;
  const quickBonus = quick ? 25 : 0;
  const parts = [`${word.toUpperCase()} +${points}`, `base ${base}`];
  if (chainBonus > 0) parts.push(`chain +${chainBonus}`);
  if (quickBonus > 0) parts.push(`quick +${quickBonus}`);
  if (usedGold) parts.push('gold ×2');
  state.message = parts.join(' · ');
  state.messageKind = 'good';
  refreshAnchorState(state);
  return { ok: true, word, points };
}

/**
 * After the board changes, make sure the player is never stuck:
 * - no word at all on the board -> fresh board, free (does not cost a shuffle);
 * - no word starts with the anchor -> free pick for the next word.
 * Appends a note to state.message when it frees something.
 */
function refreshAnchorState(state) {
  if (!findWordOnBoard(state.board, null)) {
    state.board = createBoard(state.rng);
    state.freePick = true;
    state.message += ' · Fresh board — no words were left!';
    return;
  }
  if (
    state.anchor !== null &&
    !FREE_ANCHORS.has(state.anchor) &&
    !findWordOnBoard(state.board, state.anchor)
  ) {
    state.freePick = true;
    state.message += ` · No word starts with ${state.anchor.toUpperCase()} — free pick!`;
  }
}

/** Clear the picked tiles; the tiles above fall down, new ones drop in. */
function clearUsedTiles(state) {
  const used = new Set(state.selection.map(([r, c]) => `${r},${c}`));
  for (let c = 0; c < GRID; c++) {
    const kept = [];
    for (let r = GRID - 1; r >= 0; r--) {
      if (!used.has(`${r},${c}`)) kept.push(state.board[r][c]);
    }
    for (let r = GRID - 1; r >= 0; r--) {
      if (kept.length > 0) {
        state.board[r][c] = kept.shift();
      } else {
        state.board[r][c] = { letter: drawLetter(state.rng), gold: state.rng() < GOLD_CHANCE };
      }
    }
  }
}

/** Replace the whole board (limited uses per round). Returns true if used. */
export function reshuffleBoard(state) {
  if (state.phase !== 'playing' || state.shufflesLeft <= 0) return false;
  state.shufflesLeft -= 1;
  state.board = createBoard(state.rng);
  clearSelection(state);
  state.message = 'Board shuffled — fresh letters!';
  state.messageKind = 'good';
  refreshAnchorState(state);
  return true;
}

/** Start a round: fresh board, zero score, clock running. */
export function startRound(state) {
  state.phase = 'playing';
  // Screenshot mode freezes the clock (timerFrozen = true); a new round
  // must always unfreeze it, or Play again after ?shot=end leaves the
  // clock standing still.
  state.timerFrozen = false;
  state.board = createBoard(state.rng);
  state.selection = [];
  state.anchor = null;
  state.freePick = false;
  state.score = 0;
  state.chain = 0;
  state.bestWord = null;
  state.wordsFound = [];
  state.timeLeft = ROUND_SECONDS;
  state.shufflesLeft = SHUFFLES_PER_ROUND;
  state.lastWordAt = 0;
  state.message = 'Spell a word — click or type adjacent letters!';
  state.messageKind = '';
  state._lastTickSecond = -1;
}

/** Advance the clock by dt seconds. Ends the round at zero. */
export function tick(state, dt) {
  if (state.phase !== 'playing' || state.timerFrozen) return;
  state.timeLeft -= dt;
  const whole = Math.ceil(state.timeLeft);
  if (whole <= 10 && whole > 0 && whole !== state._lastTickSecond) {
    state._lastTickSecond = whole;
    soundTick();
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endRound(state);
  }
}

/** Finish the round and show the results. */
export function endRound(state) {
  state.phase = 'end';
  state.selection = [];
  soundGameOver();
}

/** The anchor rule, as one readable line for the screen. */
export function anchorLine(state) {
  if (state.anchor === null) return 'First word: any letters — go!';
  if (state.freePick) {
    return `No word starts with ${state.anchor.toUpperCase()} — FREE anchor: any word!`;
  }
  if (FREE_ANCHORS.has(state.anchor)) {
    return `Anchor ${state.anchor.toUpperCase()} is rare — FREE anchor: any word!`;
  }
  return `Next word must start with ${state.anchor.toUpperCase()}`;
}

/** A random seed for a casual game (screenshot mode passes its own). */
export function randomSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

export { randomInt };
