// shots.js — deterministic staged scenes for the 4 screenshots. Each
// shot is a real game state reached by playing the real rules with a
// fixed seed and an autopilot that spells real words, so the pictures
// are true renders of the game, not mock-ups.
//   ?shot=play   Mid-game: 3 words found, combo running, tray mid-word
//   ?shot=start  Title card with the how-to-play panel
//   ?shot=end    Game-over card with score and words
//   ?shot=combo  High combo after 6 words, big score
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';

function stepFor(world, seconds, autoEvery) {
  const steps = Math.round(seconds / STEP);
  let events = [];
  let sinceAuto = 0;
  for (let i = 0; i < steps; i++) {
    events = world.step(STEP);
    if (events.includes(EVENT_OVER)) break;
    sinceAuto += STEP;
    if (autoEvery && sinceAuto >= autoEvery) {
      sinceAuto = 0;
      world.autoPlay();
      if (world.state.screen === 'over') break;
    }
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * `world` is the object createWorld returns; its state is mutated in place.
 */
export function stageShot(name, world) {
  const { state } = world;
  if (name === 'start') {
    world.reset();
    state.best = 1240;
    return { screen: 'title' };
  }
  world.begin();
  if (name === 'play') {
    // Play ~24 seconds with the autopilot: a few words found, combo
    // running, letters raining, and a word half-spelled in the tray.
    stepFor(world, 24, 1.2);
    // Leave a partial word in the tray for the picture.
    world.autoPlay();
    const letters = state.tiles.filter((t) => !t.pop);
    if (letters.length > 2) {
      const t = letters[Math.floor(letters.length / 2)];
      world.selectTile(t);
    }
    return { screen: state.screen };
  }
  if (name === 'combo') {
    // Play until 6 words are accepted: combo x2.25, level 2, big score.
    let guard = 0;
    while (state.words < 6 && guard < 24000) {
      world.step(STEP);
      if (world.state.screen === 'over') break;
      if (guard % 72 === 0) world.autoPlay();
      guard++;
    }
    return { screen: state.screen };
  }
  if (name === 'end') {
    // Play until a few real words are on the card, then fill the board
    // and let one more tile land above the danger line.
    let guard = 0;
    while (state.words < 3 && guard < 24000) {
      world.step(STEP);
      if (guard % 72 === 0) world.autoPlay();
      guard++;
    }
    world.debugFill(6);
    guard = 0;
    while (state.screen !== 'over' && guard < 6000) {
      world.step(STEP);
      guard++;
    }
    return { screen: state.screen };
  }
  world.reset();
  return { screen: 'title' };
}
