// input.js — keyboard and pointer for Wordfall: type letters to pick
// tiles, Enter submits, Backspace unpicks, H hints, P pauses, M mutes.
// Clicking a tile toggles it into the word tray.
import { VIEW, BOARD } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  let lastPointer = null;
  let clickHandler = null;

  function toView(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (VIEW.width / r.width),
      y: (e.clientY - r.top) * (VIEW.height / r.height),
    };
  }

  canvas.addEventListener('pointermove', (e) => { lastPointer = toView(e); });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toView(e);
    lastPointer = p;
    if (clickHandler) clickHandler(p.x, p.y);
  });

  return {
    keys,
    onClick(fn) { clickHandler = fn; },
    attach({ onLetter, onSubmit, onClear, onHint, onStart, onPause, onMute }) {
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (e.repeat) return;
        keys.add(e.key);
        // Special keys first: P, H and M are letters too, so they must
        // not fall through to the letter-picker below.
        if (e.key === 'Enter') onSubmit();
        else if (e.key === 'Backspace') onClear();
        else if (e.key === 'Escape') onClear();
        else if (e.key.toLowerCase() === 'h') onHint();
        else if (e.key.toLowerCase() === 'p') onPause();
        else if (e.key.toLowerCase() === 'm') onMute();
        else if (e.key === ' ') onStart();
        else if (/^[a-zA-Z]$/.test(e.key)) onLetter(e.key.toUpperCase());
      });
      window.addEventListener('keyup', (e) => keys.delete(e.key));
      window.addEventListener('blur', () => keys.clear());
    },
  };
}

/** Which tile (if any) sits at view coordinates (x, y)? */
export function tileAt(world, x, y) {
  if (x < BOARD.x || x > BOARD.x + BOARD.cols * (BOARD.tile + BOARD.gap)) return null;
  let best = null;
  for (const t of world.state.tiles) {
    if (t.pop) continue;
    const tx = world.colX(t.col);
    if (x >= tx && x <= tx + BOARD.tile && y >= t.y && y <= t.y + BOARD.tile) {
      if (!best || t.y > best.y) best = t;
    }
  }
  return best;
}
