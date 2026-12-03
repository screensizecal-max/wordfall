// main.js — wires Wordfall together: the fixed-step loop, keyboard
// and pointer input, sounds, the best-score save, and the ?shot=
// staging used for the screenshots.
import { STEP, VIEW } from './config.js';
import { createWorld, EVENT_SELECT, EVENT_INVALID, EVENT_VALID, EVENT_LEVEL, EVENT_OVER, EVENT_HINT, EVENT_LAND } from './world.js';
import { render, W, H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { createInput, tileAt } from './input.js';
import { stageShot } from './shots.js';
import { loadBest, saveBest } from './state.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const isShot = !!shotName && ['play', 'start', 'end', 'combo'].includes(shotName);

const world = createWorld(isShot ? 1 : (Date.now() % 2147483647));
const state = world.state;
window.__wordfall = { world, state };
state.best = loadBest();
if (isShot) setMuted(true);

const { attach, onClick } = createInput(canvas);

function playEvents(events) {
  for (const e of events) {
    if (e === EVENT_SELECT) sfx.select();
    else if (e === EVENT_INVALID) sfx.invalid();
    else if (e === EVENT_VALID) sfx.valid();
    else if (e === EVENT_LEVEL) sfx.level();
    else if (e === EVENT_OVER) {
      sfx.over();
      if (state.newBest) saveBest(state.score);
    } else if (e === EVENT_HINT) sfx.hint();
    else if (e === EVENT_LAND) sfx.land();
  }
}

function setStatus() {
  const el = $('status');
  if (!el) return;
  const word = world.currentWord();
  if (state.screen === 'over') {
    el.textContent = `Game over. Score ${state.finalScore}, ${state.finalWords} words. Press Enter to play again.`;
  } else if (state.screen === 'title') {
    el.textContent = 'Wordfall. Press Enter to play — every word must start with the last letter of the one before it.';
  } else if (state.screen === 'paused') {
    el.textContent = 'Paused. Press P to resume.';
  } else {
    el.textContent = word
      ? `Word so far: ${word}. ${state.chain ? `Next word must start with “${state.chain}”.` : ''} Enter to submit.`
      : state.chain
        ? `Score ${state.score}. Next word must start with “${state.chain}”.`
        : `Score ${state.score}. Spell any word to start the chain.`;
  }
}

function submitWord() {
  if (state.screen !== 'play') return;
  playEvents([world.submit()]);
  setStatus();
}

function clearWord() {
  if (state.screen !== 'play') return;
  world.clearSelection();
  setStatus();
}

function doHint() {
  if (state.screen !== 'play') return;
  playEvents([world.hint()]);
  setStatus();
}

if (isShot) {
  const staged = stageShot(shotName, world);
  render(ctx, state, world, 1.2);
  setStatus();
  document.title = `Wordfall — ${shotName}`;
  window.__shotReady = true;
} else {
  onClick((x, y) => {
    if (state.screen === 'title' || state.screen === 'over') { world.begin(); setStatus(); return; }
    if (state.screen !== 'play') return;
    const tile = tileAt(world, x, y);
    if (tile) {
      playEvents([world.selectTile(tile)]);
      setStatus();
    }
  });
  attach({
    onLetter: (letter) => {
      if (state.screen !== 'play') return;
      playEvents([world.selectLetter(letter)]);
      setStatus();
    },
    onSubmit: () => {
      if (state.screen === 'title' || state.screen === 'over') { world.begin(); setStatus(); return; }
      submitWord();
    },
    onClear: clearWord,
    onHint: doHint,
    onStart: () => {
      if (state.screen === 'title' || state.screen === 'over') { world.begin(); setStatus(); }
    },
    onPause: () => {
      if (state.screen === 'play') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'play';
      setStatus();
    },
    onMute: () => {
      setMuted(!isMuted());
      const btn = $('soundBtn');
      if (btn) btn.textContent = isMuted() ? 'Sound off' : 'Sound on';
    },
  });
  const soundBtn = $('soundBtn');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      setMuted(!isMuted());
      soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
    });
  }
  const submitBtn = $('submitBtn');
  if (submitBtn) submitBtn.addEventListener('click', submitWord);
  const hintBtn = $('hintBtn');
  if (hintBtn) hintBtn.addEventListener('click', doHint);
  const clearBtn = $('clearBtn');
  if (clearBtn) clearBtn.addEventListener('click', clearWord);
  const startBtn = $('startBtn');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (state.screen === 'title' || state.screen === 'over' || state.screen === 'paused') {
        world.begin();
        setStatus();
      }
    });
  }

  setStatus();
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state.screen === 'play') {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        playEvents(world.step(STEP));
        acc -= STEP;
        guard++;
      }
      if (guard >= 8) acc = 0;
    } else if (state.screen === 'title' || state.screen === 'over') {
      // Let pop animations and particles settle on the end card.
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        world.step(STEP);
        acc -= STEP;
        guard++;
      }
      if (guard >= 8) acc = 0;
    }
    render(ctx, state, world, now / 1000);
    setStatus();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
