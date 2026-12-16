// geometry.js — angles, line-of-sight and vision-cone raycasts.
// Walls and crates are axis-aligned rectangles; a guard's cone is a
// fan of rays clipped by the nearest rectangle each ray enters, so
// cover really does cut a safe wedge out of the light.

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Smallest signed difference from angle a to angle b, in [-PI, PI].
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// Turn `angle` toward `target` by at most `maxStep` radians.
export function turnToward(angle, target, maxStep) {
  const d = angleDiff(angle, target);
  return angle + clamp(d, -maxStep, maxStep);
}

export function pointInRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad &&
         y >= r.y - pad && y <= r.y + r.h + pad;
}

// Does segment (x1,y1)-(x2,y2) pass through rectangle r? Slab test.
export function segmentHitsRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1;
  let tMin = 0, tMax = 1;
  if (Math.abs(dx) < 1e-9) {
    if (x1 < r.x || x1 > r.x + r.w) return false;
  } else {
    let t1 = (r.x - x1) / dx, t2 = (r.x + r.w - x1) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  if (Math.abs(dy) < 1e-9) {
    if (y1 < r.y || y1 > r.y + r.h) return false;
  } else {
    let t1 = (r.y - y1) / dy, t2 = (r.y + r.h - y1) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  return true;
}

// Clear line of sight between two points, blocked by any rectangle.
export function hasLineOfSight(x1, y1, x2, y2, blockers) {
  for (const r of blockers) {
    // Ignore a blocker the viewer or the target is standing inside
    // (a guard beside a crate, the thief in a planter's footprint).
    if (pointInRect(x1, y1, r, -2) || pointInRect(x2, y2, r, -2)) continue;
    if (segmentHitsRect(x1, y1, x2, y2, r)) return false;
  }
  return true;
}

// Distance along a ray until it enters a rectangle (Infinity if never).
export function rayRectDistance(x, y, angle, r) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let tMin = 0, tMax = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (x < r.x || x > r.x + r.w) return Infinity;
  } else {
    let t1 = (r.x - x) / dx, t2 = (r.x + r.w - x) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }
  if (Math.abs(dy) < 1e-9) {
    if (y < r.y || y > r.y + r.h) return Infinity;
  } else {
    let t1 = (r.y - y) / dy, t2 = (r.y + r.h - y) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }
  return tMin;
}

// Polygon of a vision cone: origin plus ray endpoints, clipped by
// blockers and by the playfield bounds so light never spills outside.
export function visionConePolygon(x, y, angle, fov, range, blockers, bounds) {
  const rays = 72;
  const pts = [{ x, y }];
  for (let i = 0; i <= rays; i++) {
    const a = angle - fov / 2 + (fov * i) / rays;
    let d = range;
    for (const r of blockers) {
      const hit = rayRectDistance(x, y, a, r);
      if (hit < d) d = hit;
    }
    // Clip to the room rectangle.
    const room = { x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h };
    const dx = Math.cos(a), dy = Math.sin(a);
    let t = Infinity;
    if (dx > 1e-9) t = Math.min(t, (room.x + room.w - x) / dx);
    if (dx < -1e-9) t = Math.min(t, (room.x - x) / dx);
    if (dy > 1e-9) t = Math.min(t, (room.y + room.h - y) / dy);
    if (dy < -1e-9) t = Math.min(t, (room.y - y) / dy);
    if (t < d) d = Math.max(0, t);
    pts.push({ x: x + dx * d, y: y + dy * d });
  }
  return pts;
}

// Push a circle out of every rectangle it overlaps (axis of least depth).
export function collideCircleRects(p, radius, rects) {
  for (const r of rects) {
    const nx = clamp(p.x, r.x, r.x + r.w);
    const ny = clamp(p.y, r.y, r.y + r.h);
    const dx = p.x - nx, dy = p.y - ny;
    const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      p.x = nx + (dx / d) * radius;
      p.y = ny + (dy / d) * radius;
    } else {
      // Centre inside the rect: leave by the nearest face.
      const left = p.x - r.x, right = r.x + r.w - p.x;
      const top = p.y - r.y, bottom = r.y + r.h - p.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) p.x = r.x - radius;
      else if (m === right) p.x = r.x + r.w + radius;
      else if (m === top) p.y = r.y - radius;
      else p.y = r.y + r.h + radius;
    }
  }
}
