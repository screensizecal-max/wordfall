// render.js — every pixel Wordfall draws: the title card with its
// how-to-play panel, the raining board, the HUD, the word tray and the
// game-over card. Canvas 2D only; no images, no network.
import { VIEW, BOARD, PALETTE, FONT, FONT_MONO, LETTER_VALUES, comboMult } from './config.js';

export const W = VIEW.width;
export const H = VIEW.height;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileColor(letter) {
  const v = LETTER_VALUES[letter] || 1;
  if (v >= 8) return PALETTE.tileEpic;
  if (v >= 4) return PALETTE.tileRare;
  return PALETTE.tile;
}

function drawTile(ctx, t, now, world) {
  const x = world.colX(t.col);
  const y = t.y;
  const size = BOARD.tile;
  const popScale = t.pop ? Math.max(0.2, t.pop / 0.28) : 1;
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(popScale, popScale);
  ctx.translate(-cx, -cy);
  if (t.pop) ctx.globalAlpha = Math.max(0, t.pop / 0.28);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, x + 2, y + 4, size, size, 10);
  ctx.fill();
  // Face.
  ctx.fillStyle = tileColor(t.letter);
  rr(ctx, x, y, size, size, 10);
  ctx.fill();
  ctx.lineWidth = t.selected ? 4 : 2;
  ctx.strokeStyle = t.selected ? PALETTE.selected : PALETTE.tileEdge;
  rr(ctx, x, y, size, size, 10);
  ctx.stroke();
  // Letter.
  ctx.fillStyle = '#241447';
  ctx.font = `700 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.letter, cx, cy - 4);
  // Value pip.
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = '#6b5320';
  ctx.textAlign = 'right';
  ctx.fillText(String(LETTER_VALUES[t.letter] || 1), x + size - 7, y + size - 8);
  // Selection order.
  if (t.selected) {
    ctx.fillStyle = PALETTE.selected;
    ctx.beginPath();
    ctx.arc(x + size - 12, y + 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#062a33';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(t.order), x + size - 12, y + 13);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();
}

function drawBackground(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.bg);
  g.addColorStop(1, PALETTE.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint falling-letter ambience in the margins.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.font = `700 28px ${FONT}`;
  ctx.textAlign = 'center';
  const letters = 'WORDFALLCHAIN';
  for (let i = 0; i < letters.length; i++) {
    const yy = ((now * 12 + i * 97) % 780) - 30;
    ctx.fillText(letters[i], 30 + (i % 2) * 1220, yy);
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,24,0.85)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORDFALL', 24, 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText(`SCORE  ${state.score}`, 700, 33);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`BEST ${state.best ?? '—'}`, 800, 34);
  ctx.fillText(`LEVEL ${state.level}`, 910, 34);
  ctx.fillText(`WORDS ${state.words}`, 1020, 34);
  ctx.fillStyle = state.combo > 1 ? PALETTE.cyan : PALETTE.muted;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(state.combo > 1 ? `COMBO ×${comboMult(state.combo).toFixed(2).replace(/0$/, '')}` : 'COMBO ×1', 1180, 33);
}

function drawBoard(ctx, state, world, now) {
  const bx = BOARD.x;
  const bw = BOARD.cols * (BOARD.tile + BOARD.gap) - BOARD.gap;
  // Board well.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  rr(ctx, bx - 12, BOARD.top - 12, bw + 24, BOARD.bottom - BOARD.top + 24, 16);
  ctx.fill();
  // Column guides.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= BOARD.cols; c++) {
    const x = bx + c * (BOARD.tile + BOARD.gap) - (c === BOARD.cols ? BOARD.gap : 0);
    ctx.beginPath();
    ctx.moveTo(x, BOARD.top);
    ctx.lineTo(x, BOARD.bottom);
    ctx.stroke();
  }
  // Danger line.
  const danger = state.tiles.some((t) => t.landed && world.landedCount(t.col) >= BOARD.dangerAt);
  const dy = world.dangerY;
  ctx.save();
  ctx.strokeStyle = danger && Math.floor(now * 3) % 2 === 0 ? PALETTE.danger : 'rgba(255,92,92,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(bx - 8, dy);
  ctx.lineTo(bx + bw + 8, dy);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,92,92,0.8)';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('DANGER LINE', bx - 8, dy - 6);
  // Hint glow.
  const hintIds = state.hintTiles && state.time < state.hintTiles.until
    ? new Set(state.hintTiles.ids) : null;
  // Tiles.
  const sorted = [...state.tiles].sort((a, b) => (a.pop ? 1 : 0) - (b.pop ? 1 : 0));
  for (const t of sorted) {
    drawTile(ctx, t, now, world);
    if (hintIds && hintIds.has(t.id)) {
      const pulse = 0.6 + 0.4 * Math.sin(now * 6);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 4;
      ctx.strokeStyle = PALETTE.gold;
      rr(ctx, world.colX(t.col) - 4, t.y - 4, BOARD.tile + 8, BOARD.tile + 8, 12);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Message flash (timed on game time, not wall time).
  if (state.message && state.time < state.message.until && state.message.text) {
    const m = state.message;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(m.text).width;
    const mx = bx + bw / 2 - tw / 2 - 18;
    const my = 300;
    ctx.fillStyle = 'rgba(10,6,24,0.85)';
    rr(ctx, mx, my, tw + 36, 46, 12);
    ctx.fill();
    ctx.fillStyle = m.kind === 'good' ? PALETTE.green : m.kind === 'bad' ? PALETTE.red : PALETTE.cyan;
    ctx.textBaseline = 'middle';
    ctx.fillText(m.text, bx + bw / 2, my + 24);
  }
}

function drawLeftPanel(ctx, state, world) {
  panel(ctx, 16, 80, 268, 300);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('NEXT WORD MUST START WITH', 36, 106);
  ctx.fillStyle = state.chain ? PALETTE.gold : PALETTE.green;
  ctx.font = `800 92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.chain || 'ANY', 150, 180);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(state.chain ? 'the chain letter' : 'first word — any letter', 150, 238);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 16px ${FONT}`;
  const target = state.targetWord || '';
  ctx.fillText(target ? `Target word: ${target.length} letters` : 'Target word: —', 36, 268);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(target ? `${target.length} letters drip in from the rain` : '', 36, 292);
  ctx.fillText(`Hints left: ${state.hintsLeft}  (H)`, 36, 318);
  ctx.fillText(`Rain speed: level ${state.level}`, 36, 344);

  panel(ctx, 16, 396, 268, 216);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('HOW TO PLAY', 36, 420);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 15px ${FONT}`;
  const lines = [
    'Click or type letters to',
    'spell a word in the tray.',
    '',
    'Every word must start',
    'with the last letter of',
    'the word before it.',
    '',
    'Longer words and rare',
    'letters score more.',
    'Don’t let the pile cross',
    'the danger line!',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 36, 446 + i * 15));
}

