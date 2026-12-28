// The Glacier skip: builds candidate shots (draws, guards, take-outs, freezes),
// simulates each one with the real physics, and plays the line that leaves the
// best sheet. Execution error scales with the chosen difficulty.

import { TEE_X, HOG_X, HOUSE_R, WEIGHTS } from "./config.js";
import { cloneStones, makeStone, stepStones, anyMoving, simulateShot, distToButton, inHouse, isGuard } from "./physics.js";
import { scoreEnd, stonesLeft } from "./rules.js";

const weight = (name) => WEIGHTS.find((w) => w.name === name).speed;

// Find the release angle whose curling path passes closest to (tx, ty) at this speed.
export function solveAngle(tx, ty, speed, spin) {
  let angle = Math.atan2(ty, tx);
  for (let iter = 0; iter < 5; iter++) {
    const stone = makeStone(0, 0, 0);
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = spin;
    stone.moving = true;
    stone.delivered = true;
    const sim = [stone];
    let bestY = null, bestDx = 1e9;
    const dt = 1 / 240;
    for (let t = 0; t < 40 && stone.moving; t += dt) {
      stepStones(sim, dt, 0, null);
      const dx = Math.abs(stone.x - tx);
      if (dx < bestDx) { bestDx = dx; bestY = stone.y; }
      if (stone.x > tx + 2) break;
    }
    if (bestY === null) break;
    angle += Math.atan2(ty - bestY, tx) * 0.9;
  }
  return angle;
}

// How good the sheet looks for `team` once the stones stop.
export function evaluateSheet(stones, team, match) {
  const opp = 1 - team;
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 14 + result.points * 11;
  if (result.team === opp) value -= 14 + result.points * 11;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    if (inHouse(s)) {
      const closeness = Math.max(0, HOUSE_R + 0.2 - d);
      value += (s.team === team ? 1 : -1) * (2.5 + closeness * 4);
    } else if (isGuard(s)) {
      // A centre guard is a wall; a corner guard is a door left ajar.
      const centre = Math.max(0, 1.2 - Math.abs(s.y));
      value += (s.team === team ? 1 : -1) * (1.2 + centre * 2.2);
    }
  }
  // Shot stone buried behind a guard is worth extra: it is hard to remove.
  const counting = stones.filter((s) => !s.out && inHouse(s)).sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length) {
    const shot = counting[0];
    const guarded = stones.some((g) => !g.out && isGuard(g) && g.team === shot.team && Math.abs(g.y - shot.y) < 0.55);
    if (guarded) value += shot.team === team ? 5 : -5;
  }
  // With the hammer, a blank sheet late is fine; without it, points now matter more.
  if (match && match.hammer === team && stonesLeft(match, team) <= 1 && result.team === null) value += 3;
  return value;
}

function candidates(match, team) {
  const opp = 1 - team;
  const list = [];
  const add = (kind, tx, ty, speed, spin) => {
    list.push({ kind, angle: solveAngle(tx, ty, speed, spin), speed, spin, team, target: { x: tx, y: ty } });
  };
  const spinTo = (ty) => (ty >= 0 ? -1 : 1); // curl back toward the middle
  // Draws: button, either side of it, top of the house, and behind our own guard.
  add("draw", TEE_X, 0, weight("DRAW"), 1);
  add("draw", TEE_X, 0, weight("DRAW"), -1);
  add("draw", TEE_X - 0.55, 0.45, weight("DRAW") * 0.985, -1);
  add("draw", TEE_X - 0.55, -0.45, weight("DRAW") * 0.985, 1);
  add("draw", TEE_X - 1.15, 0, weight("DRAW") * 0.965, 1);
  for (const g of match.stones) {
    if (!g.out && g.team === team && isGuard(g)) {
      add("draw behind guard", Math.min(TEE_X + 0.3, g.x + 2.6), g.y, weight("DRAW") * 1.005, spinTo(g.y));
    }
  }
  // Guards while the end is young.
  const thrownTotal = match.thrown[0] + match.thrown[1];
  if (thrownTotal < 8) {
    add("centre guard", HOG_X + 1.5, 0, weight("GUARD"), 1);
    add("corner guard", HOG_X + 1.9, 1.05, weight("GUARD") * 1.01, -1);
    add("corner guard", HOG_X + 1.9, -1.05, weight("GUARD") * 1.01, 1);
  }
  // Take-outs and freezes on whatever the opponent has in or near the house.
  for (const s of match.stones) {
    if (s.out || s.team !== opp) continue;
    if (inHouse(s)) {
      add("take-out", s.x, s.y, weight("CONTROL"), spinTo(s.y));
      add("peel", s.x, s.y, weight("PEEL"), spinTo(s.y));
      add("freeze", s.x - 0.46, s.y, weight("DRAW") * 1.01, spinTo(s.y));
    } else if (isGuard(s) && thrownTotal >= 5) {
      add("peel the guard", s.x, s.y, weight("PEEL"), spinTo(s.y));
    }
  }
  return list;
}

// Choose and "throw" the AI shot: best simulated sheet, blurred by difficulty error.
export function chooseShot(match, team, difficulty, rng) {
  let best = null, bestValue = -Infinity;
  for (const cand of candidates(match, team)) {
    const after = simulateShot(match.stones, cand, 0);
    const value = evaluateSheet(after, team, match) + rng() * 0.6;
    if (value > bestValue) { bestValue = value; best = cand; }
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    ...best,
    angle: best.angle + gauss() * difficulty.angleErr,
    speed: best.speed * (1 + gauss() * difficulty.speedErr),
  };
}

// Will this stone, unswept, stop short of where it is wanted? Then the sweepers work.
export function aiWantsSweep(stone) {
  if (!stone || stone.touched) return 0;
  const v = Math.hypot(stone.vx, stone.vy);
  const restX = stone.x + (v * v) / (2 * 0.155);
  return restX < TEE_X - 0.4 && stone.x > HOG_X - 6 ? 0.85 : 0;
}

export { cloneStones };
