// Aurora Ice — Midnight Curling Club. Match flow and the frame loop: title, aiming,
// charging the weight, the slide with sweeping, settling, scoring, and the AI skip's
// turn. Rendering lives in render.js/hud.js, physics in physics.js, rules in rules.js.

import {
  VIEW_W, VIEW_H, TEE_X, STONE_R, MIN_SPEED, MAX_SPEED, DIFFICULTIES, TEAMS,
  SLIDE_TIME_SCALE, weightName,
} from "./config.js";
import {
  makeStone, cloneStones, stepStones, anyMoving, settleOutOfPlay, speedOf,
} from "./physics.js";
import { newMatch, teamToThrow, snapshot, applyFreeGuardRule, scoreEnd, bankEnd } from "./rules.js";
import { chooseShot, solveAngle, aiWantsSweep } from "./ai.js";
import { createInput } from "./input.js";
import {
  makeCamera, setCameraTarget, updateCamera, screenToWorld, worldToScreen,
  drawBackdrop, drawSheet, drawStone, drawSweeper, drawBrushTrail, drawSparkles,
  drawAim, shotStoneId, roundRect,
} from "./render.js";
import { drawTopBar, drawBottomBar, drawBanner, drawTitle, drawEndSummary, drawGameOver } from "./hud.js";
import * as audio from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
document.getElementById("fallback").remove();
const input = createInput(canvas);

// Seeded rng so screenshot scenes are identical every load; normal play reseeds.
const params = new URLSearchParams(location.search);
let rngState = (Number(params.get("seed")) || 20261229) >>> 0;
function rng() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const game = {
  screen: "title", // title | playing | endSummary | gameOver
  phase: "aim", // aim | charge | aiThink | slide | settle | endPause
  match: newMatch(),
  difficultyIndex: 1,
  aim: { targetX: TEE_X, targetY: 0, speed: 2.84, spin: 1, angle: 0 },
  chargeDir: 1,
  delivered: null,
  deliveredTeam: 0,
  beforeShot: null,
  sweep: 0,
  trail: [],
  particles: [],
  banner: null,
  hint: "",
  lastEnd: null,
  phaseAt: 0,
  aiShot: null,
  titleButtons: [],
  countingIds: [],
  sweeperPos: null,
  ghostKey: "",
  ghostPath: [],
};
const cam = makeCamera();
let time = 0;
let prevMouseDown = false;
let swishAt = 0;

function banner(text, sub, color, seconds = 2.6) {
  game.banner = { text, sub, color, at: time, until: time + seconds };
}

function startMatch() {
  game.match = newMatch();
  game.screen = "playing";
  game.trail = [];
  game.particles = [];
  beginTurn();
  banner("END 1 — EMBER HAS THE HAMMER", "Glacier throws first. Draw, guard, and plan the end.", TEAMS[0].scarf, 3);
}

function beginTurn() {
  const team = teamToThrow(game.match);
  game.countingIds = [];
  if (team === null) return;
  game.deliveredTeam = team;
  if (team === 0) {
    game.phase = "aim";
    game.aim.speed = 2.84;
    game.hint = "Aim with the mouse — hold to charge the weight, release to deliver";
  } else {
    game.phase = "aiThink";
    game.phaseAt = time;
    game.aiShot = chooseShot(game.match, 1, DIFFICULTIES[game.difficultyIndex], rng);
    game.hint = `Glacier's skip is calling a ${game.aiShot.kind}…`;
  }
}

