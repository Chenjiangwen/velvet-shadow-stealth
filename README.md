# Velvet Shadow — a museum heist

A top-down stealth game for the browser. Five museum wings, patrolling
guards with flashlight vision cones, sweeping cameras, crates and
planters for cover, shadow pools, pebbles to throw, relics to steal —
and a green EXIT that only unlocks once your sack is full.

## Play

Open `game/index.html` in a desktop browser, or serve it:

    node serve.ts        # then http://localhost:8080

No build step, no network requests, no assets: every sprite, sound and
level is procedural code under `game/`.

## Controls

- **WASD / arrows** — move
- **Shift** — crouch: slow, silent, harder to spot; hide in planters
  and shadow pools
- **Space** — run: fast, but your footsteps draw guards
- **Click** — throw a pebble; guards investigate the clink
- **R** restart wing · **M** mute · **Esc** menu

## How stealth works

A guard's cone is clipped by walls and crates, so cover cuts a safe
wedge out of the light. Detection fills faster the closer and more
exposed you are, and drains when you break line of sight: a near miss
raises a `?`, a full meter raises `!` and a chase, and losing the
guard sends them searching your last known spot before they return to
patrol. Cameras sweep on a timer and call guards to what they saw.
Stars reward finishing, ghosting (no alarms), and beating par time.

## Layout

- `game/src/levels.js` — the five hand-laid-out wings
- `game/src/guards.js` — patrol / suspicion / chase / search AI
- `game/src/geometry.js` — line-of-sight and cone raycasts
- `game/src/game-state.js` — movement, noise, pebbles, scoring
- `game/src/render.js` — the museum at night, HUD, menus
- `game/src/audio.js` — procedural WebAudio footsteps and stings
- `game/src/input.js`, `game/src/main.js` — controls and boot
- `main.ts` + `vendor/makefun-game.ts` — the make.fun entry program
- `screenshots/` — real captures via `?shot=` presets in `main.js`

MIT licensed; see `LICENSE`.
