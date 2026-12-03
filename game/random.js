// random.js — seeded random numbers and the letter bag for WORDLOOM.
// One job: deterministic randomness (so a seed replays the same board)
// and English-frequency letter draws for new tiles.

/** Mulberry32: a tiny seeded PRNG. Same seed -> same sequence. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** English letter frequency (per 100 tiles). Rare letters stay rare. */
const LETTER_BAG =
  'eeeeeeeeeeee' + // 12
  'ttttttttt' + // 9
  'aaaaaaaa' + // 8
  'oooooooo' + // 8
  'iiiiiii' + // 7
  'nnnnnnn' + // 7
  'ssssss' + // 6
  'hhhhhh' + // 6
  'rrrrrr' + // 6
  'dddd' + // 4
  'llll' + // 4
  'uuu' + // 3
  'ccc' + // 3
  'mmm' + // 3
  'ww' + // 2
  'ff' + // 2
  'gg' + // 2
  'yy' + // 2
  'pp' + // 2
  'bb' + // 2
  'v' + 'k' + 'j' + 'x' + 'q' + 'z'; // 1 each

/** Draw one letter from the frequency bag using the given rng. */
export function drawLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

/** Pick a random integer in [0, n) using the given rng. */
export function randomInt(rng, n) {
  return Math.floor(rng() * n);
}
