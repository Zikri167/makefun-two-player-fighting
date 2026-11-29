# Ember Clash — two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Zikri167/makefun-two-player-fighting/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Zikri167/makefun-two-player-fighting/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** is a complete two-player fighting game for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): BRAZ the ember blade vs MIRA the frost spear, best of three rounds on a tower roof at dusk. Two players share one keyboard — or one player fights the computer.

## Play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

- **P1 — BRAZ (ember blade):** A/D move · W jump · S block · F jab · G heavy · H sweep · T rising cut · J special · K dash
- **P2 — MIRA (frost spear):** ←/→ move · ↑ jump · ↓ block · Numpad 1 jab · 2 heavy · 3 sweep · 5 rising cut · 0 special · Enter dash (no numpad: `,` `.` `/` `;` M special · Right Shift dash)
- **Space** starts, **P** pauses, **C** toggles CPU mode on the title screen, **U** mutes.

## Rules

- Best of 3 rounds, 60 seconds a round, first to 2 rounds wins the match.
- HP 100 each; a special meter (0–100) fills as you attack, get hit, or block. At 50+ the special fires a projectile that flies across the arena and can be blocked.
- Five moves per fighter with different reach, startup and recovery: jab, heavy, sweep (beats block, knocks down), rising cut (beats jumps), and the special projectile — plus an air slash and a dash.
- Blocking cuts damage to a chip; a sweep beats a block. Hitstop freezes the action on a landed hit, sparks and damage numbers mark it, heavy hits shake the screen.
- Synthesised WebAudio sound effects, no audio files. All art is drawn in code — no images, no network.

## Layout

- `game/` — the playable game as static files (`index.html` + ES modules under `game/src/`)
- `game/src/config.js` — all tuning numbers, palettes and fighter definitions
- `game/src/fighters.js` — the two fighters and their move tables
- `game/src/combat.js` — hitboxes, blocking, chip damage, meter, hitstop, KO
- `game/src/world.js` — match state: HP, rounds, timer, score, winner
- `game/src/ai.js` — the autopilot (CPU mode and screenshot staging)
- `game/src/render.js` — drawing only: stage, fighters, HUD, sparks, banners
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — the four screenshot scenes, staged from the real rules
- `game/src/main.js` — boot, loop, screens, `?shot=` scenes
- `screenshots/` — four real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`

MIT licensed.
