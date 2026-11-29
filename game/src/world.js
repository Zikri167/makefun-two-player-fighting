// The match around the fight: health, rounds, the timer, the score, the
// winner. No drawing lives here — world.js only says what happened, and the
// renderer paints it.

import {
  COMBAT, FIELD, MAX_HP, MAX_METER, ROUNDS_TO_WIN, ROUND_TIME, STEP,
} from './config.js';
import {
  EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL, hitstopFor, resolveHits,
  stepFighter, stepProjectiles,
} from './combat.js';
import { createFighter, STATE_DOWN, STATE_HIT, STATE_LOSE, STATE_WIN } from './fighters.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const WORLD_EVENT_NONE = 0;
export const WORLD_EVENT_ROUND_WIN = 1;
export const WORLD_EVENT_MATCH_WIN = 2;

const INTRO_TIME = 1.1;
const ROUND_END_TIME = 1.8;
const KO_SLOWMO_TIME = 0.7;

/** A fresh match: both fighters, round 1, full health, timer at 60. */
export function createWorld(random) {
  const fighters = [createFighter('braz', 0, FIELD.width * 0.32), createFighter('mira', 1, FIELD.width * 0.68)];
  const state = {
    fighters,
    projectiles: [],
    effects: [],
    round: 1,
    timer: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseTime: 0,
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    elapsed: 0,
    random,
  };

  function resetRound() {
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      f.x = i === 0 ? FIELD.width * 0.32 : FIELD.width * 0.68;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.hp = MAX_HP;
      f.meter = 0;
      f.state = 'idle';
      f.stateTime = 0;
      f.move = null;
      f.moveHit = false;
      f.attackBuffer = null;
      f.dashTime = 0;
      f.spark = null;
      f.blockSpark = null;
    }
    state.projectiles.length = 0;
    state.effects.length = 0;
    state.timer = ROUND_TIME;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.hitstop = 0;
    state.slowmo = 0;
    state.roundWinner = -1;
  }

  function resetMatch() {
    fighters[0].wins = 0;
    fighters[1].wins = 0;
    state.round = 1;
    state.matchWinner = -1;
    resetRound();
  }

  function endRound(winner) {
    state.roundWinner = winner;
    fighters[winner].wins += 1;
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    if (fighters[winner].wins >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
      fighters[winner].state = STATE_WIN;
      fighters[1 - winner].state = STATE_LOSE;
      state.phase = PHASE_MATCH_END;
      return WORLD_EVENT_MATCH_WIN;
    }
    return WORLD_EVENT_ROUND_WIN;
  }

  function decideByTimer() {
    const [a, b] = fighters;
    if (a.hp === b.hp) return -1; // A drawn round: replay it, nobody scores.
    return a.hp > b.hp ? 0 : 1;
  }

  /**
   * One fixed step. `inputs` is [{direction, actions, blockHeld, jumpHeld},
   * ...] per fighter. During hitstop and KO slow-motion the fighters freeze
   * but the world clock still ticks. Returns world event flags.
   */
  function step(inputs) {
    let events = WORLD_EVENT_NONE;
    state.elapsed += STEP;
    state.phaseTime += STEP;

    // Decay render-only flourishes.
    for (const f of fighters) {
      if (f.spark) { f.spark.t -= STEP; if (f.spark.t <= 0) f.spark = null; }
      if (f.blockSpark) { f.blockSpark.t -= STEP; if (f.blockSpark.t <= 0) f.blockSpark = null; }
    }
    for (let i = state.effects.length - 1; i >= 0; i -= 1) {
      const e = state.effects[i];
      if (e.t !== undefined) {
        e.t -= STEP;
        if (e.t <= 0) state.effects.splice(i, 1);
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - STEP * 3);

    if (state.phase === PHASE_MATCH_END) return events;
    if (state.phase === PHASE_ROUND_END) {
      if (state.phaseTime >= ROUND_END_TIME) {
        state.round += 1;
        resetRound();
      }
      return events;
    }
    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime >= INTRO_TIME) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
      }
      return events;
    }

    // Fight phase.
    state.timer -= STEP;
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      return events;
    }
    const scale = state.slowmo > 0 ? 0.35 : 1;
    if (state.slowmo > 0) state.slowmo -= STEP;

    const dt = STEP * scale;
    stepFighter(fighters[0], fighters[1], inputs[0], dt);
    stepFighter(fighters[1], fighters[0], inputs[1], dt);
    let combatEvents = resolveHits(fighters[0], fighters[1], state.projectiles, state.effects);
    combatEvents |= stepProjectiles(state.projectiles, fighters, state.effects);
    if (combatEvents & EVENT_HIT) {
      const big = state.effects.some((e) => e.kind === 'hit' && e.big);
      state.hitstop = hitstopFor(combatEvents, big);
      if (big) state.shake = 0.35;
    } else if (combatEvents & EVENT_BLOCK) {
      state.hitstop = hitstopFor(combatEvents, false);
    }
    if (combatEvents & EVENT_SPECIAL) state.shake = Math.max(state.shake, 0.15);

    if (combatEvents & EVENT_KO) {
      const winner = fighters[0].hp <= 0 ? 1 : 0;
      state.slowmo = KO_SLOWMO_TIME;
      // Let the slow-motion play out before the banner: freeze the fighters
      // in their KO pose by ending the round on the next step instead.
      state.phase = PHASE_ROUND_END;
      state.phaseTime = -KO_SLOWMO_TIME;
      const ev = endRound(winner);
      // endRound set the phase again; keep the slow-mo delay in phaseTime.
      state.phaseTime = -KO_SLOWMO_TIME;
      return ev;
    }
    if (state.timer <= 0) {
      state.timer = 0;
      const winner = decideByTimer();
      if (winner === -1) {
        resetRound();
        return events;
      }
      return endRound(winner);
    }
    return events;
  }

  resetMatch();
  return { state, step, resetMatch, resetRound, endRound };
}
