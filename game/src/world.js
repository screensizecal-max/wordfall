// world.js — Wordfall's rules: the raining letters, the chain rule,
// scoring, combos, levels, hints and game over. Pure simulation plus
// event-driven player actions (select / submit / hint).
import { STEP, BOARD, RAIN, WORDS_PER_LEVEL, HINTS, MIN_WORD, LETTER_VALUES, lengthMult, comboMult } from './config.js';
import { mulberry32 } from './rng.js';
import { isWord, wordsStartingWith, findWordFromLetters } from './words.js';

export const EVENT_SELECT = 'select';
export const EVENT_INVALID = 'invalid';
export const EVENT_VALID = 'valid';
export const EVENT_LEVEL = 'level';
export const EVENT_OVER = 'over';
export const EVENT_HINT = 'hint';
export const EVENT_LAND = 'land';

/** English letter frequency, for random spawns (most common first). */
const FREQ = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPFFFHHVVWWYYKJXQZ';

const DANGER_Y = BOARD.top + 4; // a tile landing above this line ends the game
const PITCH = BOARD.tile + BOARD.gap;

function colX(col) {
  return BOARD.x + col * PITCH;
}

export function createWorld(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  const state = {
    screen: 'title', // title | play | paused | over
    tiles: [],       // {id, letter, col, y, vy, landed, selected, order, pop, hint}
    nextId: 1,
    spawnTimer: 0.8,
    spawnCount: 0,
    targetWord: null,
    targetIdx: 0,
    selection: [],   // tile ids, in click order
    chain: null,     // required first letter of the next word
    score: 0,
    best: null,
    newBest: false,
    level: 1,
    words: 0,        // words accepted this game
    combo: 0,
    hintsLeft: HINTS,
    time: 0,
    found: [],       // accepted words, newest first
    message: null,   // {text, kind, until}
    particles: [],   // {x,y,vx,vy,life,maxLife,color,size,text}
    hintTiles: null, // {ids, until}
    shake: 0,
    finalScore: 0,
    finalWords: 0,
    rng,
  };
  const world = { state, rng };

  world.reset = () => {
    state.screen = 'title';
    state.tiles = [];
    state.selection = [];
    state.chain = null;
    state.score = 0;
    state.newBest = false;
    state.level = 1;
    state.words = 0;
    state.combo = 0;
    state.hintsLeft = HINTS;
    state.time = 0;
    state.found = [];
    state.message = null;
    state.particles = [];
    state.hintTiles = null;
    state.shake = 0;
    state.spawnTimer = 0.8;
    state.spawnCount = 0;
    state.targetWord = null;
    state.targetIdx = 0;
  };

  world.begin = () => {
    world.reset();
    state.screen = 'play';
    pickTarget(true);
    showMessage('Spell a word — click or type the letters!', 'info', 3);
  };

  function showMessage(text, kind, secs) {
    state.message = { text, kind, until: state.time + (secs || 2.2) };
  }

  function pickTarget(first) {
    const letter = state.chain || String.fromCharCode(65 + Math.floor(state.rng() * 26));
    let pool = wordsStartingWith(letter);
    // Short targets are formable fast, so the board is (almost) always
    // solvable — prefer 3-4 letter words, then 5, then anything.
    const short = pool.filter((w) => w.length <= 4);
    if (short.length) pool = short;
    else {
      const mid = pool.filter((w) => w.length <= 5);
      if (mid.length) pool = mid;
    }
    if (!pool.length) { state.targetWord = null; state.targetIdx = 0; return; }
    state.targetWord = pool[Math.floor(state.rng() * pool.length)];
    state.targetIdx = 0;
  }

  function fallSpeed() {
    return RAIN.baseFall + RAIN.fallPerLevel * (state.level - 1);
  }

  function spawnInterval() {
    return Math.max(RAIN.minSpawn, RAIN.baseSpawn - RAIN.spawnPerLevel * (state.level - 1));
  }

  function landedCount(col) {
    let n = 0;
    for (const t of state.tiles) if (t.col === col && t.landed) n++;
    return n;
  }

  function restY(col) {
    return BOARD.bottom - (landedCount(col) + 1) * PITCH;
  }

  function spawnTile() {
    // Never spawn into a column twice in a row when another is free.
    let col = Math.floor(state.rng() * BOARD.cols);
    let guard = 0;
    while (guard++ < 8 && state.tiles.some((t) => t.col === col && !t.landed && t.y < BOARD.top + 90)) {
      col = Math.floor(state.rng() * BOARD.cols);
    }
    let letter;
    state.spawnCount++;
    if (state.targetWord && state.targetIdx < state.targetWord.length && state.spawnCount % 2 === 0) {
      // Every second spawn is the next letter of the target word, so a
      // playable word always arrives within a few seconds.
      letter = state.targetWord[state.targetIdx++];
    } else if (state.chain && state.rng() < 0.15) {
      // Weight the chain letter itself: words starting with it stay
      // formable even after a rare letter like Y or J.
      letter = state.chain;
    } else {
      letter = FREQ[Math.floor(state.rng() * FREQ.length)];
    }
    state.tiles.push({
      id: state.nextId++, letter, col,
      y: BOARD.top - BOARD.tile - 4, vy: fallSpeed(),
      landed: false, selected: false, order: 0, pop: 0, hint: false,
    });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < (n || 8); i++) {
      const a = state.rng() * Math.PI * 2;
      const sp = 60 + state.rng() * 160;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.5, maxLife: 0.5, color, size: 3 + state.rng() * 4, text: null,
      });
    }
  }

  function floatText(x, y, text, color) {
    state.particles.push({ x, y, vx: 0, vy: -46, life: 1.1, maxLife: 1.1, color, size: 22, text });
  }

  function tileById(id) {
    return state.tiles.find((t) => t.id === id);
  }

  world.selectTile = (tile) => {
    if (state.screen !== 'play' || !tile || tile.pop) return null;
    if (tile.selected) {
      tile.selected = false;
      state.selection = state.selection.filter((id) => id !== tile.id);
      state.tiles.forEach((t) => { if (t.selected) t.order = state.selection.indexOf(t.id) + 1; });
      return EVENT_SELECT;
    }
    tile.selected = true;
    state.selection.push(tile.id);
    tile.order = state.selection.length;
    return EVENT_SELECT;
  };

  world.selectLetter = (letter) => {
    if (state.screen !== 'play') return null;
    const L = letter.toUpperCase();
    let best = null;
    for (const t of state.tiles) {
      if (t.letter === L && !t.selected && !t.pop && (!best || t.y > best.y)) best = t;
    }
    return best ? world.selectTile(best) : null;
  };

  world.clearSelection = () => {
    for (const id of state.selection) {
      const t = tileById(id);
      if (t) t.selected = false;
    }
    state.selection = [];
  };

  world.currentWord = () => state.selection.map((id) => tileById(id)?.letter || '').join('');

  world.submit = () => {
    if (state.screen !== 'play') return null;
    const word = world.currentWord();
    if (word.length < MIN_WORD) {
      showMessage(`Too short — words need ${MIN_WORD}+ letters`, 'bad', 1.6);
      state.combo = 0;
      state.shake = 0.25;
      return EVENT_INVALID;
    }
    if (state.chain && word[0] !== state.chain) {
      showMessage(`Chain rule: this word must start with “${state.chain}”`, 'bad', 2);
      state.combo = 0;
      state.shake = 0.25;
      return EVENT_INVALID;
    }
    if (!isWord(word)) {
      showMessage(`“${word}” is not in the word list`, 'bad', 1.8);
      state.combo = 0;
      state.shake = 0.25;
      return EVENT_INVALID;
    }
    // Valid: score it, pop the tiles, advance the chain.
    let base = 0;
    for (const ch of word) base += LETTER_VALUES[ch] || 1;
    const points = Math.round(base * lengthMult(word.length) * comboMult(state.combo + 1));
    state.score += points;
    state.combo += 1;
    state.words += 1;
    state.found.unshift(word);
    if (state.found.length > 9) state.found.length = 9;
    const removed = state.selection.map((id) => tileById(id)).filter(Boolean);
    for (const t of removed) {
      t.pop = 0.28;
      t.selected = false;
      burst(t.x + BOARD.tile / 2, t.y + BOARD.tile / 2, '#ffb703', 6);
    }
    const cx = removed.length ? removed.reduce((s, t) => s + t.x, 0) / removed.length + BOARD.tile / 2 : 640;
    const cy = removed.length ? Math.min(...removed.map((t) => t.y)) : 300;
    floatText(cx, cy - 10, `+${points}`, '#39d98a');
    state.selection = [];
    state.chain = word[word.length - 1];
    pickTarget(false);
    showMessage(`+${points} — ${word}!  Next word starts with “${state.chain}”`, 'good', 2.2);
    if (state.words % WORDS_PER_LEVEL === 0) {
      state.level += 1;
      showMessage(`Level ${state.level} — the rain falls faster!`, 'good', 2.4);
      return EVENT_LEVEL;
    }
    return EVENT_VALID;
  };

  world.hint = () => {
    if (state.screen !== 'play') return null;
    if (state.hintsLeft <= 0) {
      showMessage('No hints left — trust your eyes!', 'bad', 1.8);
      return EVENT_INVALID;
    }
    const letters = state.tiles.filter((t) => !t.pop).map((t) => t.letter);
    const word = findWordFromLetters(letters, state.chain);
    if (!word) {
      showMessage('No word on the board yet — wait for more letters', 'info', 2);
      return null;
    }
    state.hintsLeft -= 1;
    // Map the word's letters to tiles, lowest first.
    const used = new Set();
    const ids = [];
    for (const ch of word) {
      let best = null;
      for (const t of state.tiles) {
        if (t.letter === ch && !t.pop && !used.has(t.id) && (!best || t.y > best.y)) best = t;
      }
      if (!best) break;
      used.add(best.id);
      ids.push(best.id);
    }
    state.hintTiles = { ids, until: state.time + 3.5, word };
    showMessage(`Hint: try “${word}” — the glowing tiles`, 'info', 3);
    return EVENT_HINT;
  };

  /** Play one word automatically (used by shots and tests). */
  world.autoPlay = () => {
    if (state.screen !== 'play') return false;
    const letters = state.tiles.filter((t) => !t.pop).map((t) => t.letter);
    let word = null;
    if (state.targetWord) {
      const counts = {};
      for (const l of letters) counts[l] = (counts[l] || 0) + 1;
      const need = {};
      let ok = true;
      for (const ch of state.targetWord) {
        need[ch] = (need[ch] || 0) + 1;
        if (need[ch] > (counts[ch] || 0)) { ok = false; break; }
      }
      if (ok && (!state.chain || state.targetWord[0] === state.chain)) word = state.targetWord;
    }
    if (!word) word = findWordFromLetters(letters, state.chain);
    if (!word) return false;
    world.clearSelection();
    const used = new Set();
    for (const ch of word) {
      let best = null;
      for (const t of state.tiles) {
        if (t.letter === ch && !t.selected && !t.pop && !used.has(t.id) && (!best || t.y > best.y)) best = t;
      }
      if (!best) { world.clearSelection(); return false; }
      used.add(best.id);
      world.selectTile(best);
    }
    const result = world.submit();
    return result === EVENT_VALID || result === EVENT_LEVEL;
  };

  /** Debug helper for the end shot: stack every column almost full. */
  world.debugFill = (height) => {
    for (let col = 0; col < BOARD.cols; col++) {
      for (let i = 0; i < height; i++) {
        state.tiles.push({
          id: state.nextId++, letter: FREQ[Math.floor(state.rng() * FREQ.length)], col,
          y: BOARD.bottom - (i + 1) * PITCH, vy: 0,
          landed: true, selected: false, order: 0, pop: 0, hint: false,
        });
      }
    }
  };

  world.gameOver = () => {
    state.screen = 'over';
    state.finalScore = state.score;
    state.finalWords = state.words;
    state.newBest = state.best === null || state.score > state.best;
    if (state.newBest) state.best = state.score;
    showMessage('', 'info', 0);
    return EVENT_OVER;
  };

  world.step = (dt) => {
    const events = [];
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    // Particles.
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    // Popping tiles fade out, then leave the board.
    for (const t of state.tiles) if (t.pop > 0) t.pop -= dt;
    state.tiles = state.tiles.filter((t) => t.pop <= 0);
    if (state.hintTiles && state.time > state.hintTiles.until) state.hintTiles = null;

    if (state.screen !== 'play') return events;
    // Spawn the rain.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnTile();
      state.spawnTimer = spawnInterval();
    }
    // Each tile's rest position is its rank in its column (lowest tile
    // rests on the floor, the next on it, and so on). Recomputing every
    // step makes tiles drop into gaps left by popped tiles, and makes
    // several falling tiles in one column stack correctly.
    for (let col = 0; col < BOARD.cols; col++) {
      const colTiles = state.tiles
        .filter((t) => t.col === col && !t.pop)
        .sort((a, b) => b.y - a.y);
      colTiles.forEach((t, i) => { t.rest = BOARD.bottom - (i + 1) * PITCH; });
    }
    // Fall toward the rest position; land on arrival.
    for (const t of state.tiles) {
      if (t.pop || t.rest === undefined) continue;
      if (t.landed && t.y < t.rest - 0.5) t.landed = false; // gap opened below
      if (t.landed) continue;
      t.y += t.vy * dt;
      if (t.y >= t.rest) {
        t.y = t.rest;
        t.landed = true;
        if (t.rest < DANGER_Y) {
          events.push(world.gameOver());
          return events;
        }
        events.push(EVENT_LAND);
      }
    }
    return events;
  };

  world.dangerY = DANGER_Y;
  world.colX = colX;
  world.restY = restY;
  world.landedCount = landedCount;
  return world;
}
