// The screenshot scenes behind ?shot=start|play|special|end. Each one plays
// the real rules forward from a fresh world, steered by the autopilot, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.

import { FIELD, STEP } from './config.js';
import { createPilot, blankInput } from './ai.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steps of autopilot fight before the play scene looks for a landing hit. */
const PLAY_MIN_SECONDS = 12;
const PLAY_MAX_SECONDS = 16;
/** Steps of autopilot fight before the special scene fires (positions set up first). */
const SPECIAL_MAX_SECONDS = 4;
const END_LIMIT_SECONDS = 900;

/** Give the title fighters a lived-in idle pose instead of time zero. */
function idlePose(world, seconds) {
  for (const f of world.state.fighters) f.animTime = seconds;
}

/**
 * Run the world forward with both pilots until `stop` says the frame is
 * right, or the step budget runs out. Returns the steps actually run.
 */
function simulate(world, pilotA, pilotB, maxSeconds, stop) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let step = 0; step < maxSteps; step += 1) {
    const now = world.state.elapsed;
    // During the round intro the world ignores inputs, so deciding there
    // would only burn the pilots' cooldowns on phantom actions.
    const inputs = world.state.phase === PHASE_INTRO
      ? [blankInput(), blankInput()]
      : [pilotA.decide(world.state.fighters[0], world.state.fighters[1], now),
        pilotB.decide(world.state.fighters[1], world.state.fighters[0], now)];
    world.step(inputs);
    if (stop && stop(world)) return step;
  }
  return maxSteps;
}

/**
 * Set `world` to the named scene (start, play, special or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const random = world.state.random;
  if (name === 'play') {
    const pilotA = createPilot(random, 0.85);
    const pilotB = createPilot(random, 0.85);
    simulate(world, pilotA, pilotB, PLAY_MAX_SECONDS, (w) => {
      // Stop on the first landed hit after 12 seconds: the spark is up,
      // the damage number is floating, the timer reads about 47. Skip a
      // sweep knockdown — a fighter lying flat reads worse than a mid-swing
      // exchange, so wait for a hit that leaves both standing.
      if (w.state.elapsed < PLAY_MIN_SECONDS) return false;
      if (w.state.phase !== PHASE_FIGHT) return false;
      if (!w.state.effects.some((e) => e.kind === 'hit')) return false;
      return w.state.fighters.every((f) => f.state !== 'down');
    });
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    // MIRA far left with a full meter, BRAZ far right holding block. Skip
    // the round intro: during it the world ignores inputs, so a pilot that
    // "fires" there only burns its special cooldown and walks in instead.
    const [braz, mira] = world.state.fighters;
    world.resetMatch();
    world.state.phase = PHASE_FIGHT;
    world.state.phaseTime = 0;
    mira.x = FIELD.width * 0.22;
    braz.x = FIELD.width * 0.78;
    mira.meter = 100;
    braz.meter = 40;
    const pilotMira = createPilot(random, 0.9);
    const blocking = { direction: 0, actions: 0, blockHeld: true, jumpHeld: false };
    simulate(world, { decide: () => blocking }, pilotMira, SPECIAL_MAX_SECONDS, (w) => {
      // Stop while the frost bolt is mid-flight, close to the blocking BRAZ.
      if (w.state.projectiles.length === 0) return false;
      const p = w.state.projectiles[0];
      return Math.abs(p.x - braz.x) < 190;
    });
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // A real 2-1 match: BRAZ takes round 1, MIRA round 2, BRAZ round 3,
    // each round fought by the autopilot against a passive opponent.
    return stageEndMatch(world, random);
  }
  // Start: the title screen over two fighters idling on the roof, posed at
  // the sides so the control panel between them never covers them.
  world.state.fighters[0].x = 170;
  world.state.fighters[1].x = FIELD.width - 170;
  idlePose(world, 1.6);
  return { screen: SCREEN_TITLE };
}

/**
 * Play a full 2-1 match round by round, swapping which pilot is passive so
 * BRAZ wins rounds 1 and 3 and MIRA wins round 2. Returns the over screen.
 */
function stageEndMatch(world, random) {
  world.resetMatch();
  const strong = createPilot(random, 0.95);
  const passive = createPilot(random, 0);
  const strongMira = createPilot(random, 0.95);
  const maxSteps = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let step = 0; step < maxSteps; step += 1) {
    const now = world.state.elapsed;
    const round = world.state.round;
    let inputs;
    if (world.state.phase === PHASE_MATCH_END) break;
    if (round === 2) {
      // MIRA aggressive, BRAZ passive.
      inputs = [passive.decide(world.state.fighters[0], world.state.fighters[1], now),
        strongMira.decide(world.state.fighters[1], world.state.fighters[0], now)];
    } else {
      // BRAZ aggressive, MIRA passive.
      inputs = [strong.decide(world.state.fighters[0], world.state.fighters[1], now),
        passive.decide(world.state.fighters[1], world.state.fighters[0], now)];
    }
    world.step(inputs);
  }
  return { screen: SCREEN_OVER };
}
