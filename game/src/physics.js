// Stone physics: pebble friction, the curl from the turn, sweeping, and collisions.
// Pure functions over plain stone objects so the AI can simulate shots headlessly.

import {
  TEE_X, HOUSE_R, STONE_R, SHEET_HALF, HOG_X, BACK_X,
  FRICTION, CURL, RESTITUTION, SWEEP_FRICTION, SWEEP_CURL,
} from "./config.js";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2, moving: false, out: false,
    touched: false, delivered: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

export function distToButton(s) {
  return Math.hypot(s.x - TEE_X, s.y);
}

export function inHouse(s) {
  return distToButton(s) <= HOUSE_R + STONE_R;
}

// A guard: in play, between the far hog line and the tee line, not touching the house.
export function isGuard(s) {
  return !s.out && s.x > HOG_X && s.x < TEE_X && !inHouse(s);
}

// Advance every stone by dt seconds. sweep = 0..1 sweeping strength on the delivered
// stone. onHit(a, b, impact) fires for stone collisions (sound, sparks).
export function stepStones(stones, dt, sweep, onHit) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const v = speedOf(s);
    if (v <= 0.004) { s.moving = false; s.vx = 0; s.vy = 0; continue; }
    const swept = sweep > 0 && s.delivered && !s.touched;
    const drag = FRICTION * (swept ? 1 - (1 - SWEEP_FRICTION) * sweep : 1);
    // Curl grows as the stone slows: the turn bites late, which is the whole game.
    const curlScale = Math.min(1.45, Math.max(0.3, 1.55 - v * 0.24));
    const curl = CURL * s.spin * curlScale * (swept ? 1 - (1 - SWEEP_CURL) * sweep : 1);
    const ux = s.vx / v, uy = s.vy / v;
    s.vx += (-drag * ux - curl * uy) * dt;
    s.vy += (-drag * uy + curl * ux) * dt;
    const nv = speedOf(s);
    if (nv <= drag * dt * 1.02 && v < 0.05) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * (0.55 + v * 0.12);
  }
  collide(stones, onHit);
  for (const s of stones) {
    if (s.out) continue;
    if (Math.abs(s.y) > SHEET_HALF + STONE_R * 0.4 || s.x > BACK_X + STONE_R) {
      if (!s.moving || Math.abs(s.y) > SHEET_HALF + STONE_R || s.x > BACK_X + STONE_R * 2) {
        s.out = true; s.moving = false;
      }
    }
  }
}

function collide(stones, onHit) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (min - d) / 2 + 0.0005;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = (-(1 + RESTITUTION) * along) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > 0.004;
      b.moving = speedOf(b) > 0.004;
      a.touched = true; b.touched = true;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin += a.spin * 0.18; a.spin *= 0.82;
      if (onHit) onHit(a, b, Math.abs(along));
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}

// Run a whole delivery to rest without rendering (AI shot search, ghost path).
// Returns the final stone list; the input is not mutated.
export function simulateShot(stones, shot, sweepPlan = 0) {
  const sim = cloneStones(stones);
  const stone = makeStone(shot.team, 0, 0);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  stone.delivered = true;
  sim.push(stone);
  const dt = 1 / 240;
  for (let t = 0; t < 40 && anyMoving(sim); t += dt) {
    stepStones(sim, dt, sweepPlan, null);
  }
  settleOutOfPlay(sim, stone);
  return sim;
}

// Hog-line and resting-out rules applied once everything stops.
export function settleOutOfPlay(stones, delivered) {
  for (const s of stones) {
    if (s.out) continue;
    if (Math.abs(s.y) > SHEET_HALF || s.x - STONE_R > BACK_X) s.out = true;
  }
  if (delivered && !delivered.out && !delivered.touched && delivered.x + STONE_R < HOG_X) {
    delivered.out = true; // never crossed the hog line: burned
    return "hog";
  }
  return null;
}
