// Drawing only: the match state and the current screen in, pixels out. The
// 1280x720 field is scaled to fit the window and centred. Everything is
// vector canvas drawing — no images, no network. The two fighters read as
// different silhouettes at a glance: BRAZ short and wide with a curved blade,
// MIRA tall and slim with a long spear.

import { FIELD, FONT, MAX_HP, MAX_METER, PALETTE } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_TOP = 18;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Arena y for a fighter's feet: ground line minus height above ground. */
  function feetY(fighter) {
    return FIELD.groundY - fighter.y;
  }

  function drawStage(state) {
    // Sunset sky.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun and haze.
    context.fillStyle = 'rgba(255, 190, 110, 0.9)';
    context.beginPath();
    context.arc(640, 470, 54, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 190, 110, 0.25)';
    context.beginPath();
    context.arc(640, 470, 90, 0, Math.PI * 2);
    context.fill();
    // Far city silhouettes.
    context.fillStyle = PALETTE.cityFar;
    const far = [0, 90, 170, 260, 360, 470, 590, 720, 830, 950, 1060, 1160];
    for (let i = 0; i < far.length; i += 1) {
      const w = 70 + (i % 3) * 22;
      const h = 90 + ((i * 37) % 120);
      context.fillRect(far[i], FIELD.groundY - h, w, h);
    }
    context.fillStyle = PALETTE.cityNear;
    const near = [40, 200, 380, 560, 780, 980, 1140];
    for (let i = 0; i < near.length; i += 1) {
      const w = 90 + (i % 2) * 30;
      const h = 46 + ((i * 53) % 70);
      context.fillRect(near[i], FIELD.groundY - h, w, h);
      context.fillRect(near[i] + w / 2 - 4, FIELD.groundY - h - 26, 8, 26);
    }
    // Tower roof: stone slabs with a warm edge.
    context.fillStyle = PALETTE.roof;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.roofEdge;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.strokeStyle = PALETTE.roofLine;
    context.lineWidth = 2;
    for (let x = 60; x < FIELD.width; x += 120) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 10);
      context.lineTo(x - 18, FIELD.height);
      context.stroke();
    }
    // Paper lanterns hanging at the roof's edge.
    for (const lx of [90, 1190]) {
      context.strokeStyle = '#1c1220';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, FIELD.groundY - 64);
      context.lineTo(lx, FIELD.groundY - 34);
      context.stroke();
      context.fillStyle = PALETTE.lantern;
      context.beginPath();
      context.ellipse(lx, FIELD.groundY - 16, 15, 19, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 220, 140, 0.85)';
      context.beginPath();
      context.ellipse(lx, FIELD.groundY - 16, 8, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** One fighter, drawn from their state: pose, weapon, block guard, KO fall. */
  function drawFighter(fighter) {
    const def = fighter.def;
    const fy = feetY(fighter);
    const dir = fighter.facing;
    const h = def.height;
    const w = def.width;

    // Hit and block sparks are drawn unrotated, even when the fighter is
    // down — a sweep's spark must still read on the frame it lands.
    if (fighter.spark) drawSpark(fighter.spark.x, fy - h * 0.62, fighter.spark.big);
    if (fighter.blockSpark) drawBlockSpark(fighter.blockSpark.x, fy - h * 0.55);
    const bob = fighter.state === 'idle' ? Math.sin(fighter.animTime * 3) * 2 : 0;
    const lean = fighter.state === 'hit' ? -0.22 * dir : fighter.state === 'walk' ? 0.06 * dir : 0;
    const down = fighter.state === 'down' || fighter.state === 'lose';
    const win = fighter.state === 'win';

    context.save();
    context.translate(fighter.x, fy);
    context.rotate(lean);
    if (down) {
      // Lying flat on the roof, weapon dropped beside them.
      context.fillStyle = def.dark;
      context.fillRect(-w * 0.75, -16, w * 1.5, 26);
      context.fillStyle = def.body;
      context.beginPath();
      context.arc(-w * 0.85, -8, 15, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = def.skin;
      context.beginPath();
      context.arc(-w * 0.85 - 12, -10, 11, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }

    // Shadow.
    context.fillStyle = 'rgba(0, 0, 0, 0.3)';
    context.beginPath();
    context.ellipse(0, 2, w * 0.62, 7, 0, 0, Math.PI * 2);
    context.fill();

    const top = -h + bob;
    // Legs: apart when walking, together when idle, tucked when jumping.
    context.fillStyle = def.dark;
    const legSwing = fighter.state === 'walk' ? Math.sin(fighter.animTime * 10) * 10 : 0;
    context.fillRect(-14 + legSwing, -52, 12, 52);
    context.fillRect(2 - legSwing, -52, 12, 52);
    if (fighter.y > 2) {
      context.fillRect(-16, -46, 12, 34);
      context.fillRect(4, -46, 12, 34);
    }
    // Torso: BRAZ wide, MIRA slim — the silhouettes must differ at a glance.
    context.fillStyle = def.body;
    context.beginPath();
    context.moveTo(-w / 2, -8);
    context.lineTo(-w / 2 + 6, top + 34);
    context.lineTo(w / 2 - 6, top + 34);
    context.lineTo(w / 2, -8);
    context.closePath();
    context.fill();
    // Belt / sash and trim.
    context.fillStyle = def.trim;
    context.fillRect(-w / 2 + 2, -34, w - 4, 7);
    // Head with a band and a topknot (BRAZ) or a long braid (MIRA).
    context.fillStyle = def.skin;
    context.beginPath();
    context.arc(0, top + 16, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = def.trim;
    context.fillRect(-15, top + 6, 30, 6);
    if (fighter.kind === 'braz') {
      context.fillStyle = '#2b1a12';
      context.beginPath();
      context.arc(0, top + 2, 6, 0, Math.PI * 2);
      context.fill();
    } else {
      context.strokeStyle = '#2b1a12';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-6, top + 24);
      context.quadraticCurveTo(-26, top + 52, -14, top + 78);
      context.stroke();
    }
    // Eyes face the foe.
    context.fillStyle = '#1c1220';
    context.fillRect(dir * 5 - 2, top + 13, 4, 4);

    drawWeapon(fighter, top);
    // Guard arm when blocking: a glowing ward in front.
    if (fighter.state === 'block') {
      context.strokeStyle = PALETTE.blockSpark;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(dir * (w / 2 + 12), -h * 0.55, 26, -1.2, 1.2);
      context.stroke();
      context.fillStyle = 'rgba(127, 227, 255, 0.25)';
      context.beginPath();
      context.arc(dir * (w / 2 + 12), -h * 0.55, 24, -1.2, 1.2);
      context.fill();
    }
    // Victory pose: weapon raised high.
    if (win) {
      context.strokeStyle = def.weapon;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(dir * 10, top + 40);
      context.lineTo(dir * 26, top - 34);
      context.stroke();
    }
    context.restore();
  }

  /** Weapon by fighter and move: extended on attack, held at rest otherwise. */
  function drawWeapon(fighter, top) {
    const def = fighter.def;
    const dir = fighter.facing;
    const attacking = fighter.state === 'attack' && fighter.move;
    const handX = dir * (def.width / 2 - 4);
    const handY = top + 52;
    context.strokeStyle = def.weapon;
    context.lineCap = 'round';
    if (fighter.kind === 'braz') {
      // Short curved ember blade.
      const reach = attacking ? 58 : 34;
      const lift = fighter.move === 'upper' ? -46 : fighter.move === 'sweep' ? 26 : 0;
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(handX, handY);
      context.quadraticCurveTo(handX + dir * reach * 0.6, handY - 18 + lift, handX + dir * reach, handY - 34 + lift);
      context.stroke();
      context.fillStyle = def.trim;
      context.beginPath();
      context.arc(handX + dir * reach, handY - 34 + lift, 4, 0, Math.PI * 2);
      context.fill();
    } else {
      // Long frost spear, held two-handed.
      const reach = attacking ? 108 : 74;
      const lift = fighter.move === 'upper' ? -52 : fighter.move === 'sweep' ? 30 : -8;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(handX - dir * 26, handY + 30);
      context.lineTo(handX + dir * reach, handY - 22 + lift);
      context.stroke();
      context.fillStyle = def.trim;
      context.beginPath();
      context.moveTo(handX + dir * reach, handY - 22 + lift);
      context.lineTo(handX + dir * (reach + 16), handY - 30 + lift);
      context.lineTo(handX + dir * (reach + 4), handY - 12 + lift);
      context.closePath();
      context.fill();
    }
  }

  function drawSpark(x, y, big) {
    const r = big ? 30 : 18;
    context.save();
    context.translate(x, y);
    context.fillStyle = PALETTE.spark;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      context.lineTo(Math.cos(a + 0.35) * r * 0.35, Math.sin(a + 0.35) * r * 0.35);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBlockSpark(x, y) {
    context.save();
    context.translate(x, y);
    context.strokeStyle = PALETTE.blockSpark;
    context.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      const a = -0.9 + i * 0.45;
      context.beginPath();
      context.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      context.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
      context.stroke();
    }
    context.restore();
  }

  function drawBar(x, y, width, height, frac, color, flip) {
    context.fillStyle = PALETTE.hpBack;
    context.fillRect(x, y, width, height);
    const filled = Math.max(0, Math.min(1, frac)) * width;
    context.fillStyle = color;
    if (flip) context.fillRect(x + width - filled, y, filled, height);
    else context.fillRect(x, y, filled, height);
    context.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    // Gloss line so the bar reads at a glance.
    context.fillStyle = 'rgba(255, 255, 255, 0.28)';
    context.fillRect(x + 2, y + 2, width - 4, 4);
  }

  function drawHud(state) {
    const [a, b] = state.fighters;
    const barW = 470;
    const barH = 26;
    const y = HUD_TOP + 8;
    // P1 (BRAZ) on the left, draining right-to-left; P2 (MIRA) mirrored.
    text(a.name, 24, y + 24, 26, a.def.accent, 'left', true);
    drawBar(24, y + 32, barW, barH, a.hp / MAX_HP, PALETTE.hpBraz, false);
    text(b.name, FIELD.width - 24, y + 24, 26, b.def.accent, 'right', true);
    drawBar(FIELD.width - 24 - barW, y + 32, barW, barH, b.hp / MAX_HP, PALETTE.hpMira, true);
    // Round pips beside each name.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.wins ? a.def.accent : 'rgba(255,255,255,0.22)';
      context.beginPath();
      context.arc(24 + i * 22, y + 78, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < b.wins ? b.def.accent : 'rgba(255,255,255,0.22)';
      context.beginPath();
      context.arc(FIELD.width - 24 - i * 22, y + 78, 8, 0, Math.PI * 2);
      context.fill();
    }
    // Timer in the middle, big.
    const seconds = Math.max(0, Math.ceil(state.timer));
    text(String(seconds), FIELD.width / 2, y + 52, 52, PALETTE.timer, 'center', true);
    text(`ROUND ${state.round}`, FIELD.width / 2, y + 78, 18, PALETTE.muted, 'center', true);
    // Special meters under each health bar.
    text('SPECIAL', 24, y + 100, 15, PALETTE.meter, 'left', true);
    drawBar(24, y + 106, barW, 10, a.meter / MAX_METER, PALETTE.meter, false);
    text('SPECIAL', FIELD.width - 24, y + 100, 15, PALETTE.meter, 'right', true);
    drawBar(FIELD.width - 24 - barW, y + 106, barW, 10, b.meter / MAX_METER, PALETTE.meter, true);
    if (a.meter >= 50) text('READY — J', 24 + barW + 10, y + 116, 15, PALETTE.meter, 'left', true);
    if (b.meter >= 50) text('READY — NUM 0', FIELD.width - 24 - barW - 10, y + 116, 15, PALETTE.meter, 'right', true);
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      const y = FIELD.groundY - p.y;
      const color = p.kind === 'braz' ? '#ff8a3d' : '#54d8ff';
      context.save();
      context.translate(p.x, y);
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(Math.sign(p.vx) * 8, 0, 10, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 255, 255, 0.35)';
      context.beginPath();
      context.ellipse(-Math.sign(p.vx) * 22, 0, 12, 6, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawEffects(state) {
    for (const e of state.effects) {
      if (e.kind === 'number') {
        const alpha = Math.max(0, Math.min(1, e.t / 0.7));
        context.save();
        context.globalAlpha = alpha;
        text(e.text, e.x, FIELD.groundY - e.y - (0.7 - e.t) * 60, 30, PALETTE.damageText, 'center', true);
        context.restore();
      }
    }
  }

  function drawBanner(lines, prompt, accent) {
    context.fillStyle = 'rgba(10, 6, 16, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const y0 = FIELD.height / 2 - 90;
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y0 + i * 74, i === 0 ? 64 : 34, i === 0 ? accent : PALETTE.text, 'center', true);
    }
    if (prompt) text(prompt, FIELD.width / 2, y0 + lines.length * 74 + 30, 24, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const width = 760;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 32, 22, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.meter, 'center');
  }

  function drawTitle(state, mode, muted) {
    drawStage(state);
    // Both fighters posed facing each other, idle.
    for (const f of state.fighters) drawFighter(f);
    context.fillStyle = 'rgba(10, 6, 16, 0.45)';
    context.fillRect(0, 0, FIELD.width, 210);
    text('EMBER CLASH', FIELD.width / 2, 96, 84, '#ffb347', 'center', true);
    text('a two-player fighting game on a tower roof at dusk', FIELD.width / 2, 132, 22, PALETTE.muted, 'center');
    // Mode and controls panel.
    const px = 150;
    const py = 250;
    const pw = FIELD.width - 300;
    const ph = 300;
    context.fillStyle = PALETTE.panel;
    context.fillRect(px, py, pw, ph);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(px, py, pw, ph);
    text(mode === 'cpu' ? 'MODE: VS CPU  (1P vs computer)' : 'MODE: 2 PLAYERS  (one keyboard)', FIELD.width / 2, py + 44, 26, PALETTE.text, 'center', true);
    text('P1 — BRAZ (ember blade):  A/D move · W jump · S block', FIELD.width / 2, py + 92, 21, '#ffb347', 'center');
    text('F jab · G heavy · H sweep · T rising cut · J special · K dash', FIELD.width / 2, py + 122, 21, PALETTE.text, 'center');
    text('P2 — MIRA (frost spear):  ←/→ move · ↑ jump · ↓ block', FIELD.width / 2, py + 168, 21, '#54d8ff', 'center');
    text('Numpad 1 jab · 2 heavy · 3 sweep · 5 rising cut · 0 special · Enter dash', FIELD.width / 2, py + 198, 21, PALETTE.text, 'center');
    text('No numpad: , . / ; M special · Right Shift dash', FIELD.width / 2, py + 228, 19, PALETTE.muted, 'center');
    text('Best of 3 rounds · 60 seconds a round · first to 2 rounds wins', FIELD.width / 2, py + 266, 19, PALETTE.muted, 'center');
    text('Press SPACE to start  ·  C toggles CPU mode  ·  U mutes sound', FIELD.width / 2, 640, 24, PALETTE.meter, 'center');
    if (muted) text('SOUND OFF', FIELD.width - 24, 40, 20, PALETTE.muted, 'right', true);
  }

  /** Paint one frame: stage, fighters, HUD, effects, then the screen's panel. */
  function draw(state, screen, mode, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0) {
      shakeX = (Math.random() - 0.5) * 10 * state.shake;
      shakeY = (Math.random() - 0.5) * 8 * state.shake;
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, mode, muted);
      return;
    }
    drawStage(state);
    for (const f of state.fighters) drawFighter(f);
    drawProjectiles(state);
    drawEffects(state);
    drawHud(state);
    if (state.phase === PHASE_INTRO) {
      text(`ROUND ${state.round}`, FIELD.width / 2, 300, 56, PALETTE.text, 'center', true);
      text('FIGHT!', FIELD.width / 2, 372, 44, PALETTE.meter, 'center', true);
    } else if (state.phase === PHASE_ROUND_END && state.roundWinner >= 0) {
      const winner = state.fighters[state.roundWinner];
      drawBanner([`${winner.name} WINS THE ROUND`, `Round ${state.round} — ${winner.wins} : ${state.fighters[1 - state.roundWinner].wins}`], '', winner.def.accent);
    } else if (state.phase === PHASE_MATCH_END && state.matchWinner >= 0) {
      const winner = state.fighters[state.matchWinner];
      const loser = state.fighters[1 - state.matchWinner];
      drawBanner(
        [`${winner.name} WINS THE MATCH`, `${winner.wins} — ${loser.wins}`],
        'Press Space to play again',
        winner.def.accent,
      );
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['P1: A/D move · W jump · S block · F/G/H/T/J/K attacks', 'P2: arrows · Numpad 1/2/3/5/0/Enter (or , . / ; M)'], 'Press P to resume');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
