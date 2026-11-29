// Resolving a fight: movement, jumps, dashes, attacks, hitboxes, blocking,
// chip damage, meter, hitstop, knockdown and KO. This file owns the rules of
// a single step; world.js owns the match around it (rounds, timer, score).

import { COMBAT, FIELD, MAX_HP, MAX_METER, SPECIAL_COST, STEP } from './config.js';
import {
  STATE_ATTACK, STATE_BLOCK, STATE_DOWN, STATE_HIT, STATE_IDLE, STATE_JUMP,
  STATE_WALK, attackHitbox, bodyBox, canAct, faceOpponent, moveTable,
  onGround,
} from './fighters.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_SPECIAL = 8;

const GRAVITY = 2400;
const FRICTION = 0.86;

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function clampFighter(fighter) {
  const half = fighter.def.width / 2;
  fighter.x = Math.min(FIELD.width - half - 8, Math.max(half + 8, fighter.x));
}

/** Start a move: set state, timers, and spend meter for a special. */
export function startMove(fighter, move) {
  const table = moveTable(fighter)[move];
  if (move === 'special') {
    if (fighter.meter < SPECIAL_COST) return false;
    fighter.meter -= SPECIAL_COST;
  }
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.move = move;
  fighter.moveTime = 0;
  fighter.moveHit = false;
  fighter.vx = 0;
  return true;
}

/**
 * One fighter's step: apply the held direction and the queued actions, advance
 * the current move, gravity and position. `foe` is only used for facing and
 * for keeping the two bodies apart. Returns nothing; events come from
 * resolveHits, called after both fighters have stepped.
 */
export function stepFighter(fighter, foe, input, dt) {
  fighter.animTime += dt;
  fighter.stateTime += dt;
  if (fighter.attackBufferTime > 0) fighter.attackBufferTime -= dt;

  // Hitstop freezes everything except its countdown (handled by world).
  if (fighter.state === STATE_HIT || fighter.state === STATE_DOWN) {
    fighter.stateTime += 0; // state time still advances for hitstun expiry
  }

  if (fighter.state === STATE_DOWN) {
    fighter.vx *= FRICTION;
    fighter.x += fighter.vx * dt;
    clampFighter(fighter);
    if (fighter.stateTime >= COMBAT.knockdownTime && fighter.hp > 0) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
    }
    return;
  }

  if (fighter.state === STATE_HIT) {
    const stun = fighter.hitstun ?? COMBAT.hitstunLight;
    fighter.vx *= FRICTION;
    fighter.x += fighter.vx * dt;
    clampFighter(fighter);
    if (fighter.stateTime >= stun / 60) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.hitstun = 0;
    }
    return;
  }

  // On the ground and not mid-attack, a fighter always faces the foe — so a
  // blocking fighter's ward is on the foe's side, not behind their back.
  if (onGround(fighter) && fighter.state !== STATE_ATTACK) faceOpponent(fighter, foe);

  // Gravity and landing.
  if (!onGround(fighter) || fighter.vy !== 0) {
    fighter.vy -= GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateTime = 0;
      }
    }
  }

  // Buffered attack: a press just before recovery ends still comes out.
  if (fighter.attackBuffer && fighter.attackBufferTime > 0 && canAct(fighter)) {
    const buffered = fighter.attackBuffer;
    fighter.attackBuffer = null;
    fighter.attackBufferTime = 0;
    if (tryAttack(fighter, buffered)) return;
  }

  const dir = input.direction;
  const actions = input.actions;

  if (fighter.state === STATE_ATTACK) {
    fighter.moveTime += 1;
    const table = moveTable(fighter)[fighter.move];
    const total = table.startup + table.active + table.recover;
    // A little forward drift on heavy and sweep, so they close distance.
    if (fighter.move === 'heavy' || fighter.move === 'sweep') {
      fighter.x += fighter.facing * 26 * dt;
    }
    fighter.x += fighter.vx * dt;
    fighter.vx *= FRICTION;
    clampFighter(fighter);
    // Queue an attack pressed during recovery (input buffering).
    const queued = firstAttackAction(actions);
    if (queued && fighter.moveTime >= total - 6) {
      fighter.attackBuffer = queued;
      fighter.attackBufferTime = COMBAT.attackBuffer;
    }
    if (fighter.moveTime >= total) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.move = null;
    }
    return;
  }

  // Dashing.
  if (fighter.dashTime > 0) {
    fighter.dashTime -= dt;
    fighter.x += fighter.dashDir * COMBAT.dashSpeed * dt;
    clampFighter(fighter);
    if (fighter.dashTime <= 0) fighter.vx = 0;
    return;
  }

  // Blocking: hold back-away... here block is its own key; standing block only.
  const blocking = input.blockHeld && onGround(fighter);
  if (blocking) {
    fighter.state = STATE_BLOCK;
    fighter.stateTime = 0;
    fighter.vx = 0;
    return;
  }

  if (actions & 64) {
    // Dash in the held direction, or forward when standing still.
    const d = dir !== 0 ? dir : fighter.facing;
    fighter.dashTime = COMBAT.dashTime;
    fighter.dashDir = d;
    return;
  }

  if (actions & 32) {
    // Jump, or an air attack when already airborne.
    if (onGround(fighter)) {
      fighter.vy = fighter.def.jumpSpeed;
      fighter.y += 1;
      fighter.state = STATE_JUMP;
      fighter.stateTime = 0;
    }
    return;
  }

  const attack = firstAttackAction(actions);
  if (attack) {
    if (onGround(fighter)) {
      if (!tryAttack(fighter, attack)) {
        fighter.attackBuffer = attack;
        fighter.attackBufferTime = COMBAT.attackBuffer;
      }
    } else if (attack === 'jab' || attack === 'heavy') {
      // Air attack: jab or heavy in the air becomes the air slash.
      tryAttack(fighter, 'air');
    }
    return;
  }

  // Walking.
  if (dir !== 0 && onGround(fighter)) {
    fighter.state = STATE_WALK;
    fighter.x += dir * fighter.def.walkSpeed * dt;
    faceOpponent(fighter, foe);
  } else if (onGround(fighter)) {
    fighter.state = STATE_IDLE;
    faceOpponent(fighter, foe);
  }
  clampFighter(fighter);

  // Keep the two bodies from overlapping.
  const gap = (fighter.def.width + foe.def.width) / 2 + 4;
  const overlap = gap - Math.abs(fighter.x - foe.x);
  if (overlap > 0 && onGround(fighter) && onGround(foe) && Math.abs(fighter.y - foe.y) < 60) {
    const push = overlap / 2;
    if (fighter.x < foe.x) fighter.x -= push;
    else fighter.x += push;
    clampFighter(fighter);
  }
}

