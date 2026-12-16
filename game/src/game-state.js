// game-state.js — the heist itself: movement, noise, pebbles,
// relics, alarms and scoring. Rendering and input live elsewhere;
// this file only decides what is true each tick.

import { BOUNDS, LEVELS } from './levels.js';
import { clamp, collideCircleRects, dist, pointInRect } from './geometry.js';
import { alertGuard, investigateGuard, makeCamera, makeGuard, updateCamera, updateGuard } from './guards.js';
import { SoundBank } from './audio.js';

export class Game {
  constructor() {
    this.sound = new SoundBank();
    this.state = 'menu'; // menu | playing | caught | complete | victory
    this.levelIndex = 0;
    this.unlocked = 1;
    this.bestStars = LEVELS.map(() => 0);
    this.totalScore = 0;
    this.time = 0;        // animation clock, always runs
    this.shotMode = false;
    this.loadLevel(0);
    this.state = 'menu';
  }

  loadLevel(index) {
    const def = LEVELS[index];
    this.levelIndex = index;
    this.def = def;
    this.player = {
      x: def.start.x, y: def.start.y, angle: -Math.PI / 2,
      sneaking: false, running: false, moving: false,
      inBush: false, inShadow: false, stepPhase: 0, caught: false,
    };
    this.guards = def.guards.map(makeGuard);
    this.cameras = def.cameras.map(makeCamera);
    this.relics = def.relics.map((r) => ({ ...r, taken: false, sparkle: Math.random() * 6 }));
    this.blockers = [...def.walls, ...def.crates];
    this.pebblesLeft = def.pebbles;
    this.pebble = null;      // {x,y,tx,ty,t} while in flight
    this.noiseRings = [];    // {x,y,r,maxR,alpha}
    this.particles = [];     // {x,y,vx,vy,life,color,size}
    this.elapsed = 0;
    this.alarms = 0;
    this.timesSpotted = 0;
    this.message = def.hint;
    this.messageTimer = 6;
    this.stateTimer = 0;
    this.exitOpen = false;
    this.tickSuspicion = 0;
    this.state = 'playing';
  }

  get relicsTaken() { return this.relics.filter((r) => r.taken).length; }

  get maxDetection() {
    let m = 0;
    for (const g of this.guards) m = Math.max(m, g.detection);
    for (const c of this.cameras) m = Math.max(m, c.detection);
    return m;
  }

  get anyAlert() { return this.guards.some((g) => g.state === 'chase'); }

  say(text, seconds = 3.2) {
    this.message = text;
    this.messageTimer = seconds;
  }

  burst(x, y, color, n = 16, speed = 90) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 24,
        life: 0.55 + Math.random() * 0.5, maxLife: 1, color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  throwPebble(tx, ty) {
    if (this.state !== 'playing' || this.pebble) return;
    if (this.pebblesLeft <= 0) { this.say('No pebbles left — patience, then.'); return; }
    const p = this.player;
    const d = dist(p.x, p.y, tx, ty);
    if (d > 340) { tx = p.x + ((tx - p.x) / d) * 340; ty = p.y + ((ty - p.y) / d) * 340; }
    tx = clamp(tx, BOUNDS.x + 8, BOUNDS.x + BOUNDS.w - 8);
    ty = clamp(ty, BOUNDS.y + 8, BOUNDS.y + BOUNDS.h - 8);
    this.pebblesLeft--;
    this.pebble = { x: p.x, y: p.y - 14, sx: p.x, sy: p.y - 14, tx, ty, t: 0 };
    this.sound.pebbleThrow();
  }

  landPebble() {
    const { tx, ty } = this.pebble;
    this.pebble = null;
    this.sound.pebbleLand();
    this.noiseRings.push({ x: tx, y: ty, r: 6, maxR: 168, alpha: 0.85 });
    this.burst(tx, ty, '#cfd8ff', 8, 55);
    let heard = 0;
    for (const g of this.guards) {
      if (dist(g.x, g.y, tx, ty) < 210) { investigateGuard(g, tx, ty); heard++; }
    }
    this.say(heard ? 'Clink. A head turns…' : 'Clink. Nobody heard that.', 2.2);
  }

  onAlert() {
    this.timesSpotted++;
    this.alarms++;
    this.sound.alertSting();
    this.say('SPOTTED — break line of sight!', 2.6);
  }

  onCameraAlarm(cam) {
    this.alarms++;
    this.sound.alertSting();
    this.say('CAMERA ALARM — guards are coming to look!', 3);
    for (const g of this.guards) {
      if (dist(g.x, g.y, this.player.x, this.player.y) < 560) {
        investigateGuard(g, this.player.x, this.player.y);
      }
    }
    this.burst(cam.x, cam.y, '#ff5d5d', 14, 80);
  }

  onCaught() {
    if (this.state !== 'playing') return;
    this.state = 'caught';
    this.stateTimer = 0;
    this.player.caught = true;
    this.sound.caught();
    this.burst(this.player.x, this.player.y, '#ff8a5d', 26, 130);
  }

