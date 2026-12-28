// Match rules: who throws, the hammer, free-guard-zone protection, end scoring.

import { ENDS, STONES_PER_END, FREE_GUARD_STONES } from "./config.js";
import { cloneStones, distToButton, inHouse, isGuard } from "./physics.js";

export function newMatch() {
  return {
    end: 1,
    hammer: 0, // Ember starts with last stone; the coin toss went their way
    scores: [[], []], // per-end points, by team
    totals: [0, 0],
    stones: [],
    thrown: [0, 0],
    finished: false,
    winner: null,
  };
}

// The team without the hammer throws first; then they alternate, hammer last.
export function teamToThrow(match) {
  const total = match.thrown[0] + match.thrown[1];
  if (total >= STONES_PER_END * 2) return null;
  const first = 1 - match.hammer;
  return total % 2 === 0 ? first : match.hammer;
}

export function stonesLeft(match, team) {
  return STONES_PER_END - match.thrown[team];
}

// Snapshot taken before a delivery so a free-guard-zone foul can be undone.
export function snapshot(match) {
  return cloneStones(match.stones);
}

// If the delivered stone removed a protected guard, restore the sheet and burn the
// delivered stone, exactly as the rule book says. Returns true when a foul happened.
export function applyFreeGuardRule(match, before, delivered) {
  const total = match.thrown[0] + match.thrown[1]; // includes the stone just thrown
  if (total > FREE_GUARD_STONES) return false;
  const removedGuard = before.some((old) => {
    if (old.team === delivered.team || !isGuard(old)) return false;
    const now = match.stones.find((s) => s.id === old.id);
    return !now || now.out;
  });
  if (!removedGuard) return false;
  match.stones = before;
  const burned = { ...delivered, out: true, moving: false, vx: 0, vy: 0 };
  match.stones.push(burned);
  return true;
}

// Count the end: the team with the closest stone scores one for each of its stones
// nearer the button than the opponent's best. Blank ends score nothing.
export function scoreEnd(stones) {
  const counting = stones.filter((s) => !s.out && inHouse(s));
  if (!counting.length) return { team: null, points: 0, shotStones: [] };
  counting.sort((a, b) => distToButton(a) - distToButton(b));
  const team = counting[0].team;
  const shotStones = [];
  for (const s of counting) {
    if (s.team !== team) break;
    shotStones.push(s.id);
  }
  return { team, points: shotStones.length, shotStones };
}

// Bank the end, pass the hammer to the team that did not score (blank: hammer stays),
// and clear the sheet for the next end — or finish, with an extra end if tied.
export function bankEnd(match) {
  const result = scoreEnd(match.stones);
  match.scores[0].push(result.team === 0 ? result.points : 0);
  match.scores[1].push(result.team === 1 ? result.points : 0);
  match.totals[0] += result.team === 0 ? result.points : 0;
  match.totals[1] += result.team === 1 ? result.points : 0;
  if (result.team !== null) match.hammer = 1 - result.team;
  const lastEnd = match.end >= ENDS;
  if (lastEnd && match.totals[0] !== match.totals[1]) {
    match.finished = true;
    match.winner = match.totals[0] > match.totals[1] ? 0 : 1;
  } else {
    match.end += 1; // a tie after the last end plays one more
    match.stones = [];
    match.thrown = [0, 0];
  }
  return result;
}

export function endLabel(match) {
  return match.end > ENDS ? "EXTRA END" : `END ${match.end} OF ${ENDS}`;
}
