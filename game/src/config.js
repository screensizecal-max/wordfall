// config.js — every tunable fact about Wordfall: the board, the rain,
// the scoring and the look. Data only; no logic.
export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Board geometry: 10 columns of tiles raining down the middle. */
export const BOARD = {
  x: 300,        // left edge of the board
  top: 100,      // where tiles enter
  bottom: 620,   // the floor tiles land on
  cols: 10,
  tile: 60,      // tile side in px
  gap: 8,        // gap between tiles
  maxStack: 7,   // a column this full ends the game on the next landing
  dangerAt: 5,   // stacks this tall show the danger warning
};

/** Rain speed and spawn pacing, by level. */
export const RAIN = {
  baseFall: 72,       // px/s at level 1
  fallPerLevel: 11,   // extra px/s per level
  baseSpawn: 1.55,    // seconds between spawns at level 1
  spawnPerLevel: 0.12,// faster per level
  minSpawn: 0.55,
};

/** Words found per level-up. */
export const WORDS_PER_LEVEL = 5;

/** Hints per game. */
export const HINTS = 3;

/** Minimum word length. */
export const MIN_WORD = 3;

/** Scrabble-like letter values. */
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

/** Length bonus multiplier by word length. */
export function lengthMult(len) {
  if (len <= 3) return 1;
  if (len === 4) return 1.5;
  if (len === 5) return 2;
  if (len === 6) return 2.5;
  return 3;
}

/** Combo multiplier: +25% per consecutive valid word, capped at x3. */
export function comboMult(combo) {
  return Math.min(3, 1 + 0.25 * Math.max(0, combo - 1));
}

export const PALETTE = {
  bg: '#1b1035',
  bg2: '#241447',
  panel: 'rgba(10, 6, 24, 0.72)',
  panelBorder: 'rgba(255, 183, 3, 0.5)',
  text: '#f5f7fa',
  muted: '#b8c4d4',
  gold: '#ffb703',
  cyan: '#00e5ff',
  green: '#39d98a',
  red: '#ff5c5c',
  purple: '#b388ff',
  tile: '#fff3c4',
  tileRare: '#ffd166',
  tileEpic: '#e0aaff',
  tileEdge: '#8a6d3b',
  selected: '#00e5ff',
  danger: '#ff5c5c',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Consolas", "SF Mono", ui-monospace, monospace';

/** Where the best score is kept between visits (this browser). */
export const BEST_KEY = 'wordfall.best';