  finishLevel() {
    const ghost = this.timesSpotted === 0 && this.alarms === 0;
    const underPar = this.elapsed <= this.def.par;
    this.stars = 1 + (ghost ? 1 : 0) + (underPar ? 1 : 0);
    this.levelScore = 400 + this.relics.length * 250
      + Math.max(0, Math.round((this.def.par - this.elapsed) * 4))
      + (ghost ? 500 : 0) - this.alarms * 60;
    this.totalScore += Math.max(100, this.levelScore);
    this.bestStars[this.levelIndex] = Math.max(this.bestStars[this.levelIndex], this.stars);
    this.unlocked = Math.max(this.unlocked, Math.min(LEVELS.length, this.levelIndex + 2));
    this.state = this.levelIndex === LEVELS.length - 1 ? 'victory' : 'complete';
    this.stateTimer = 0;
    this.sound.levelComplete();
    this.burst(this.player.x, this.player.y, '#ffd76a', 42, 170);
  }

  update(dt, input) {
    this.time += dt;
    this.stateTimer += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;

    // Particles and noise rings always settle, even on overlays.
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.noiseRings) {
      r.r += 240 * dt;
      r.alpha = Math.max(0, 0.85 * (1 - r.r / r.maxR));
    }
    this.noiseRings = this.noiseRings.filter((r) => r.r < r.maxR);

    if (this.state !== 'playing') return;
    this.elapsed += dt;

    // --- the thief -------------------------------------------------
    const p = this.player;
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    p.sneaking = !!input.sneak;
    p.moving = len > 0;
    p.running = p.moving && !p.sneaking && !!input.run;
    if (p.moving) {
      mx /= len; my /= len;
      const speed = p.sneaking ? 104 : p.running ? 252 : 176;
      p.x += mx * speed * dt;
      p.y += my * speed * dt;
      p.angle = Math.atan2(my, mx);
      p.stepPhase += dt * (p.sneaking ? 6 : p.running ? 13 : 10);
      this.sound.footstep(dt, p.sneaking, p.running);
      if (p.running) {
        // Loud shoes: nearby guards come to look, ring shows the radius.
        if (!this.runRingTimer || this.runRingTimer <= 0) {
          this.noiseRings.push({ x: p.x, y: p.y, r: 8, maxR: 118, alpha: 0.5 });
          this.runRingTimer = 0.45;
          for (const g of this.guards) {
            if (dist(g.x, g.y, p.x, p.y) < 118) investigateGuard(g, p.x, p.y);
          }
        }
      }
    }
    if (this.runRingTimer > 0) this.runRingTimer -= dt;
    p.x = clamp(p.x, BOUNDS.x + 16, BOUNDS.x + BOUNDS.w - 16);
    p.y = clamp(p.y, BOUNDS.y + 16, BOUNDS.y + BOUNDS.h - 16);
    collideCircleRects(p, 15, this.blockers);
    p.inBush = this.def.bushes.some((b) => pointInRect(p.x, p.y, b));
    p.inShadow = this.def.shadows.some((s) => pointInRect(p.x, p.y, s));

    // --- pebble in flight ------------------------------------------
    if (this.pebble) {
      this.pebble.t += dt / 0.55;
      const t = Math.min(1, this.pebble.t);
      this.pebble.x = this.pebble.sx + (this.pebble.tx - this.pebble.sx) * t;
      this.pebble.y = this.pebble.sy + (this.pebble.ty - this.pebble.sy) * t
        - Math.sin(t * Math.PI) * 46;
      if (t >= 1) this.landPebble();
    }

    // --- watchers ----------------------------------------------------
    const ctx = {
      player: p, blockers: this.blockers, time: this.time,
      onAlert: (g) => this.onAlert(g),
      onCaught: () => this.onCaught(),
      onCameraAlarm: (c) => this.onCameraAlarm(c),
    };
    for (const g of this.guards) updateGuard(g, dt, ctx);
    for (const c of this.cameras) updateCamera(c, dt, ctx);
    if (this.state !== 'playing') return; // caught mid-tick

    // Suspicion ticks rise in pitch as the eye fills.
    const det = this.maxDetection;
    this.tickSuspicion -= dt;
    if (det > 0.18 && det < 1 && this.tickSuspicion <= 0) {
      this.sound.suspicionTick(det);
      this.tickSuspicion = 0.42 - det * 0.26;
    }

    // --- relics and the exit ----------------------------------------
    for (const r of this.relics) {
      if (!r.taken && dist(p.x, p.y, r.x, r.y) < 34) {
        r.taken = true;
        this.sound.relicChime();
        this.burst(r.x, r.y, '#ffd76a', 24, 120);
        if (this.relicsTaken === this.relics.length) {
          this.exitOpen = true;
          this.sound.exitUnlocked();
          this.say(`${r.label} taken — the EXIT is open. Go!`, 3.4);
        } else {
          this.say(`${r.label} taken. ${this.relics.length - this.relicsTaken} to go.`, 3);
        }
      }
    }
    const ex = this.def.exit;
    if (pointInRect(p.x, p.y, ex)) {
      if (this.exitOpen) this.finishLevel();
      else if (!this.exitNag || this.time - this.exitNag > 4) {
        this.exitNag = this.time;
        this.say('Locked. Steal every relic first.', 2.4);
      }
    }
  }
}

export { LEVELS };
