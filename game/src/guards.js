// guards.js — patrols you can learn, suspicion you can recover from.
// Each guard walks a fixed loop, pauses to scan, investigates noises
// and pebbles, chases on a full detection meter, then searches the
// last place they saw you before giving up and returning to patrol.
// Cameras sweep on a fixed timer and call guards to what they saw.

import { angleDiff, clamp, collideCircleRects, dist, hasLineOfSight, turnToward } from './geometry.js';

export const GUARD_RANGE = 248;
export const GUARD_FOV = 1.22; // ~70 degrees
export const CAMERA_RANGE = 228;
export const CAMERA_FOV = 0.92;

export function makeGuard(spec, i) {
  const [x, y] = spec.path[0];
  const next = spec.path[1] || spec.path[0];
  return {
    id: i, x, y,
    angle: Math.atan2(next[1] - y, next[0] - x),
    path: spec.path, speed: spec.speed, wait: spec.wait,
    wp: 1 % spec.path.length, waitTimer: 0, scanBase: 0,
    state: 'patrol', detection: 0, seesNow: false,
    target: null, lookTimer: 0, loseTimer: 0, lastSeen: null,
    stepPhase: Math.random() * 6,
  };
}

export function makeCamera(spec, i) {
  return {
    id: i, x: spec.x, y: spec.y, base: spec.base,
    sweep: spec.sweep, period: spec.period,
    angle: spec.base, detection: 0, seesNow: false, cooldown: 0,
    phase: i * 1.7,
  };
}

// How strongly a watcher at (x,y,angle) makes out the thief right now:
// 0 = unseen, otherwise a detection fill rate per second. Distance,
// crouching, shadow pools and planters all shrink the effective range,
// so a near miss at the cone's edge only nudges the meter.
export function senseRate(x, y, angle, fov, range, player, blockers) {
  const d = dist(x, y, player.x, player.y);
  let eff = range;
  if (player.inShadow) eff *= 0.52;
  if (player.sneaking) eff *= 0.78;
  if (player.inBush) eff = Math.min(eff, player.sneaking ? 46 : 78);
  if (d > eff) return 0;
  const toPlayer = Math.atan2(player.y - y, player.x - x);
  if (d > 34 && Math.abs(angleDiff(angle, toPlayer)) > fov / 2) return 0;
  if (!hasLineOfSight(x, y, player.x, player.y, blockers)) return 0;
  const closeness = 1 - d / eff; // 1 at the watcher's boots
  return 0.45 + closeness * closeness * 2.1;
}

function moveToward(g, tx, ty, speed, dt, turnRate = 3.4) {
  const d = dist(g.x, g.y, tx, ty);
  if (d < 4) return true;
  const want = Math.atan2(ty - g.y, tx - g.x);
  g.angle = turnToward(g.angle, want, turnRate * dt);
  const step = Math.min(d, speed * dt);
  // Guards walk their lanes; only step forward once roughly facing it,
  // which gives the readable pause-and-turn at corners.
  if (Math.abs(angleDiff(g.angle, want)) < 1.15) {
    g.x += Math.cos(want) * step;
    g.y += Math.sin(want) * step;
    g.stepPhase += dt * speed * 0.09;
  }
  return d - step < 6;
}

export function alertGuard(g, x, y) {
  g.state = 'chase';
  g.detection = 1;
  g.lastSeen = { x, y };
  g.loseTimer = 0;
}

export function investigateGuard(g, x, y) {
  if (g.state === 'chase') return;
  g.state = 'investigate';
  g.target = { x, y };
  g.lookTimer = 0;
  g.tripTimer = 0;
  g.detection = Math.max(g.detection, 0.45);
}