/** The first attack action in the flags, in priority order. */
export function firstAttackAction(actions) {
  if (actions & 1) return 'jab';
  if (actions & 2) return 'heavy';
  if (actions & 4) return 'sweep';
  if (actions & 8) return 'upper';
  if (actions & 16) return 'special';
  return null;
}

/** Try to start a move; returns false when the fighter cannot act now. */
function tryAttack(fighter, move) {
  if (!canAct(fighter)) return false;
  if (move === 'special' && fighter.meter < SPECIAL_COST) return false;
  startMove(fighter, move);
  return true;
}

/**
 * Resolve attacks after both fighters stepped: each active attack checks its
 * hitbox against the foe's body. Returns event flags (EVENT_HIT / BLOCK / KO
 * / SPECIAL) and fills `effects` with sparks, damage numbers and projectiles
 * the renderer and world need. `projectiles` is the world's live list.
 */
export function resolveHits(a, b, projectiles, effects) {
  let events = EVENT_NONE;
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.state !== STATE_ATTACK || !attacker.move || attacker.moveHit) continue;
    const table = moveTable(attacker)[attacker.move];
    if (attacker.moveTime < table.startup || attacker.moveTime >= table.startup + table.active) continue;
    if (attacker.move === 'special') {
      if (attacker.moveTime === table.startup) {
        projectiles.push({
          owner: attacker.index,
          x: attacker.x + attacker.facing * (attacker.def.width / 2 + 10),
          y: attacker.y + attacker.def.height * 0.62,
          vx: attacker.facing * table.speed,
          damage: table.damage,
          kind: attacker.kind,
          life: 2.2,
        });
        events |= EVENT_SPECIAL;
      }
      continue;
    }
    const box = attackHitbox(attacker);
    if (!box) continue;
    const body = bodyBox(defender);
    // A downed fighter cannot be hit again until they get up.
    if (defender.state === STATE_DOWN) continue;
    // A sweep only hits low: it beats a standing block but whiffs a jumper.
    if (table.kind === 'low' && defender.y > 4) continue;
    // An uppercut only hits high: it beats a jump but whiffs a crouching foe.
    if (table.kind === 'high' && defender.state === STATE_DOWN) continue;
    if (!boxesOverlap(box, body)) continue;
    attacker.moveHit = true;
    const hitX = defender.x - attacker.facing * (defender.def.width / 2);
    const hitY = defender.y + defender.def.height * 0.62;
    const blocked = defender.state === STATE_BLOCK && table.kind !== 'low';
    if (blocked) {
      defender.hp = Math.max(0, defender.hp - COMBAT.chipDamage);
      defender.meter = Math.min(MAX_METER, defender.meter + COMBAT.hitMeterOnBlock);
      defender.stateTime = 0;
      defender.hitstun = COMBAT.blockstun;
      defender.blockSpark = { x: hitX, y: hitY, t: 0.22 };
      effects.push({ kind: 'block', x: hitX, y: hitY, t: 0.3 });
      events |= EVENT_BLOCK;
    } else {
      defender.hp = Math.max(0, defender.hp - table.damage);
      attacker.meter = Math.min(MAX_METER, attacker.meter + table.meter);
      defender.meter = Math.min(MAX_METER, defender.meter + Math.floor(table.meter / 2));
      defender.vx = attacker.facing * (table.damage >= 12 ? 260 : 140);
      defender.hitstun = table.damage >= 12 ? COMBAT.hitstunHeavy : COMBAT.hitstunLight;
      defender.state = table.kind === 'low' ? STATE_DOWN : STATE_HIT;
      defender.stateTime = 0;
      defender.spark = { x: hitX, y: hitY, t: 0.28, big: table.damage >= 12 };
      effects.push({ kind: 'hit', x: hitX, y: hitY, damage: table.damage, big: table.damage >= 12, t: 0.3 });
      effects.push({ kind: 'number', x: hitX, y: hitY - 30, text: String(table.damage), t: 0.7 });
      events |= EVENT_HIT;
    }
    if (defender.hp <= 0) events |= EVENT_KO;
  }
  return events;
}

