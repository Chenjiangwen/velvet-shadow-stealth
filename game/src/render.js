// render.js — painting the museum at night. Everything is drawn
// with canvas shapes: marble floor, lamp pools, gold-trimmed walls,
// wooden crates, planters, display cases and the guards' flashlight
// cones (clipped by cover, yellow while calm, red when they have you).
// Lighting is information: bright cone = danger, shadow pool = safety.

import { BOUNDS, LEVELS } from './levels.js';
import { clamp, visionConePolygon } from './geometry.js';
import { CAMERA_FOV, CAMERA_RANGE, GUARD_FOV, GUARD_RANGE } from './guards.js';

const W = 1280, H = 800;

export function menuCardRect(i) {
  return { x: 90 + i * 224, y: 392, w: 200, h: 150 };
}
export const BUTTONS = {
  primary: { x: 490, y: 560, w: 300, h: 56 },
  secondary: { x: 490, y: 632, w: 300, h: 48 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// Deterministic speckle so the floor does not shimmer between frames.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawFloor(ctx, game) {
  const { x, y, w, h } = BOUNDS;
  ctx.fillStyle = '#101a30';
  ctx.fillRect(0, 0, W, H);
  const tile = 64;
  for (let ty = 0; ty * tile < h; ty++) {
    for (let tx = 0; tx * tile < w; tx++) {
      const dark = (tx + ty) % 2 === 0;
      ctx.fillStyle = dark ? '#16233f' : '#1a2947';
      ctx.fillRect(x + tx * tile, y + ty * tile, tile, tile);
      const n = hash(tx * 31 + ty * 57 + game.levelIndex * 101);
      if (n > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.beginPath();
        ctx.ellipse(x + tx * tile + 14 + n * 34, y + ty * tile + 18 + n * 26, 9, 3.4, n * 3, 0, 7);
        ctx.fill();
      }
    }
  }
  // Central carpet runner, deep red with a gold border.
  ctx.fillStyle = 'rgba(122,32,48,0.34)';
  rr(ctx, 340, 360, 600, 150, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,190,106,0.5)';
  ctx.lineWidth = 3;
  rr(ctx, 352, 372, 576, 126, 8); ctx.stroke();
  // Room frame.
  ctx.strokeStyle = '#3d5a8f';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(232,190,106,0.65)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
}

function drawShadowsAndLamps(ctx, game) {
  for (const s of game.def.shadows) {
    const grad = ctx.createRadialGradient(
      s.x + s.w / 2, s.y + s.h / 2, 10, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 0.62);
    grad.addColorStop(0, 'rgba(4,8,24,0.78)');
    grad.addColorStop(1, 'rgba(4,8,24,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(s.x - 40, s.y - 40, s.w + 80, s.h + 80);
    text(ctx, '☾ shadow', s.x + s.w / 2, s.y + 18, 15, 'rgba(160,190,255,0.75)');
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of game.def.lamps) {
    const flicker = 0.92 + Math.sin(game.time * 7 + lx) * 0.05;
    const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, 150 * flicker);
    grad.addColorStop(0, 'rgba(255,205,120,0.20)');
    grad.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx, ly, 150 * flicker, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,226,160,0.95)';
    ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawCone(ctx, game, x, y, angle, fov, range, fill, edge) {
  const pts = visionConePolygon(x, y, angle, fov, range, game.blockers, BOUNDS);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  const grad = ctx.createRadialGradient(x, y, 12, x, y, range);
  grad.addColorStop(0, fill.near);
  grad.addColorStop(1, fill.far);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawCones(ctx, game) {
  for (const cam of game.cameras) {
    const hot = cam.seesNow || cam.detection > 0.05;
    drawCone(ctx, game, cam.x, cam.y, cam.angle, CAMERA_FOV, CAMERA_RANGE,
      hot ? { near: 'rgba(255,70,70,0.42)', far: 'rgba(255,70,70,0.05)' }
          : { near: 'rgba(90,200,255,0.30)', far: 'rgba(90,200,255,0.03)' },
      hot ? 'rgba(255,110,110,0.75)' : 'rgba(120,215,255,0.5)');
  }
  for (const g of game.guards) {
    const chase = g.state === 'chase';
    const suspicious = g.detection > 0.22 || g.state === 'investigate' || g.state === 'search';
    const palette = chase
      ? { near: 'rgba(255,52,52,0.55)', far: 'rgba(255,52,52,0.07)', edge: 'rgba(255,120,120,0.9)' }
      : suspicious
        ? { near: 'rgba(255,150,40,0.50)', far: 'rgba(255,150,40,0.06)', edge: 'rgba(255,190,90,0.85)' }
        : { near: 'rgba(255,220,110,0.40)', far: 'rgba(255,220,110,0.04)', edge: 'rgba(255,230,150,0.55)' };
    drawCone(ctx, game, g.x, g.y, g.angle, GUARD_FOV, GUARD_RANGE, palette, palette.edge);
  }
}

function drawExit(ctx, game) {
  const ex = game.def.exit;
  const open = game.exitOpen;
  const pulse = 0.6 + Math.sin(game.time * 3.4) * 0.25;
  if (open) {
    const grad = ctx.createRadialGradient(ex.x + ex.w / 2, ex.y + ex.h / 2, 6, ex.x + ex.w / 2, ex.y + ex.h / 2, 120);
    grad.addColorStop(0, `rgba(80,255,170,${0.35 * pulse + 0.2})`);
    grad.addColorStop(1, 'rgba(80,255,170,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(ex.x - 90, ex.y - 60, ex.w + 180, ex.h + 140);
  }
  ctx.fillStyle = open ? '#14532d' : '#26324d';
  rr(ctx, ex.x, ex.y, ex.w, ex.h, 6); ctx.fill();
  ctx.strokeStyle = open ? '#4ade80' : '#5b719c';
  ctx.lineWidth = 3;
  rr(ctx, ex.x, ex.y, ex.w, ex.h, 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ex.x + ex.w / 2, ex.y + 6);
  ctx.lineTo(ex.x + ex.w / 2, ex.y + ex.h - 6);
  ctx.stroke();
  ctx.fillStyle = open ? '#bbf7d0' : '#93a7c9';
  ctx.beginPath(); ctx.arc(ex.x + ex.w / 2 - 8, ex.y + ex.h / 2, 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(ex.x + ex.w / 2 + 8, ex.y + ex.h / 2, 3.4, 0, 7); ctx.fill();
  // EXIT sign above the door, readable at a glance.
  ctx.fillStyle = open ? '#16a34a' : '#33415e';
  rr(ctx, ex.x - 6, ex.y + 6, ex.w + 12, 26, 5); ctx.fill();
  text(ctx, open ? 'EXIT →' : '🔒 EXIT', ex.x + ex.w / 2, ex.y + 20, 19, '#ffffff');
}

function drawRelic(ctx, game, r) {
  // Display case: plinth, glass, and the prize sparkling inside.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(r.x, r.y + 26, 34, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3620';
  rr(ctx, r.x - 26, r.y + 8, 52, 20, 4); ctx.fill();
  ctx.fillStyle = '#6b4e2a';
  rr(ctx, r.x - 26, r.y + 8, 52, 6, 3); ctx.fill();
  if (!r.taken) {
    const bob = Math.sin(game.time * 2.4 + r.sparkle) * 3;
    const glow = ctx.createRadialGradient(r.x, r.y - 8 + bob, 2, r.x, r.y - 8 + bob, 44);
    glow.addColorStop(0, 'rgba(255,215,106,0.55)');
    glow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(r.x, r.y - 8 + bob, 44, 0, 7); ctx.fill();
    // Gem: faceted diamond.
    ctx.save();
    ctx.translate(r.x, r.y - 10 + bob);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(13, -4); ctx.lineTo(0, 17); ctx.lineTo(-13, -4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(13, -4); ctx.lineTo(-13, -4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const a = game.time * 1.8 + r.sparkle + i * 2.1;
      const sx = r.x + Math.cos(a) * 26, sy = r.y - 12 + Math.sin(a) * 15;
      text(ctx, '✦', sx, sy, 15, 'rgba(255,240,190,0.95)');
    }
    ctx.fillStyle = 'rgba(10,16,34,0.78)';
    rr(ctx, r.x - 58, r.y + 32, 116, 22, 11); ctx.fill();
    text(ctx, `◆ ${r.label}`, r.x, r.y + 43, 14.5, '#ffe9a8');
  } else {
    text(ctx, 'empty case', r.x, r.y - 8, 13, 'rgba(180,195,225,0.55)');
  }
  // Glass sheen.
  ctx.fillStyle = 'rgba(170,220,255,0.10)';
  rr(ctx, r.x - 30, r.y - 34, 60, 46, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(170,220,255,0.4)';
  ctx.lineWidth = 1.6;
  rr(ctx, r.x - 30, r.y - 34, 60, 46, 5); ctx.stroke();
}

function drawWallsAndCrates(ctx, game) {
  for (const w of game.def.walls) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, w.x + 4, w.y + 6, w.w, w.h, 5); ctx.fill();
    const grad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
    grad.addColorStop(0, '#43598a');
    grad.addColorStop(1, '#2c3d63');
    ctx.fillStyle = grad;
    rr(ctx, w.x, w.y, w.w, w.h, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(232,190,106,0.75)';
    ctx.lineWidth = 2;
    rr(ctx, w.x + 2, w.y + 2, w.w - 4, w.h - 4, 4); ctx.stroke();
    // Framed paintings along long walls.
    const horizontal = w.w > w.h;
    const span = horizontal ? w.w : w.h;
    const count = Math.floor(span / 110);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const px = horizontal ? w.x + span * t : w.x + w.w / 2;
      const py = horizontal ? w.y + w.h / 2 : w.y + span * t;
      const hues = ['#7a4a8f', '#2e7d6b', '#a35d2e', '#3e6fb0'];
      ctx.fillStyle = hues[(i + game.levelIndex) % hues.length];
      if (horizontal) { rr(ctx, px - 24, py - 8, 48, 16, 3); ctx.fill(); }
      else { rr(ctx, px - 8, py - 24, 16, 48, 3); ctx.fill(); }
      ctx.strokeStyle = '#e8be6a';
      ctx.lineWidth = 1.6;
      if (horizontal) { rr(ctx, px - 24, py - 8, 48, 16, 3); ctx.stroke(); }
      else { rr(ctx, px - 8, py - 24, 16, 48, 3); ctx.stroke(); }
    }
  }
  for (const c of game.def.crates) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, c.x + 4, c.y + 6, c.w, c.h, 5); ctx.fill();
    const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
    grad.addColorStop(0, '#8a6238');
    grad.addColorStop(1, '#68471f');
    ctx.fillStyle = grad;
    rr(ctx, c.x, c.y, c.w, c.h, 5); ctx.fill();
    ctx.strokeStyle = '#4e3413';
    ctx.lineWidth = 2.4;
    rr(ctx, c.x + 3, c.y + 3, c.w - 6, c.h - 6, 4); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x + 4, c.y + 4); ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
    ctx.moveTo(c.x + c.w - 4, c.y + 4); ctx.lineTo(c.x + 4, c.y + c.h - 4);
    ctx.stroke();
    text(ctx, 'COVER', c.x + c.w / 2, c.y + c.h / 2, 11, 'rgba(255,235,200,0.75)');
  }
}

function drawPlanter(ctx, game, b, leavesOnly) {
  if (!leavesOnly) {
    ctx.fillStyle = '#3d2c1c';
    rr(ctx, b.x, b.y + b.h - 16, b.w, 16, 4); ctx.fill();
    ctx.fillStyle = '#57402a';
    rr(ctx, b.x, b.y + b.h - 16, b.w, 5, 3); ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const lx = b.x + 10 + hash(i * 7 + b.x) * (b.w - 20);
    const ly = b.y + 8 + hash(i * 13 + b.y) * (b.h - 18);
    const sway = Math.sin(game.time * 1.6 + i * 1.3 + b.x) * 2;
    ctx.fillStyle = i % 2 ? '#1e6b45' : '#27875a';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, 15, 10, hash(i + b.x) * 3, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,255,180,0.20)';
    ctx.beginPath();
    ctx.ellipse(lx + sway - 4, ly - 3, 7, 4, 0.6, 0, 7);
    ctx.fill();
  }
}

function drawGuard(ctx, game, g) {
  const bob = Math.abs(Math.sin(g.stepPhase)) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(g.x, g.y + 17, 17, 6, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(g.x, g.y - bob);
  ctx.rotate(g.angle);
  // Body: navy uniform, gold buttons, flashlight arm forward.
  ctx.fillStyle = '#24365e';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#101c36'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#31497e';
  ctx.beginPath(); ctx.arc(-2, 0, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8be6a';
  for (const dy of [-6, 0, 6]) { ctx.beginPath(); ctx.arc(7, dy, 1.9, 0, 7); ctx.fill(); }
  // Shoulders + cap with brim pointing where he looks.
  ctx.fillStyle = '#1b2a4a';
  ctx.beginPath(); ctx.arc(2, -13, 6.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(2, 13, 6.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(3, 0, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#16264a';
  ctx.beginPath(); ctx.arc(1, 0, 8.5, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillRect(6, -8, 8, 16);
  ctx.fillStyle = '#e8be6a';
  ctx.fillRect(6, -8, 2.4, 16);
  // Flashlight.
  ctx.fillStyle = '#d9dee8';
  rr(ctx, 15, 8, 11, 6, 2); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(27, 11, 3.4, 0, 7); ctx.fill();
  ctx.restore();

  // Detection arc + state bubble: ? suspicious, ! alert.
  if (g.detection > 0.02) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(g.x, g.y - 4, 24, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
    ctx.strokeStyle = g.detection >= 1 ? '#ff4040' : g.detection > 0.55 ? '#ff9430' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(g.x, g.y - 4, 24, -Math.PI * 0.85, -Math.PI * 0.85 + Math.PI * 0.7 * g.detection);
    ctx.stroke();
  }
  const mark = g.state === 'chase' ? '!' :
    (g.state === 'stare' || g.state === 'investigate' || g.state === 'search') ? '?' : null;
  if (mark) {
    const bounce = Math.sin(game.time * 6 + g.id) * 2;
    ctx.fillStyle = mark === '!' ? '#e11d48' : '#f59e0b';
    ctx.beginPath(); ctx.arc(g.x + 20, g.y - 30 + bounce, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, mark, g.x + 20, g.y - 29 + bounce, 19, '#ffffff');
  }
}

function drawCamera(ctx, game, cam) {
  ctx.save();
  ctx.translate(cam.x, cam.y);
  ctx.fillStyle = '#1c2947';
  rr(ctx, -13, -13, 26, 26, 6); ctx.fill();
  ctx.strokeStyle = '#5b719c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.rotate(cam.angle);
  ctx.fillStyle = '#31497e';
  rr(ctx, -4, -8, 24, 16, 5); ctx.fill();
  ctx.fillStyle = cam.seesNow ? '#ff4040' : '#7dd3fc';
  ctx.beginPath(); ctx.arc(17, 0, 5, 0, 7); ctx.fill();
  ctx.restore();
  if (cam.detection > 0.02) {
    ctx.fillStyle = 'rgba(10,16,34,0.8)';
    rr(ctx, cam.x - 24, cam.y + 18, 48, 9, 4); ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    rr(ctx, cam.x - 22, cam.y + 20, 44 * cam.detection, 5, 2); ctx.fill();
  }
  text(ctx, 'CAM', cam.x, cam.y + 26, 11.5, 'rgba(165,220,255,0.9)');
}

function drawThief(ctx, game) {
  const p = game.player;
  const crouch = p.sneaking ? 0.82 : 1;
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase)) * 2.4 : Math.sin(game.time * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 16, 6, 0, 0, 7); ctx.fill();
  // Soft teal ring so the eye always finds the thief.
  ctx.strokeStyle = 'rgba(45,230,200,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(p.x, p.y, 21 + Math.sin(game.time * 3) * 1.6, 0, 7); ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(crouch, crouch);
  ctx.rotate(p.angle);
  // Cloak.
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.quadraticCurveTo(2, -17, -16, -11);
  ctx.quadraticCurveTo(-21, 0, -16, 11);
  ctx.quadraticCurveTo(2, 17, 16, 0);
  ctx.fill();
  ctx.strokeStyle = '#083f3a'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#14b8a6';
  ctx.beginPath(); ctx.arc(-1, 0, 11.5, 0, 7); ctx.fill();
  // Hood + mask band + eyes.
  ctx.fillStyle = '#0b5a53';
  ctx.beginPath(); ctx.arc(4, 0, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(7, 0, 6.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#12233f';
  ctx.fillRect(6, -6.4, 6, 12.8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(10, -3, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(10, 3, 1.7, 0, 7); ctx.fill();
  // Loot sack grows with every relic.
  if (game.relicsTaken > 0) {
    ctx.fillStyle = '#8a6238';
    ctx.beginPath(); ctx.arc(-13, 9, 6 + game.relicsTaken * 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    text(ctx, '◆', -13, 9, 11, '#ffd76a');
  }
  ctx.restore();

  const hidden = (p.inBush && p.sneaking) || (p.inShadow && p.sneaking);
  if (hidden && game.state === 'playing') {
    ctx.fillStyle = 'rgba(6,40,36,0.85)';
    rr(ctx, p.x - 42, p.y - 52, 84, 22, 11); ctx.fill();
    text(ctx, '◉ HIDDEN', p.x, p.y - 41, 13.5, '#5eead4');
  } else if (p.sneaking && game.state === 'playing') {
    text(ctx, 'crouching', p.x, p.y - 34, 12.5, 'rgba(160,240,225,0.85)');
  }
}

function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(7,12,26,0.92)';
  ctx.fillRect(0, 0, W, 80);
  ctx.fillStyle = 'rgba(232,190,106,0.8)';
  ctx.fillRect(0, 80, W, 2);
  text(ctx, 'VELVET SHADOW', 24, 26, 21, '#e8be6a', 'left', '800');
  text(ctx, game.def.name, 24, 56, 17, '#dbe7ff', 'left', '600');

  // Objective, centre-left: relic pips then the exit.
  const objX = 330;
  text(ctx, 'STEAL', objX, 26, 14, '#93a7c9', 'left');
  game.relics.forEach((r, i) => {
    const x = objX + 62 + i * 34;
    ctx.fillStyle = r.taken ? '#ffd76a' : 'rgba(255,215,106,0.25)';
    ctx.save();
    ctx.translate(x, 26);
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    if (r.taken) text(ctx, '✓', x, 27, 13, '#5c4300');
  });
  const exitX = objX + 62 + game.relics.length * 34 + 14;
  text(ctx, '→', exitX, 26, 20, '#93a7c9', 'left');
  ctx.fillStyle = game.exitOpen ? '#16a34a' : '#33415e';
  rr(ctx, exitX + 30, 12, 74, 28, 6); ctx.fill();
  text(ctx, game.exitOpen ? 'EXIT →' : '🔒 EXIT', exitX + 67, 27, 16, '#ffffff');
  text(ctx, game.exitOpen ? 'Get out unseen!' : 'Relics first, then slip out.',
    objX, 58, 15, game.exitOpen ? '#86efac' : '#aebedd', 'left', '600');

  // Detection eye, dead centre: the one meter that matters.
  const det = game.maxDetection;
  const eyeX = 760, eyeY = 34;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, eyeX - 105, eyeY - 17, 210, 34, 17); ctx.fill();
  const eyeColor = game.anyAlert ? '#ff4040' : det > 0.55 ? '#ff9430' : det > 0.15 ? '#ffd76a' : '#5b719c';
  if (det > 0.01) {
    ctx.fillStyle = eyeColor;
    rr(ctx, eyeX - 101, eyeY - 13, 202 * clamp(det, 0, 1), 26, 13); ctx.fill();
  }
  text(ctx, game.anyAlert ? '👁 SPOTTED!' : det > 0.15 ? '👁 SUSPICION' : '👁 UNSEEN',
    eyeX, eyeY + 1, 16.5, '#ffffff', 'center', '800');
  text(ctx, game.anyAlert ? 'break line of sight!' : det > 0.15 ? 'freeze or find cover…' : 'ghost so far',
    eyeX, 64, 13.5, '#93a7c9', 'center', '600');

  // Pebbles, alarms, clock on the right.
  text(ctx, `● pebbles × ${game.pebblesLeft}`, 1010, 26, 16.5, '#cfd8ff', 'left');
  text(ctx, `⚠ alarms ${game.alarms}`, 1010, 56, 15.5, game.alarms ? '#ffb0a0' : '#93a7c9', 'left', '600');
  text(ctx, fmtTime(game.elapsed), 1248, 30, 26, '#ffffff', 'right', '800');
  text(ctx, `par ${fmtTime(game.def.par)}`, 1248, 60, 13.5, '#93a7c9', 'right', '600');

  // Bottom control strip.
  ctx.fillStyle = 'rgba(7,12,26,0.92)';
  ctx.fillRect(0, 778, W, 22);
  text(ctx, 'WASD move · Shift crouch (quiet, harder to see) · Space run (loud!) · Click throw pebble · R restart · M mute · Esc menu',
    W / 2, 789, 13.5, '#aebedd', 'center', '600');

  // Message toast.
  if (game.messageTimer > 0 && game.message && game.state === 'playing') {
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    const wdt = ctx.measureText(game.message).width + 44;
    ctx.fillStyle = 'rgba(8,14,30,0.88)';
    rr(ctx, W / 2 - wdt / 2, 724, wdt, 36, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(232,190,106,0.55)';
    ctx.lineWidth = 1.6;
    rr(ctx, W / 2 - wdt / 2, 724, wdt, 36, 18); ctx.stroke();
    text(ctx, game.message, W / 2, 743, 17, '#ffeec2');
  }
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(5,9,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '✦ VELVET SHADOW ✦', W / 2, 128, 64, '#ffd76a', 'center', '800');
  text(ctx, 'A museum heist in five wings — steal the relics, reach the exit, never be seen.',
    W / 2, 182, 20, '#dbe7ff', 'center', '600');

  const tips = [
    ['👁', 'Stay out of the yellow cones', 'Crates and walls cut the light.'],
    ['🤫', 'Shift to crouch', 'Slow and silent; shadow pools hide you.'],
    ['●', 'Click to throw a pebble', 'Guards investigate the clink.'],
    ['◆', 'Steal every relic', 'Then the green EXIT unlocks.'],
  ];
  tips.forEach(([icon, head, sub], i) => {
    const x = 120 + i * 272;
    ctx.fillStyle = 'rgba(16,26,50,0.92)';
    rr(ctx, x, 224, 248, 104, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(232,190,106,0.45)';
    ctx.lineWidth = 1.6;
    rr(ctx, x, 224, 248, 104, 14); ctx.stroke();
    text(ctx, icon, x + 124, 256, 30, '#ffd76a');
    text(ctx, head, x + 124, 290, 16.5, '#ffffff');
    text(ctx, sub, x + 124, 312, 13.5, '#aebedd', 'center', '600');
  });

  text(ctx, 'CHOOSE A WING', W / 2, 374, 17, '#93a7c9', 'center', '800');
  LEVELS.forEach((def, i) => {
    const r = menuCardRect(i);
    const locked = i >= game.unlocked;
    ctx.fillStyle = locked ? 'rgba(20,28,48,0.9)' : 'rgba(24,42,78,0.95)';
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(120,140,180,0.35)' : 'rgba(232,190,106,0.8)';
    ctx.lineWidth = 2;
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
    text(ctx, locked ? "🔒" : "◆", r.x + r.w / 2, r.y + 34, 30, locked ? '#7d90b5' : '#ffd76a');
    const [num, ...rest] = def.name.split(' · ');
    text(ctx, `WING ${num}`, r.x + r.w / 2, r.y + 64, 14, '#93a7c9', 'center', '800');
    text(ctx, rest.join(' · '), r.x + r.w / 2, r.y + 88, 16.5, locked ? '#8fa3c4' : '#ffffff');
    text(ctx, `${def.guards.length} guards · ${def.cameras.length} cams · ${def.relics.length} relic${def.relics.length > 1 ? 's' : ''}`,
      r.x + r.w / 2, r.y + 110, 13, '#aebedd', 'center', '600');
    const stars = game.bestStars[i];
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), r.x + r.w / 2, r.y + 132, 19,
      stars ? '#ffd76a' : '#54678c');
  });
  text(ctx, 'Click a wing or press 1–5 · WASD move · Shift crouch · Space run · Click pebble',
    W / 2, 592, 15.5, '#aebedd', 'center', '600');
  if (game.totalScore > 0) {
    text(ctx, `Total score ${game.totalScore}`, W / 2, 624, 17, '#ffd76a');
  }
}

function drawOverlay(ctx, game) {
  const caught = game.state === 'caught';
  const victory = game.state === 'victory';
  ctx.fillStyle = caught ? 'rgba(40,6,10,0.66)' : 'rgba(5,20,14,0.62)';
  ctx.fillRect(0, 0, W, H);
  const title = caught ? '🚨 CAUGHT!' : victory ? '🏆 MASTER THIEF!' : '✦ CLEAN GETAWAY ✦';
  text(ctx, title, W / 2, 250, 58, caught ? '#ff8a7a' : '#ffd76a', 'center', '800');
  const sub = caught
    ? 'A guard got a hand on you. The wing resets — patience this time.'
    : victory
      ? 'Every relic in the museum, lifted under their noses.'
      : `${game.def.name} cleared.`;
  text(ctx, sub, W / 2, 306, 19, '#dbe7ff', 'center', '600');

  if (!caught) {
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * 84;
      const pop = clamp(game.stateTimer * 2.4 - i * 0.35, 0, 1);
      text(ctx, i < game.stars ? '★' : '☆', x, 382, 34 + pop * 30,
        i < game.stars ? '#ffd76a' : '#54678c');
    }
    const ghost = game.timesSpotted === 0 && game.alarms === 0;
    text(ctx, `Time ${fmtTime(game.elapsed)} (par ${fmtTime(game.def.par)})   ·   Alarms ${game.alarms}   ·   ${ghost ? 'GHOST — never seen!' : `Spotted ${game.timesSpotted}×`}`,
      W / 2, 448, 18, '#dbe7ff', 'center', '600');
    text(ctx, `Wing score ${Math.max(100, game.levelScore)}   ·   Total ${game.totalScore}`,
      W / 2, 482, 18, '#ffe9a8');
  }

  const b = BUTTONS.primary;
  ctx.fillStyle = caught ? '#b91c1c' : '#15803d';
  rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
  text(ctx, caught ? '↻  TRY AGAIN  (Enter)' : victory ? '↻  PLAY AGAIN  (Enter)' : '▶  NEXT WING  (Enter)',
    b.x + b.w / 2, b.y + b.h / 2 + 1, 20, '#ffffff', 'center', '800');
  const s = BUTTONS.secondary;
  ctx.fillStyle = 'rgba(24,42,78,0.95)';
  rr(ctx, s.x, s.y, s.w, s.h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,190,106,0.6)';
  rr(ctx, s.x, s.y, s.w, s.h, 12); ctx.stroke();
  text(ctx, 'MENU  (Esc)', s.x + s.w / 2, s.y + s.h / 2 + 1, 17, '#dbe7ff');
}

export function render(ctx, game, mouse) {
  drawFloor(ctx, game);
  drawShadowsAndLamps(ctx, game);
  drawCones(ctx, game);
  drawExit(ctx, game);
  for (const r of game.relics) drawRelic(ctx, game, r);
  for (const b of game.def.bushes) drawPlanter(ctx, game, b, false);
  drawWallsAndCrates(ctx, game);

  // Noise rings: what the guards can hear, drawn where it happened.
  for (const ring of game.noiseRings) {
    ctx.strokeStyle = `rgba(190,210,255,${ring.alpha})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, 7); ctx.stroke();
    ctx.strokeStyle = `rgba(190,210,255,${ring.alpha * 0.5})`;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r * 0.66, 0, 7); ctx.stroke();
  }

  // Pebble aim: dotted arc to the click point, ring at the landing.
  if (game.state === 'playing' && mouse.inside && game.pebblesLeft > 0 && !game.pebble) {
    const p = game.player;
    const d = Math.hypot(mouse.x - p.x, mouse.y - p.y);
    const scale = d > 340 ? 340 / d : 1;
    const tx = p.x + (mouse.x - p.x) * scale;
    const ty = p.y + (mouse.y - p.y) * scale;
    ctx.strokeStyle = 'rgba(207,216,255,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 14);
    ctx.quadraticCurveTo((p.x + tx) / 2, Math.min(p.y, ty) - 70, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(207,216,255,0.9)';
    ctx.beginPath(); ctx.arc(tx, ty, 11 + Math.sin(game.time * 5) * 2, 0, 7); ctx.stroke();
    text(ctx, '●', tx, ty, 13, '#e6ecff');
  }
  if (game.pebble) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(game.pebble.x, game.pebble.ty, 7, 3, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#e6ecff';
    ctx.beginPath(); ctx.arc(game.pebble.x, game.pebble.y, 5, 0, 7); ctx.fill();
  }

  for (const cam of game.cameras) drawCamera(ctx, game, cam);
  for (const g of game.guards) drawGuard(ctx, game, g);
  drawThief(ctx, game);
  // Planter leaves over the thief when hiding inside one.
  if (game.player.inBush) {
    for (const b of game.def.bushes) drawPlanter(ctx, game, b, true);
  }

  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Alert vignette: the room itself flushes red.
  if (game.anyAlert && game.state === 'playing') {
    const a = 0.16 + Math.sin(game.time * 6) * 0.07;
    const grad = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 780);
    grad.addColorStop(0, 'rgba(255,40,40,0)');
    grad.addColorStop(1, `rgba(255,40,40,${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  drawHud(ctx, game);
  if (game.state === 'menu') drawMenu(ctx, game);
  if (game.state === 'caught' || game.state === 'complete' || game.state === 'victory') {
    drawOverlay(ctx, game);
  }
}
