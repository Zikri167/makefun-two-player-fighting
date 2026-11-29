// The autopilot: drives a fighter for CPU mode and for staging screenshots.
// It walks toward the foe, attacks inside reach, blocks sometimes, jumps
// sometimes, and fires its special the moment the meter is full. A `skill`
// number 0..1 tunes how sharp it is; a passive pilot (skill 0) never attacks.

import { ACT_DASH, ACT_HEAVY, ACT_JAB, ACT_JUMP, ACT_SPECIAL, ACT_SWEEP, ACT_UPPER } from './input.js';
import { SPECIAL_COST } from './config.js';
import { canAct, moveTable } from './fighters.js';

export function createPilot(random, skill) {
  let nextThink = 0;
  let blockUntil = 0;
  let jumpCooldown = 0;
  let specialCooldown = 0;

  /**
   * Decide this step's input for `me` against `foe`, at world time `now`.
   * Returns a fresh input object each call.
   */
  function decide(me, foe, now) {
    const input = { direction: 0, actions: 0, blockHeld: false, jumpHeld: false };
    if (skill <= 0) return input; // Fully passive: stands still, never acts.
    if (!canAct(me) && me.state !== 'jump') return input;

    const gap = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const reach = moveTable(me).heavy.reach + 10;
    const jabReach = moveTable(me).jab.reach;

    // Blocking: hold block briefly when the foe is mid-attack and close.
    if (now < blockUntil) {
      input.blockHeld = true;
      return input;
    }
    if (foe.state === 'attack' && gap < 150 && random() < 0.35 * skill) {
      blockUntil = now + 0.25 + random() * 0.3;
      input.blockHeld = true;
      return input;
    }

    // Special the moment the meter is full and the foe is not point-blank.
    // One bolt at a time: a short cooldown after firing, so the meter is
    // spent on one good shot instead of two panicked ones.
    if (me.meter >= SPECIAL_COST && gap > 120 && now >= specialCooldown && random() < 0.8) {
      specialCooldown = now + 2.5;
      input.actions |= ACT_SPECIAL;
      return input;
    }

    // Jump in sometimes when far away, or to dodge a sweep.
    if (jumpCooldown <= now && gap > 320 && random() < 0.02 * skill) {
      input.actions |= ACT_JUMP;
      jumpCooldown = now + 2;
      return input;
    }

    if (gap > reach) {
      input.direction = toward;
      // Dash to close a big gap.
      if (gap > 420 && random() < 0.03 * skill) input.actions |= ACT_DASH;
      return input;
    }

    // In range: pick a move. Heavy when the foe just whiffed or is blocking
    // low, sweep to beat a block, upper when the foe is airborne.
    if (now >= nextThink) {
      nextThink = now + 0.25 + random() * 0.35;
      const roll = random();
      if (foe.y > 30 && roll < 0.7) input.actions |= ACT_UPPER;
      else if (foe.state === 'block' && roll < 0.55) input.actions |= ACT_SWEEP;
      else if (roll < 0.45) input.actions |= ACT_JAB;
      else if (roll < 0.7) input.actions |= ACT_HEAVY;
      else if (roll < 0.85) input.actions |= ACT_SWEEP;
      else input.actions |= ACT_JAB;
    }
    // Drift toward the foe between attacks so the range stays honest.
    if (gap > jabReach) input.direction = toward;
    return input;
  }

  return { decide };
}

/** A blank input: no direction, no actions, no block. */
export function blankInput() {
  return { direction: 0, actions: 0, blockHeld: false, jumpHeld: false };
}
