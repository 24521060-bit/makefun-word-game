// render.js — WORDLOOM screen drawing. One job: turn state into DOM.
// The board is rebuilt only when its letters change; selection and the
// clock are updated in place, so nothing flickers while you play.

import { anchorLine, currentWord } from './game.js';

let boardSignature = '';

function boardSig(state) {
  return state.board.map((row) => row.map((t) => t.letter + (t.gold ? '*' : '')).join('')).join('|');
}

function el(id) {
  return document.getElementById(id);
}

/** Show exactly one of the three screens. */
function showScreen(name) {
  for (const screen of ['start', 'play', 'end']) {
    el(`screen-${screen}`).classList.toggle('hidden', screen !== name);
  }
}

/** Build (or rebuild) the 5x5 tile grid. */
function renderBoard(state) {
  const sig = boardSig(state);
  const boardEl = el('board');
  if (sig === boardSignature && boardEl.children.length > 0) return;
  boardSignature = sig;
  boardEl.innerHTML = '';
  for (let r = 0; r < state.board.length; r++) {
    for (let c = 0; c < state.board[r].length; c++) {
      const tile = state.board[r][c];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tile' + (tile.gold ? ' gold' : '');
      button.dataset.r = String(r);
      button.dataset.c = String(c);
      button.setAttribute('aria-label', `Tile ${tile.letter.toUpperCase()}${tile.gold ? ', gold, double points' : ''}`);
      const letter = document.createElement('span');
      letter.className = 'tile-letter';
      letter.textContent = tile.letter.toUpperCase();
      button.appendChild(letter);
      if (tile.gold) {
        const star = document.createElement('span');
        star.className = 'tile-gold';
        star.textContent = '×2';
        button.appendChild(star);
      }
      boardEl.appendChild(button);
    }
  }
}

/** Mark picked tiles (with pick order) and hint the tiles next to the last pick. */
function renderSelection(state) {
  const picked = new Map(state.selection.map(([r, c], i) => [`${r},${c}`, i + 1]));
  const last = state.selection[state.selection.length - 1];
  for (const button of el('board').children) {
    const key = `${button.dataset.r},${button.dataset.c}`;
    const order = picked.get(key);
    button.classList.toggle('selected', order !== undefined);
    const badge = button.querySelector('.tile-order');
    if (order !== undefined) {
      if (!badge) {
        const b = document.createElement('span');
        b.className = 'tile-order';
        button.appendChild(b);
      }
      button.querySelector('.tile-order').textContent = String(order);
    } else if (badge) {
      badge.remove();
    }
    let near = false;
    if (last) {
      const r = Number(button.dataset.r);
      const c = Number(button.dataset.c);
      near = Math.abs(r - last[0]) <= 1 && Math.abs(c - last[1]) <= 1 && order === undefined;
    }
    button.classList.toggle('near', near);
  }
}

function renderHud(state) {
  el('score-value').textContent = String(state.score);
  el('chain-value').textContent = `x${state.chain}`;
  el('anchor-value').textContent =
    state.anchor === null ? '—' : state.anchor.toUpperCase();
  el('anchor-note').textContent = anchorLine(state);
  const seconds = Math.ceil(state.timeLeft);
  el('time-value').textContent = `${seconds}s`;
  const bar = el('time-bar');
  bar.style.width = `${Math.max(0, (state.timeLeft / 90) * 100)}%`;
  bar.classList.toggle('low', state.timeLeft <= 10);
  el('shuffle-count').textContent = String(state.shufflesLeft);
  el('submit-btn').disabled = state.selection.length < 3;
  el('clear-btn').disabled = state.selection.length === 0;
  el('shuffle-btn').disabled = state.shufflesLeft <= 0;
}

function renderWordLine(state) {
  const word = currentWord(state);
  el('current-word').textContent = word === '' ? '…' : word.toUpperCase();
  el('current-word').classList.toggle('empty', word === '');
  const message = el('message');
  message.textContent = state.message;
  message.className = `message ${state.messageKind}`;
}

/** Draw the chain line (PA1): an SVG polyline through the picked tiles in
 *  pick order, so the twist reads on a still screenshot. Tile offsets are
 *  relative to the positioned .board-wrap, which is the SVG's own frame.
 *  A pale halo sits under the line so it reads on cream, teal and gold. */
function renderChainLine(state) {
  const svg = el('chain-line');
  const halo = el('chain-line-halo');
  const main = el('chain-line-main');
  const boardEl = el('board');
  if (!svg || !halo || !main || !boardEl) return;
  svg.setAttribute('viewBox', `0 0 ${boardEl.clientWidth} ${boardEl.clientHeight}`);
  if (state.selection.length < 2) {
    halo.setAttribute('points', '');
    main.setAttribute('points', '');
    return;
  }
  const pts = [];
  for (const [r, c] of state.selection) {
    const tile = boardEl.querySelector(`.tile[data-r="${r}"][data-c="${c}"]`);
    if (!tile) {
      halo.setAttribute('points', '');
      main.setAttribute('points', '');
      return;
    }
    pts.push(`${tile.offsetLeft + tile.offsetWidth / 2},${tile.offsetTop + tile.offsetHeight / 2}`);
  }
  const points = pts.join(' ');
  halo.setAttribute('points', points);
  main.setAttribute('points', points);
}

function renderLog(state) {
  const log = el('word-log');
  log.innerHTML = '';
  // Chain order (oldest first), not newest first: the log must read as the
  // chain was played, so a screenshot proves the twist. The list is kept
  // scrolled to the bottom so the latest word stays visible.
  const recent = state.wordsFound.slice(-6);
  if (recent.length === 0) {
    const li = document.createElement('li');
    li.className = 'log-empty';
    li.textContent = 'No words yet — find your first!';
    log.appendChild(li);
    return;
  }
  for (const entry of recent) {
    const li = document.createElement('li');
    const word = document.createElement('span');
    word.className = 'log-word';
    word.textContent = entry.word.toUpperCase();
    const points = document.createElement('span');
    points.className = 'log-points';
    points.textContent = `+${entry.points}`;
    li.appendChild(word);
    li.appendChild(points);
    log.appendChild(li);
  }
  log.scrollTop = log.scrollHeight;
}

function renderEnd(state) {
  el('final-score').textContent = String(state.score);
  el('final-words').textContent = String(state.wordsFound.length);
  el('final-best').textContent = state.bestWord
    ? `${state.bestWord.word.toUpperCase()} (+${state.bestWord.points})`
    : '—';
  const list = el('final-list');
  list.innerHTML = '';
  // Chain order, not points order: the list must read as the chain was
  // played. The best word is already highlighted above as "Best word".
  const sorted = [...state.wordsFound];
  for (const entry of sorted) {
    const li = document.createElement('li');
    const word = document.createElement('span');
    word.className = 'log-word';
    word.textContent = entry.word.toUpperCase();
    const points = document.createElement('span');
    points.className = 'log-points';
    points.textContent = `+${entry.points}`;
    li.appendChild(word);
    li.appendChild(points);
    list.appendChild(li);
  }
}

/** Redraw everything from the current state. Cheap enough to call often. */
export function render(state) {
  // Phase 'playing' shows the screen named 'play'.
  showScreen(state.phase === 'playing' ? 'play' : state.phase);
  el('sound-btn').textContent = state.soundOn ? '🔊 Sound on' : '🔇 Muted';
  if (state.phase === 'playing') {
    renderBoard(state);
    renderSelection(state);
    renderChainLine(state);
    renderHud(state);
    renderWordLine(state);
    renderLog(state);
  }
  if (state.phase === 'end') renderEnd(state);
}
