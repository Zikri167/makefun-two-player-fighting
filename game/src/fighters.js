// The two fighters and their move tables: who they are, how far each move
// reaches, how long it takes, how hard it hits. No drawing and no rules for
// resolving a hit live here — fighters.js only says what a move is.

import { FIGHTERS, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_DOWN = 'down';
export const STATE_WIN = 'win';
export const STATE_LOSE = 'lose';

export const MOVE_JAB = 'jab';
export const MOVE_HEAVY = 'heavy';
export const MOVE_SWEEP = 'sweep';
export const MOVE_UPPER = 'upper';
export const MOVE_AIR = 'air';
export const MOVE_SPECIAL = 'special';

const ACTION_TO_MOVE = new Map([
  [1, MOVE_JAB],
  [2, MOVE_HEAVY],
  [4, MOVE_SWEEP],
  [8, MOVE_UPPER],
  [16, MOVE_SPECIAL],
]);

/** A fighter's live state: position is the feet, x the centre. */
export function createFighter(kind, index, x) {
  const def = FIGHTERS[kind];
  return {
    kind,
    index,
    def,
    name: def.name,
    x,
    y: 0, // height above the ground; 0 = standing on it
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: 100,
    meter: 0,
    wins: 0,
    state: STATE_IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    moveHit: false,
    attackBuffer: null,
    attackBufferTime: 0,
    dashTime: 0,
    dashDir: 0,
    animTime: Math.random() * 2,
    // Render-only flourishes, set by combat: the last hit's spark and numbers.
    spark: null,
    blockSpark: null,
  };
}

/** The move table for this fighter's kind. */
export function moveTable(fighter) {
  return MOVES[fighter.kind];
}

/** Translate a one-shot action flag into a move name, or null. */
export function actionToMove(action) {
  return ACTION_TO_MOVE.get(action) ?? null;
}

/** Can this fighter start a new move right now? */
export function canAct(fighter) {
  return fighter.state === STATE_IDLE || fighter.state === STATE_WALK || fighter.state === STATE_BLOCK;
}

/** Is the fighter standing on the ground? */
export function onGround(fighter) {
  return fighter.y <= 0;
}

/** Is the fighter currently in an attack that can still hit? */
export function attackIsActive(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.move) return false;
  const table = moveTable(fighter)[fighter.move];
  const t = fighter.moveTime;
  return t >= table.startup && t < table.startup + table.active;
}

/** The attack's hitbox in arena coordinates, or null when it cannot hit now. */
export function attackHitbox(fighter) {
  if (!attackIsActive(fighter)) return null;
  const table = moveTable(fighter)[fighter.move];
  const front = fighter.x + fighter.facing * (fighter.def.width / 2);
  const top = fighter.y + fighter.def.height - table.height;
  return {
    x: fighter.facing === 1 ? front : front - table.reach,
    y: top,
    width: table.reach,
    height: table.height,
  };
}

/** The fighter's body box in arena coordinates (y measured from the ground up). */
export function bodyBox(fighter) {
  return {
    x: fighter.x - fighter.def.width / 2,
    y: fighter.y,
    width: fighter.def.width,
    height: fighter.def.height,
  };
}

/** A fighter's facing always points at the opponent. */
export function faceOpponent(fighter, foe) {
  fighter.facing = foe.x >= fighter.x ? 1 : -1;
}

/** Human-readable move names for the HUD's move hints. */
export const MOVE_LABELS = {
  jab: 'Jab',
  heavy: 'Heavy',
  sweep: 'Sweep',
  upper: 'Rising Cut',
  air: 'Air Slash',
  special: 'Ember Bolt',
};
