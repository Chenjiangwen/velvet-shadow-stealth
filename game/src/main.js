// main.js — boot Velvet Shadow, run the frame loop, and serve the
// deterministic screenshot presets used for the entry's images.
// Normal play starts at the wing menu. A ?shot=<name> query instead
// drops straight into a frozen real gameplay moment, so screenshots
// always show the game itself, identically on every capture:
//   ?shot=cover     crouched behind a crate, a guard's cone breaking
//                    on the cover, relic and locked EXIT in frame
//   ?shot=menu      the five wings with stars
//   ?shot=alarm     SPOTTED: red cone, chase, camera, noise ring
//   ?shot=complete  clean getaway, three stars

import { Game } from './game-state.js';
import { render, menuCardRect, BUTTONS } from './render.js';
import { attachInput } from './input.js';
import { LEVELS } from './levels.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new Game();

function placeGuard(i, x, y, angle, state, detection) {
  const g = game.guards[i];
  if (!g) return;
  g.x = x; g.y = y; g.angle = angle; g.state = state;
  g.detection = detection;
  g.lastSeen = { x: game.player.x, y: game.player.y };
}

const SHOTS = {
  cover() {
    game.unlocked = 5;
    game.loadLevel(0);
    game.player.x = 562; game.player.y = 326;
    game.player.angle = -Math.PI / 2;
    game.player.sneaking = true;
    placeGuard(0, 415, 232, 0.18, 'stare', 0.52);
    placeGuard(1, 725, 640, Math.PI, 'patrol', 0);
    game.elapsed = 38;
    game.pebblesLeft = 3;
    game.say('Behind cover — his cone cannot bend around the crate.', 99);
  },
  menu() {
    game.unlocked = 5;
    game.bestStars = [3, 3, 2, 1, 0];
    game.totalScore = 4850;
    game.loadLevel(1);
    game.state = 'menu';
  },
  alarm() {
    game.unlocked = 5;
    game.loadLevel(2);
    game.relics[0].taken = true;
    game.player.x = 672; game.player.y = 486;
    game.player.angle = 0.5;
    game.player.running = true;
    game.player.moving = true;
    placeGuard(2, 520, 438, 0.32, 'chase', 1);
    placeGuard(0, 180, 318, 0.85, 'investigate', 0.45);
    placeGuard(1, 1100, 318, 2.3, 'patrol', 0);
    placeGuard(3, 640, 640, -Math.PI / 2, 'stare', 0.7);
    if (game.cameras[0]) { game.cameras[0].angle = 1.25; game.cameras[0].detection = 0.6; game.cameras[0].seesNow = true; }
    game.noiseRings.push({ x: 672, y: 486, r: 62, maxR: 118, alpha: 0.55 });
    game.noiseRings.push({ x: 672, y: 486, r: 30, maxR: 118, alpha: 0.7 });
    game.alarms = 1;
    game.timesSpotted = 1;
    game.elapsed = 74;
    game.pebblesLeft = 2;
    game.say('SPOTTED — break line of sight!', 99);
  },
  complete() {
    game.unlocked = 5;
    game.loadLevel(0);
    game.relics[0].taken = true;
    game.exitOpen = true;
    game.player.x = 1204; game.player.y = 150;
    game.player.angle = -Math.PI / 2;
    placeGuard(0, 560, 250, 0, 'patrol', 0);
    placeGuard(1, 700, 640, Math.PI, 'patrol', 0);
    game.elapsed = 61;
    game.state = 'complete';
    game.stars = 3;
    game.levelScore = 1425;
    game.totalScore = 1425;
    game.bestStars[0] = 3;
    game.stateTimer = 1.6;
  },
};

const shotName = new URLSearchParams(window.location.search).get('shot');
if (SHOTS[shotName]) {
  SHOTS[shotName]();
  game.shotMode = true;
  game.time = 1.05;
  game.messageTimer = 99;
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

const hooks = {
  restart() { game.loadLevel(game.levelIndex); },
  toMenu() {
    const keep = game.levelIndex;
    game.loadLevel(keep);
    game.state = 'menu';
  },
  confirm() {
    if (game.state === 'caught') game.loadLevel(game.levelIndex);
    else if (game.state === 'complete') game.loadLevel(game.levelIndex + 1);
    else if (game.state === 'victory') game.loadLevel(0);
    else if (game.state === 'menu') game.loadLevel(Math.min(game.unlocked - 1, LEVELS.length - 1));
  },
  pickLevel(i) {
    if (game.state === 'menu' && i < game.unlocked) {
      game.sound.uiClick();
      game.loadLevel(i);
    }
  },
  click(x, y) {
    if (game.state === 'menu') {
      for (let i = 0; i < LEVELS.length; i++) {
        if (i < game.unlocked && inRect(x, y, menuCardRect(i))) {
          game.sound.uiClick();
          game.loadLevel(i);
          return;
        }
      }
      return;
    }
    if (game.state === 'caught' || game.state === 'complete' || game.state === 'victory') {
      if (inRect(x, y, BUTTONS.primary)) hooks.confirm();
      else if (inRect(x, y, BUTTONS.secondary)) hooks.toMenu();
      return;
    }
    if (game.state === 'playing') game.throwPebble(x, y);
  },
};

const input = attachInput(canvas, game, hooks);
const NO_MOUSE = { x: -100, y: -100, inside: false };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shotMode) game.update(dt, input.keys);
  render(ctx, game, game.shotMode ? NO_MOUSE : input.mouse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