function drawRightPanel(ctx, state) {
  panel(ctx, 996, 80, 268, 532);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORDS FOUND', 1016, 106);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 20px ${FONT_MONO}`;
  if (!state.found.length) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('No words yet —', 1016, 140);
    ctx.fillText('spell your first!', 1016, 162);
  } else {
    state.found.slice(0, 9).forEach((w, i) => {
      ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
      ctx.fillText(w, 1016, 140 + i * 26);
    });
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('CONTROLS', 1016, 420);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 15px ${FONT}`;
  const controls = [
    'Type / click — pick letters',
    'Enter — submit the word',
    'Backspace — undo a letter',
    'H — hint (3 per game)',
    'P — pause · M — sound',
  ];
  controls.forEach((l, i) => ctx.fillText(l, 1016, 446 + i * 22));
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('Best score saves in', 1016, 580);
  ctx.fillText('this browser.', 1016, 598);
}

function drawTray(ctx, state) {
  const word = state.selection.map((id) => {
    const t = state.tiles.find((x) => x.id === id);
    return t ? t.letter : '';
  }).join('');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,6,24,0.85)';
  rr(ctx, 300, 632, 680, 72, 14);
  ctx.fill();
  ctx.strokeStyle = word ? PALETTE.cyan : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  rr(ctx, 300, 632, 680, 72, 14);
  ctx.stroke();
  ctx.fillStyle = word ? PALETTE.text : PALETTE.muted;
  ctx.font = word ? `800 40px ${FONT_MONO}` : `600 26px ${FONT}`;
  ctx.fillText(word || '— type or click letters to spell a word —', 640, 668);
  if (word) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('Enter to submit', 968, 668);
  }
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(10,6,24,0.72)';
  ctx.fillRect(0, 64, W, H - 64);
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('WORDFALL', cx, 170);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText('Chain the letters. Catch the rain.', cx, 222);
  // How-to-play card.
  panel(ctx, cx - 360, 258, 720, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText('HOW TO PLAY', cx - 330, 288);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 19px ${FONT}`;
  const lines = [
    'Letters rain down the board. Click or type them to spell a word',
    'in the tray, then press Enter to play it.',
    '',
    'THE TWIST — the chain: every word must start with the last',
    'letter of the word before it. CAT → TIGER → RAIN → NEST …',
    '',
    'Longer words and rare letters (J, Q, X, Z) score more, and',
    'words in a row build a combo multiplier. The game ends when',
    'the pile crosses the red danger line.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, cx - 330, 322 + i * 26));
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('Enter — play · H — hint · P — pause · M — sound', cx, 592);
  ctx.fillStyle = state.best ? PALETTE.gold : PALETTE.muted;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(state.best ? `Best score: ${state.best}` : 'No best score yet — be the first!', cx, 626);
  const blink = Math.floor(now * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('PRESS ENTER TO PLAY', cx, 676);
  }
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,24,0.78)';
  ctx.fillRect(0, 64, W, H - 64);
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.red;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('GAME OVER', cx, 210);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('The letter pile crossed the danger line.', cx, 258);
  panel(ctx, cx - 260, 300, 520, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`SCORE  ${state.finalScore}`, cx, 350);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(`Words spelled: ${state.finalWords}   ·   Level reached: ${state.level}`, cx, 396);
  if (state.newBest) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('★ NEW BEST SCORE! ★', cx, 436);
  } else {
    ctx.fillText(`Best score: ${state.best ?? '—'}`, cx, 436);
  }
  const blink = Math.floor(performance.now() / 600) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', cx, 580);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,6,24,0.7)';
  ctx.fillRect(0, 64, W, H - 64);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 48px ${FONT}`;
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Press P to resume', W / 2, H / 2 + 40);
}

export function render(ctx, state, world, now) {
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake * 4 : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  drawBackground(ctx, now);
  drawTopBar(ctx, state);
  if (state.screen === 'title') {
    drawBoard(ctx, state, world, now);
    drawLeftPanel(ctx, state, world);
    drawRightPanel(ctx, state);
    drawTray(ctx, state);
    drawTitle(ctx, state, now);
  } else if (state.screen === 'over') {
    drawBoard(ctx, state, world, now);
    drawLeftPanel(ctx, state, world);
    drawRightPanel(ctx, state);
    drawTray(ctx, state);
    drawOver(ctx, state);
  } else {
    drawBoard(ctx, state, world, now);
    drawLeftPanel(ctx, state, world);
    drawRightPanel(ctx, state);
    drawTray(ctx, state);
    if (state.screen === 'paused') drawPaused(ctx);
  }
  // Particles (score floats and tile bursts) on top.
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    if (p.text) {
      ctx.fillStyle = p.color;
      ctx.font = `800 ${p.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }
  ctx.restore();
}
