// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens: title, play, paused, match over.
// ?shot=start|play|special|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { createPilot } from './ai.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, '2p', false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = '2p';
  let muted = false;
  let cpuPilot = createPilot(createRandom(seed + 7), 0.8);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.resetMatch();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.round();
    announce('Ember Clash. BRAZ versus MIRA. Best of three rounds.');
  }

  function backToTitle() {
    world.resetMatch();
    screen = SCREEN_TITLE;
    announce('Ember Clash. Press Space or click to start.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  // C toggles between 2-player and CPU mode on the title screen.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyC' && !event.repeat && screen === SCREEN_TITLE) {
      mode = mode === '2p' ? 'cpu' : '2p';
      announce(mode === 'cpu' ? 'Versus CPU mode.' : 'Two player mode.');
    }
  });

  function step() {
    const now = world.state.elapsed;
    const p1 = {
      direction: input.direction(0),
      actions: input.takePlayerActions(0),
      blockHeld: input.blockHeld(0),
      jumpHeld: input.jumpHeld(0),
    };
    let p2;
    if (mode === 'cpu') {
      p2 = cpuPilot.decide(world.state.fighters[1], world.state.fighters[0], now);
    } else {
      p2 = {
        direction: input.direction(1),
        actions: input.takePlayerActions(1),
        blockHeld: input.blockHeld(1),
        jumpHeld: input.jumpHeld(1),
      };
    }
    const events = world.step([p1, p2]);
    // Sound from what changed: a hit (big when the spark is big), a block,
    // a special leaving the hand.
    const hit = world.state.effects.find((e) => e.kind === 'hit');
    const block = world.state.effects.find((e) => e.kind === 'block');
    if (hit) audio.hit(hit.big);
    else if (block) audio.block();
    if (world.state.projectiles.length > 0 && (p1.actions & 16 || p2.actions & 16)) audio.special();
    if (events === 2) {
      audio.ko();
      announce(`${world.state.fighters[world.state.matchWinner].name} wins the match.`);
    } else if (events === 1) {
      audio.round();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // Let the title fighters idle-bob while the world waits.
      for (const f of world.state.fighters) f.animTime += STEP;
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
      if (world.state.phase === PHASE_MATCH_END) screen = SCREEN_OVER;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, mode, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