/** Move projectiles and test them against the non-owner. Returns event flags. */
export function stepProjectiles(projectiles, fighters, effects) {
  let events = EVENT_NONE;
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    p.x += p.vx * STEP;
    p.life -= STEP;
    if (p.life <= 0 || p.x < -40 || p.x > FIELD.width + 40) {
      projectiles.splice(i, 1);
      continue;
    }
    const defender = fighters[1 - p.owner];
    const body = bodyBox(defender);
    const box = { x: p.x - 14, y: p.y - 12, width: 28, height: 24 };
    if (!boxesOverlap(box, body)) continue;
    projectiles.splice(i, 1);
    const blocked = defender.state === STATE_BLOCK;
    if (blocked) {
      defender.hp = Math.max(0, defender.hp - COMBAT.chipDamage);
      defender.blockSpark = { x: p.x, y: p.y, t: 0.22 };
      effects.push({ kind: 'block', x: p.x, y: p.y, t: 0.3 });
      events |= EVENT_BLOCK;
    } else {
      defender.hp = Math.max(0, defender.hp - p.damage);
      defender.vx = Math.sign(p.vx) * 220;
      defender.hitstun = COMBAT.hitstunHeavy;
      defender.state = STATE_HIT;
      defender.stateTime = 0;
      defender.spark = { x: p.x, y: p.y, t: 0.28, big: true };
      effects.push({ kind: 'hit', x: p.x, y: p.y, damage: p.damage, big: true, t: 0.3 });
      effects.push({ kind: 'number', x: p.x, y: p.y - 30, text: String(p.damage), t: 0.7 });
      events |= EVENT_HIT;
    }
    if (defender.hp <= 0) events |= EVENT_KO;
  }
  return events;
}

/** Hitstop in frames for an event: heavy hits freeze longer than jabs. */
export function hitstopFor(events, big) {
  if (events & EVENT_HIT) return big ? COMBAT.hitstopHeavy : COMBAT.hitstopLight;
  if (events & EVENT_BLOCK) return 2;
  return 0;
}