function deliver(team, angle, speed, spin) {
  const stone = makeStone(team, 0, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  game.beforeShot = snapshot(game.match);
  game.match.stones.push(stone);
  game.match.thrown[team] += 1;
  game.delivered = stone;
  game.deliveredTeam = team;
  game.phase = "slide";
  game.sweeperPos = null;
  audio.releaseSound();
  return stone;
}

function playerDeliver() {
  const angle = solveAngle(game.aim.targetX, game.aim.targetY, game.aim.speed, game.aim.spin);
  deliver(0, angle, game.aim.speed, game.aim.spin);
}

function finishSlide() {
  const { match, delivered } = game;
  const hogged = settleOutOfPlay(match.stones, delivered);
  const foul = delivered ? applyFreeGuardRule(match, game.beforeShot, delivered) : false;
  if (foul) {
    banner("FREE-GUARD FOUL", "Protected guard removed — sheet restored, stone burned.", "#ffd65a", 3.2);
    audio.blankTone();
  } else if (hogged === "hog") {
    banner("HOGGED!", "The stone never crossed the far hog line and is removed.", "#ffd65a", 2.8);
    audio.blankTone();
  }
  game.delivered = null;
  game.sweep = 0;
  if (teamToThrow(match) === null) {
    game.phase = "endPause";
    game.phaseAt = time;
    const result = scoreEnd(match.stones);
    game.countingIds = result.shotStones;
    setCameraTarget(cam, 25.3, 92);
  } else {
    game.phase = "settle";
    game.phaseAt = time;
  }
}

function bankAndShow() {
  const stonesOnSheet = game.match.stones;
  game.lastEnd = bankEnd(game.match);
  game.match.stones = stonesOnSheet; // keep the sheet visible behind the summary
  if (game.lastEnd.team !== null) audio.scoreChime(game.lastEnd.points);
  else audio.blankTone();
  game.screen = game.match.finished ? "gameOver" : "endSummary";
}

function continueAfterEnd() {
  game.match.stones = [];
  game.match.thrown = [0, 0];
  game.countingIds = [];
  game.screen = "playing";
  beginTurn();
  const hammerTeam = TEAMS[game.match.hammer];
  banner(
    game.match.end > 6 ? "EXTRA END" : `END ${game.match.end}`,
    `${hammerTeam.name} holds the hammer and throws last.`,
    hammerTeam.scarf, 2.6,
  );
}

// Ghost path for the aim display: simulate the delivery, stop at first contact.
function ghostPath() {
  const key = [game.aim.targetX.toFixed(2), game.aim.targetY.toFixed(2),
    game.aim.speed.toFixed(2), game.aim.spin, game.match.stones.length].join("|");
  if (key === game.ghostKey) return game.ghostPath;
  game.ghostKey = key;
  const angle = solveAngle(game.aim.targetX, game.aim.targetY, game.aim.speed, game.aim.spin);
  game.aim.angle = angle;
  const sim = cloneStones(game.match.stones);
  const stone = makeStone(0, 0, 0);
  stone.vx = Math.cos(angle) * game.aim.speed;
  stone.vy = Math.sin(angle) * game.aim.speed;
  stone.spin = game.aim.spin;
  stone.moving = true;
  stone.delivered = true;
  sim.push(stone);
  const path = [];
  const dt = 1 / 120;
  for (let t = 0; t < 30 && stone.moving; t += dt) {
    stepStones(sim, dt, 0, null);
    if (path.length === 0 || Math.hypot(stone.x - path[path.length - 1].x, stone.y - path[path.length - 1].y) > 0.55) {
      path.push({ x: stone.x, y: stone.y });
    }
    if (stone.touched) break;
  }
  path.push({ x: stone.x, y: stone.y });
  game.ghostPath = path;
  return path;
}

function updateAim(dt) {
  const [wx, wy] = screenToWorld(cam, input.mouseX, input.mouseY);
  if (input.mouseX > 60 && input.mouseY > 100 && input.mouseY < VIEW_H - 90) {
    game.aim.targetX = Math.max(6, Math.min(29.2, wx));
    game.aim.targetY = Math.max(-2.3, Math.min(2.3, wy));
  }
  const fine = 1.6 * dt;
  if (input.keys.has("ArrowLeft")) game.aim.targetY -= fine * 0.35;
  if (input.keys.has("ArrowRight")) game.aim.targetY += fine * 0.35;
  if (input.keys.has("ArrowUp")) game.aim.targetX = Math.min(29.2, game.aim.targetX + fine);
  if (input.keys.has("ArrowDown")) game.aim.targetX = Math.max(6, game.aim.targetX - fine);
  if (input.pressed.has("KeyQ")) game.aim.spin = 1;
  if (input.pressed.has("KeyE")) game.aim.spin = -1;

  const charging = input.mouseDown || input.keys.has("Space");
  if (charging && game.phase === "aim" && !prevMouseDown) {
    game.phase = "charge";
    game.aim.speed = 2.15;
    game.chargeDir = 1;
  }
  if (game.phase === "charge") {
    game.aim.speed += game.chargeDir * dt * (MAX_SPEED - MIN_SPEED) / 1.5;
    if (game.aim.speed >= MAX_SPEED) { game.aim.speed = MAX_SPEED; game.chargeDir = -1; }
    if (game.aim.speed <= MIN_SPEED) { game.aim.speed = MIN_SPEED; game.chargeDir = 1; }
    if (!charging) playerDeliver();
  }
}

function updateSlide(dt) {
  const stone = game.delivered;
  const fast = input.keys.has("ShiftLeft") || input.keys.has("ShiftRight");
  const scale = SLIDE_TIME_SCALE * (fast ? 2.6 : 1);
  game.sweep = game.deliveredTeam === 0
    ? input.sweepStrength()
    : aiWantsSweep(stone);
  if (game.sweep > 0.25 && time - swishAt > 0.34) {
    swishAt = time;
    audio.swish();
  }
  const steps = Math.max(1, Math.round(dt * scale * 240));
  const sub = (dt * scale) / steps;
  for (let i = 0; i < steps; i++) {
    stepStones(game.match.stones, sub, game.sweep, (a, b, impact) => {
      audio.clack(impact);
      for (let p = 0; p < 7; p++) {
        game.particles.push({
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
          vx: (rng() - 0.5) * 1.4, vy: (rng() - 0.5) * 1.4,
          t: time, life: 0.5 + rng() * 0.4, size: 1.6,
        });
      }
    });
  }
  // Sweepers ride beside the stone; their brushes lay the glossy trail.
  if (stone && !stone.out && stone.moving && !stone.touched) {
    game.sweeperPos = { x: stone.x + 0.1, y: stone.y };
    if (game.sweep > 0.08) {
      for (const side of [-1, 1]) {
        game.trail.push({
          x: stone.x + 0.62, y: stone.y + side * 0.95,
          t: time, strength: game.sweep, angle: Math.atan2(stone.vy, stone.vx),
        });
        if (rng() > 0.55) {
          game.particles.push({
            x: stone.x + 0.62, y: stone.y + side * 0.95,
            vx: -0.4 - rng() * 0.5, vy: side * (0.2 + rng() * 0.4),
            t: time, life: 0.45 + rng() * 0.35, size: 1.2,
          });
        }
      }
    }
  }
  game.trail = game.trail.filter((p) => time - p.t < 2.7);
  game.particles = game.particles.filter((p) => time - p.t < p.life);
  audio.setRumble(stone && stone.moving ? speedOf(stone) : 0, game.sweep);

  if (stone) {
    if (stone.x > 20.2) setCameraTarget(cam, 25.3, 92);
    else setCameraTarget(cam, Math.max(8.5, Math.min(21, stone.x + 2.2)), 54);
  }
  if (!anyMoving(game.match.stones)) finishSlide();
}

function update(dt) {
  if (input.pressed.has("KeyM")) {
    banner(audio.toggleMute() ? "SOUND OFF" : "SOUND ON", "", INK(), 1.2);
  }
  if (input.pressed.has("KeyR") && game.screen !== "title") {
    game.screen = "title";
    game.match = newMatch();
  }
  const confirm = input.clicked || input.pressed.has("Enter") || input.pressed.has("Space");

  if (game.screen === "title") {
    setCameraTarget(cam, 13.2 + Math.sin(time * 0.16) * 1.6, 37);
    if (input.clicked) {
      const hit = game.titleButtons.find((b) =>
        input.clicked.x >= b.x && input.clicked.x <= b.x + b.w &&
        input.clicked.y >= b.y && input.clicked.y <= b.y + b.h);
      if (hit) {
        game.difficultyIndex = hit.index;
        audio.initAudio();
        audio.uiClick();
      } else {
        audio.initAudio();
        startMatch();
      }
    } else if (input.pressed.has("Enter")) {
      audio.initAudio();
      startMatch();
    }
    return;
  }
  if (game.screen === "endSummary") {
    if (confirm) continueAfterEnd();
    return;
  }
  if (game.screen === "gameOver") {
    if (confirm) { game.screen = "title"; game.match = newMatch(); }
    return;
  }

  switch (game.phase) {
    case "aim":
    case "charge":
      setCameraTarget(cam, 13.8, 40);
      updateAim(dt);
      break;
    case "aiThink":
      setCameraTarget(cam, 13.8, 40);
      if (time - game.phaseAt > 1.15) {
        const s = game.aiShot;
        deliver(1, s.angle, s.speed, s.spin);
        banner(`GLACIER CALLS ${s.kind.toUpperCase()}`, `${weightName(s.speed)} weight`, TEAMS[1].scarf, 1.6);
      }
      break;
    case "slide":
      updateSlide(dt);
      break;
    case "settle":
      audio.setRumble(0, 0);
      if (time - game.phaseAt > 0.85) beginTurn();
      break;
    case "endPause":
      audio.setRumble(0, 0);
      if (time - game.phaseAt > 2.0) bankAndShow();
      break;
  }
}

function INK() { return "#eaf3ff"; }

// Live house-cam inset while aiming or sliding, so the far end is always readable.
function drawHouseInset() {
  if (game.screen !== "playing") return;
  if (!["aim", "charge", "aiThink", "slide"].includes(game.phase)) return;
  if (cam.scale > 80) return; // already looking at the house
  const w = 272, h = 196, x = VIEW_W - w - 26, y = VIEW_H - h - 104;
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();
  ctx.fillStyle = "#0c1c42";
  ctx.fillRect(x, y, w, h);
  const insetCam = { cx: 25.2, scale: 62 };
  ctx.translate(x + w / 2 - VIEW_W / 2, y + h / 2 - 374);
  drawSheet(ctx, insetCam, time);
  drawBrushTrail(ctx, insetCam, game.trail, time);
  const shotId = shotStoneId(game.match.stones);
  for (const s of game.match.stones) {
    if (!s.out) drawStone(ctx, insetCam, s, time, { shot: s.id === shotId });
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(150,200,255,.5)";
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = "rgba(8,18,40,.85)";
  roundRect(ctx, x + 10, y + 10, 96, 24, 7);
  ctx.fill();
  ctx.fillStyle = "#ffd65a";
  ctx.font = "800 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("● HOUSE CAM", x + 58, y + 23);
}

function draw() {
  drawBackdrop(ctx, cam, time);
  drawSheet(ctx, cam, time);
  drawBrushTrail(ctx, cam, game.trail, time);

  const shotId = shotStoneId(game.match.stones);
  const sorted = [...game.match.stones].sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    if (s.out) continue;
    drawStone(ctx, cam, s, time, {
      shot: s.id === shotId && game.phase !== "slide",
      counting: game.countingIds.includes(s.id),
    });
  }

  // The stone about to be delivered waits in the hack; the deliverer crouches behind it.
  if (game.screen === "playing" && (game.phase === "aim" || game.phase === "charge")) {
    const waiting = { id: 9999, team: 0, x: 0, y: 0, angle: game.aim.spin * 0.5 };
    drawStone(ctx, cam, waiting, time);
    drawAim(ctx, cam, game.aim, ghostPath(), 0, time);
  }
  if (game.screen === "playing" && game.phase === "aiThink" && game.aiShot) {
    const waiting = { id: 9998, team: 1, x: 0, y: 0, angle: -0.4 };
    drawStone(ctx, cam, waiting, time);
    drawAim(ctx, cam, { targetX: game.aiShot.target.x, targetY: game.aiShot.target.y }, [], 1, time);
  }

  // Sweepers beside the sliding stone.
  if (game.phase === "slide" && game.sweeperPos && game.delivered && !game.delivered.touched) {
    const effort = game.sweep;
    for (const side of [-1, 1]) {
      drawSweeper(ctx, cam, game.sweeperPos.x, game.sweeperPos.y + side * 0.84,
        game.deliveredTeam, time + side * 0.37, effort);
    }
  }
  drawSparkles(ctx, cam, game.particles, time);
  drawHouseInset();

  drawTopBar(ctx, game);
  if (game.screen !== "title") drawBottomBar(ctx, game, time);
  drawBanner(ctx, game, time);
  if (game.screen === "title") drawTitle(ctx, game, time);
  if (game.screen === "endSummary") drawEndSummary(ctx, game);
  if (game.screen === "gameOver") drawGameOver(ctx, game, time);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  if (params.get("shot")) {
    // Screenshot scenes hold their pose; only the aurora and sweepers keep moving.
    for (const p of game.trail) p.t += dt;
  } else {
    update(dt);
  }
  updateCamera(cam, dt);
  draw();
  prevMouseDown = input.mouseDown || input.keys.has("Space");
  input.endFrame(dt);
  requestAnimationFrame(frame);
}

// ---- Staged scenes for screenshots: real match states, posed mid-action. ----
function place(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  game.match.stones.push(s);
  return s;
}

function stageScene(name) {
  game.screen = "playing";
  const m = game.match;
  if (name === "cover" || name === "score") {
    m.end = 4;
    m.hammer = 0;
    m.scores = [[2, 0, 1], [0, 2, 0]];
    m.totals = [3, 2];
    m.thrown = [6, 7];
    place(1, TEE_X - 0.28, 0.34, 0.7);       // Glacier shot stone, top of button
    place(0, TEE_X + 0.52, -0.42, 2.1);
    place(0, TEE_X - 0.95, -0.72, 1.2);
    place(1, TEE_X + 0.15, 1.18, 2.8);
    place(0, TEE_X - 1.72, 0.28, 0.2);       // Ember guard at house edge
    place(1, TEE_X - 3.1, -0.12, 1.9);       // centre guard
    place(0, TEE_X + 1.32, 0.72, 2.4);
    place(1, TEE_X - 1.35, 1.25, 0.9);
    if (name === "cover") {
      const stone = place(0, TEE_X - 2.35, 0.62, 0.4);
      stone.vx = 0.85; stone.vy = 0.1; stone.spin = 1;
      stone.moving = true; stone.delivered = true;
      game.delivered = stone;
      game.deliveredTeam = 0;
      game.phase = "slide";
      game.sweep = 0.95;
      game.sweeperPos = { x: stone.x + 0.1, y: stone.y };
      for (let i = 0; i < 26; i++) {
        for (const side of [-1, 1]) {
          game.trail.push({
            x: stone.x - i * 0.16, y: stone.y + side * 0.95 + Math.sin(i * 0.8) * 0.05,
            t: -i * 0.07, strength: 0.95, angle: 0,
          });
        }
      }
      cam.cx = cam.tx = 25.3; cam.scale = cam.tScale = 92;
    } else {
      m.thrown = [8, 8];
      game.lastEnd = { team: 0, points: 2, shotStones: [] };
      m.scores = [[2, 0, 1, 2], [0, 2, 0, 0]];
      m.totals = [5, 2];
      m.hammer = 1;
      game.screen = "endSummary";
      game.phase = "settle";
      cam.cx = cam.tx = 25.3; cam.scale = cam.tScale = 92;
    }
  } else if (name === "sweep") {
    m.end = 3;
    m.hammer = 1;
    m.scores = [[1, 0], [0, 2]];
    m.totals = [1, 2];
    m.thrown = [4, 4];
    place(1, TEE_X - 0.4, 0.3, 0.8);
    place(0, TEE_X + 0.6, -0.5, 2.2);
    place(0, TEE_X - 3.4, 0.05, 1.4);        // centre guard to curl around
    place(1, TEE_X - 1.5, -1.05, 2.9);
    const stone = place(0, 13.8, -0.85, 0.3);
    stone.vx = 2.05; stone.vy = 0.22; stone.spin = 1;
    stone.moving = true; stone.delivered = true;
    game.delivered = stone;
    game.deliveredTeam = 0;
    game.phase = "slide";
    game.sweep = 0.95;
    game.sweeperPos = { x: stone.x + 0.1, y: stone.y };
    for (let i = 0; i < 30; i++) {
      for (const side of [-1, 1]) {
        game.trail.push({
          x: stone.x - i * 0.17, y: stone.y + side * 0.95 - i * 0.008 + Math.sin(i * 0.9) * 0.05,
          t: -i * 0.07, strength: 0.95, angle: 0.1,
        });
      }
    }
    cam.cx = cam.tx = 15.6; cam.scale = cam.tScale = 54;
  } else if (name === "aim") {
    m.end = 2;
    m.hammer = 0;
    m.scores = [[0], [2]];
    m.totals = [0, 2];
    m.thrown = [5, 6];
    place(1, TEE_X - 0.35, 0.25, 0.8);
    place(0, TEE_X + 0.7, -0.6, 2.2);
    place(1, TEE_X - 3.2, -0.1, 1.4);
    place(0, TEE_X - 1.4, 1.0, 2.9);
    place(1, TEE_X + 1.1, 0.9, 0.5);
    game.phase = "charge";
    game.aim = { targetX: TEE_X - 0.15, targetY: -0.32, speed: 3.28, spin: 1, angle: 0 };
    cam.cx = cam.tx = 13.8; cam.scale = cam.tScale = 40;
  }
}

const shot = params.get("shot");
if (shot) stageScene(shot);
requestAnimationFrame(frame);

// Handle for automated play-testing.
window.__aurora = { game, cam, startMatch, deliver, playerDeliver, beginTurn };
