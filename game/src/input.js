// Keyboard (two players, one keyboard) and pointer input. Held keys give a
// movement direction; one-shot presses (attacks, jump, dash, confirm, pause)
// are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

export const ACT_JAB = 1;
export const ACT_HEAVY = 2;
export const ACT_SWEEP = 4;
export const ACT_UPPER = 8;
export const ACT_SPECIAL = 16;
export const ACT_JUMP = 32;
export const ACT_DASH = 64;
export const ACTION_CONFIRM = 128;
export const ACTION_PAUSE = 256;
export const ACTION_MUTE = 512;

// P1: A/D move, W jump, S block, F jab, G heavy, H sweep, T upper, J special, K dash.
const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_ACT = new Map([
  ['KeyF', ACT_JAB],
  ['KeyG', ACT_HEAVY],
  ['KeyH', ACT_SWEEP],
  ['KeyT', ACT_UPPER],
  ['KeyJ', ACT_SPECIAL],
  ['KeyK', ACT_DASH],
]);

// P2: arrows move/jump/block; numpad attacks; comma/period/slash/semicolon/M
// as the no-numpad alternates, Right Shift as the alternate dash.
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_ACT = new Map([
  ['Numpad1', ACT_JAB],
  ['Numpad2', ACT_HEAVY],
  ['Numpad3', ACT_SWEEP],
  ['Numpad5', ACT_UPPER],
  ['Numpad0', ACT_SPECIAL],
  ['NumpadEnter', ACT_DASH],
  ['Comma', ACT_JAB],
  ['Period', ACT_HEAVY],
  ['Slash', ACT_SWEEP],
  ['Semicolon', ACT_UPPER],
  ['KeyM', ACT_SPECIAL],
  ['ShiftRight', ACT_DASH],
]);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyU']);

export function createInput(target) {
  const held = {
    p1Left: false, p1Right: false, p1Jump: false, p1Block: false,
    p2Left: false, p2Right: false, p2Jump: false, p2Block: false,
  };
  let p1Actions = 0;
  let p2Actions = 0;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (P1_LEFT.has(event.code)) held.p1Left = true;
    else if (P1_RIGHT.has(event.code)) held.p1Right = true;
    else if (P1_JUMP.has(event.code)) { held.p1Jump = true; if (!event.repeat) p1Actions |= ACT_JUMP; }
    else if (P1_BLOCK.has(event.code)) held.p1Block = true;
    else if (P1_ACT.has(event.code)) { if (!event.repeat) p1Actions |= P1_ACT.get(event.code); }
    else if (P2_LEFT.has(event.code)) held.p2Left = true;
    else if (P2_RIGHT.has(event.code)) held.p2Right = true;
    else if (P2_JUMP.has(event.code)) { held.p2Jump = true; if (!event.repeat) p2Actions |= ACT_JUMP; }
    else if (P2_BLOCK.has(event.code)) held.p2Block = true;
    else if (P2_ACT.has(event.code)) { if (!event.repeat) p2Actions |= P2_ACT.get(event.code); }
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (P1_LEFT.has(event.code)) held.p1Left = false;
    else if (P1_RIGHT.has(event.code)) held.p1Right = false;
    else if (P1_JUMP.has(event.code)) held.p1Jump = false;
    else if (P1_BLOCK.has(event.code)) held.p1Block = false;
    else if (P2_LEFT.has(event.code)) held.p2Left = false;
    else if (P2_RIGHT.has(event.code)) held.p2Right = false;
    else if (P2_JUMP.has(event.code)) held.p2Jump = false;
    else if (P2_BLOCK.has(event.code)) held.p2Block = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of all.
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) held[key] = false;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both, for each player. */
    direction(player) {
      if (player === 0) return (held.p1Right ? 1 : 0) - (held.p1Left ? 1 : 0);
      return (held.p2Right ? 1 : 0) - (held.p2Left ? 1 : 0);
    },
    jumpHeld(player) {
      return player === 0 ? held.p1Jump : held.p2Jump;
    },
    blockHeld(player) {
      return player === 0 ? held.p1Block : held.p2Block;
    },
    /** The one-shot presses since the last call, as ACT_* flags, per player. */
    takePlayerActions(player) {
      if (player === 0) {
        const taken = p1Actions;
        p1Actions = 0;
        return taken;
      }
      const taken = p2Actions;
      p2Actions = 0;
      return taken;
    },
    /** Global one-shot presses (confirm / pause / mute) since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