// Advance one guard. `ctx` carries the player, blockers and callbacks
// (onAlert for the sting + alarm count, onCaught when hands land).
export function updateGuard(g, dt, ctx) {
  const { player, blockers, time } = ctx;
  const rate = senseRate(g.x, g.y, g.angle, GUARD_FOV, GUARD_RANGE, player, blockers);
  g.seesNow = rate > 0;

  if (g.seesNow) {
    g.lastSeen = { x: player.x, y: player.y };
    g.loseTimer = 0;
    if (g.state !== 'chase') {
      const before = g.detection;
      g.detection = clamp(g.detection + rate * dt, 0, 1);
      if (before < 1 && g.detection >= 1) {
        g.state = 'chase';
        ctx.onAlert(g);
      } else if (g.detection > 0.25 && g.state === 'patrol') {
        // Suspicious: stop and stare toward the movement.
        g.state = 'stare';
      }
    }
  } else {
    g.loseTimer += dt;
    if (g.state !== 'chase') {
      g.detection = clamp(g.detection - dt * 0.30, 0, 1);
    }
  }

  switch (g.state) {
    case 'patrol': {
      if (g.waitTimer > 0) {
        g.waitTimer -= dt;
        // Pause-and-scan: sweep the cone across the room and back.
        g.angle = g.scanBase + Math.sin(time * 0.9 + g.id * 2.1) * 0.62;
        break;
      }
      const [tx, ty] = g.path[g.wp];
      if (g.path.length === 1) {
        g.angle = g.scanBase + Math.sin(time * 0.7 + g.id) * 1.05;
        break;
      }
      if (moveToward(g, tx, ty, g.speed, dt)) {
        g.wp = (g.wp + 1) % g.path.length;
        g.waitTimer = g.wait;
        g.scanBase = g.angle;
      }
      break;
    }
    case 'stare': {
      const want = Math.atan2(player.y - g.y, player.x - g.x);
      g.angle = turnToward(g.angle, want, 2.6 * dt);
      if (!g.seesNow && g.detection <= 0.05) g.state = 'return';
      else if (!g.seesNow && g.loseTimer > 1.6) {
        // Lost the shape: go and look where it was.
        investigateGuard(g, g.lastSeen.x, g.lastSeen.y);
      }
      break;
    }
    case 'investigate': {
      g.tripTimer = (g.tripTimer || 0) + dt;
      if (g.tripTimer > 9) { g.state = 'return'; break; }
      if (moveToward(g, g.target.x, g.target.y, g.speed * 1.45, dt)) {
        g.lookTimer += dt;
        g.angle += Math.sin(time * 2.2 + g.id) * 1.7 * dt;
        if (g.lookTimer > 2.2) { g.state = 'return'; g.detection = Math.min(g.detection, 0.2); }
      }
      break;
    }
    case 'chase': {
      const tx = g.seesNow ? player.x : g.lastSeen.x;
      const ty = g.seesNow ? player.y : g.lastSeen.y;
      moveToward(g, tx, ty, 178, dt, 4.6);
      if (!g.seesNow && g.loseTimer > 3.2) {
        g.state = 'search';
        g.lookTimer = 0;
        g.detection = 0.65;
      }
      break;
    }
    case 'search': {
      if (moveToward(g, g.lastSeen.x, g.lastSeen.y, g.speed * 1.5, dt)) {
        g.lookTimer += dt;
        g.angle += Math.sin(time * 2.6 + g.id * 1.3) * 2.0 * dt;
        g.detection = clamp(g.detection - dt * 0.16, 0, 1);
        if (g.lookTimer > 3.4) { g.state = 'return'; g.detection = 0.15; }
      }
      break;
    }
    case 'return': {
      // Head back to the nearest patrol waypoint and resume the loop.
      let best = 0, bestD = Infinity;
      g.path.forEach(([px, py], i) => {
        const d = dist(g.x, g.y, px, py);
        if (d < bestD) { bestD = d; best = i; }
      });
      const [tx, ty] = g.path[best];
      if (moveToward(g, tx, ty, g.speed * 1.25, dt)) {
        g.wp = (best + 1) % g.path.length;
        g.state = 'patrol';
        g.waitTimer = 0.4;
        g.scanBase = g.angle;
      }
      break;
    }
  }

  // Guards shoulder around crates and walls instead of through them
  // (patrol lanes are laid out clear; this matters in a chase).
  if (g.state !== 'patrol') collideCircleRects(g, 14, blockers);

  // Hands on the thief: caught, unless a planter is doing its job
  // and the guard never actually saw you climb in.
  if (dist(g.x, g.y, player.x, player.y) < 27 && (g.seesNow || g.state === 'chase')) {
    ctx.onCaught(g);
  }
}

export function updateCamera(cam, dt, ctx) {
  cam.angle = cam.base + Math.sin((ctx.time / cam.period) * Math.PI * 2 + cam.phase) * cam.sweep;
  cam.cooldown = Math.max(0, cam.cooldown - dt);
  const rate = senseRate(cam.x, cam.y, cam.angle, CAMERA_FOV, CAMERA_RANGE, ctx.player, ctx.blockers);
  cam.seesNow = rate > 0 && cam.cooldown === 0;
  if (cam.seesNow) {
    cam.detection = clamp(cam.detection + rate * 0.55 * dt, 0, 1);
    if (cam.detection >= 1) {
      cam.detection = 0;
      cam.cooldown = 6;
      ctx.onCameraAlarm(cam);
    }
  } else {
    cam.detection = clamp(cam.detection - dt * 0.4, 0, 1);
  }
}
