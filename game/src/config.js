// Ember Clash — every tuning number, colour and name in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const ROUND_TIME = 60;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const ROUNDS_TO_WIN = 2;

export const FIGHTERS = {
  braz: {
    name: 'BRAZ',
    title: 'Ember Blade',
    // Short, wide ember swordsman: slow walk, heavy hits, mid reach.
    walkSpeed: 250,
    jumpSpeed: 780,
    width: 66,
    height: 158,
    body: '#e8532f',
    dark: '#8f2a12',
    trim: '#ffb347',
    skin: '#f2c79b',
    weapon: '#ffd27a',
    accent: '#ff6a3d',
  },
  mira: {
    name: 'MIRA',
    title: 'Frost Spear',
    // Tall, slim frost duelist: quick feet, long spear, light hits.
    walkSpeed: 330,
    jumpSpeed: 820,
    width: 54,
    height: 180,
    body: '#2fa8c9',
    dark: '#0f5b78',
    trim: '#a5ecff',
    skin: '#e8f4f8',
    weapon: '#c8f2ff',
    accent: '#54d8ff',
  },
};

/**
 * Move table, per fighter: startup / active / recovery in frames, reach in px,
 * damage, meter gained on hit, and what the move does. Ranges and recoveries
 * differ on purpose — a whiffed heavy can be punished, a jab cannot.
 */
export const MOVES = {
  braz: {
    jab:   { startup: 4,  active: 3,  recover: 9,  reach: 78,  height: 46, damage: 6,  meter: 9,  kind: 'mid' },
    heavy: { startup: 13, active: 4,  recover: 22, reach: 100, height: 58, damage: 14, meter: 14, kind: 'mid' },
    sweep: { startup: 9,  active: 4,  recover: 19, reach: 92,  height: 30, damage: 8,  meter: 11, kind: 'low' },
    upper: { startup: 7,  active: 5,  recover: 17, reach: 62,  height: 120, damage: 10, meter: 12, kind: 'high' },
    air:   { startup: 3,  active: 6,  recover: 10, reach: 72,  height: 44, damage: 7,  meter: 9,  kind: 'mid' },
    special: { startup: 15, active: 2, recover: 20, reach: 0, height: 0, damage: 12, meter: 0, kind: 'projectile', speed: 540 },
  },
  mira: {
    jab:   { startup: 3,  active: 3,  recover: 7,  reach: 92,  height: 40, damage: 4,  meter: 8,  kind: 'mid' },
    heavy: { startup: 11, active: 4,  recover: 19, reach: 118, height: 52, damage: 10, meter: 12, kind: 'mid' },
    sweep: { startup: 8,  active: 4,  recover: 16, reach: 104, height: 30, damage: 7,  meter: 10, kind: 'low' },
    upper: { startup: 6,  active: 5,  recover: 15, reach: 66,  height: 128, damage: 9,  meter: 11, kind: 'high' },
    air:   { startup: 3,  active: 6,  recover: 9,  reach: 84,  height: 40, damage: 6,  meter: 8,  kind: 'mid' },
    special: { startup: 12, active: 2, recover: 17, reach: 0, height: 0, damage: 10, meter: 0, kind: 'projectile', speed: 620 },
  },
};

export const COMBAT = {
  chipDamage: 1,
  blockMeter: 4,
  hitMeterOnBlock: 5,
  hitstopLight: 3,
  hitstopHeavy: 5,
  hitstopSpecial: 6,
  hitstunLight: 12,
  hitstunHeavy: 20,
  blockstun: 8,
  knockdownTime: 0.9,
  dashSpeed: 780,
  dashTime: 0.16,
  jumpBuffer: 0.12,
  attackBuffer: 0.15,
};

export const PALETTE = {
  backdrop: '#17101f',
  skyTop: '#3d2358',
  skyMid: '#8a3d63',
  skyLow: '#e2703a',
  cityFar: '#4a2b52',
  cityNear: '#33203f',
  roof: '#4b3550',
  roofEdge: '#6b4a68',
  roofLine: '#2c1c30',
  lantern: '#ffb347',
  panel: 'rgba(16, 10, 26, 0.88)',
  panelEdge: '#ffb347',
  text: '#f7ead9',
  muted: '#c9b3a6',
  hpBack: '#2a1620',
  hpBraz: '#ff5a2a',
  hpMira: '#2fc4e8',
  meter: '#ffd23d',
  timer: '#f7ead9',
  spark: '#ffe9a8',
  blockSpark: '#7fe3ff',
  damageText: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Control map, shown on the title and pause screens. P1: A/D move, W jump,
// S block, F jab, G heavy, H sweep, T upper, J special, K dash. P2: arrows
// move/jump/block, Numpad1 jab, Numpad2 heavy, Numpad3 sweep, Numpad5 upper,
// Numpad0 special, NumpadEnter dash; without a numpad: , . / ; M and Shift.
