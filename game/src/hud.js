// Heads-up display: the scoreboard in the sport's own spirit — ends across the top,
// hammer marked, stones remaining as pips — plus title, end and trophy overlays.

import { VIEW_W, VIEW_H, TEAMS, ENDS, STONES_PER_END, WEIGHTS, MIN_SPEED, MAX_SPEED, weightName } from "./config.js";
import { endLabel, stonesLeft } from "./rules.js";
import { roundRect } from "./render.js";

const INK = "#eaf3ff";
const DIM = "#9db8dd";
const PANEL = "rgba(8,18,40,.82)";

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(150,200,255,.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// A little hammer glyph, drawn rather than typed, so it renders everywhere.
function drawHammer(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#c98d4e";
  roundRect(ctx, -2, -2, 4, 17, 2);
  ctx.fill();
  ctx.fillStyle = "#d7e5f5";
  roundRect(ctx, -9, -9, 18, 8, 2);
  ctx.fill();
  ctx.restore();
}

export function drawTopBar(ctx, game) {
  const { match } = game;
  panel(ctx, 14, 12, VIEW_W - 28, 74, 14);
  text(ctx, "AURORA ICE", 34, 38, 27, INK, "left", 800);
  text(ctx, "MIDNIGHT CURLING CLUB", 35, 64, 11.5, DIM, "left", 600);

  // End and hammer pills, centre.
  const pillY = 26, pillH = 46;
  panel(ctx, 452, pillY, 150, pillH, 10);
  text(ctx, endLabel(match), 527, pillY + 16, 15, INK, "center", 800);
  text(ctx, match.end > ENDS ? "tied — one more" : `of ${ENDS} ends`, 527, pillY + 34, 11, DIM, "center", 600);
  panel(ctx, 614, pillY, 196, pillH, 10);
  drawHammer(ctx, 642, pillY + 22, 1.05);
  text(ctx, "HAMMER", 660, pillY + 15, 11, DIM, "left", 700);
  text(ctx, TEAMS[match.hammer].name, 660, pillY + 34, 16, TEAMS[match.hammer].scarf, "left", 800);

  drawScoreboard(ctx, match, 836, 20, 408, 58);
}

// The classic curling scoreboard: one column per end, totals at the right.
export function drawScoreboard(ctx, match, x, y, w, h) {
  const cols = Math.max(ENDS, match.scores[0].length);
  const labelW = 58, totalW = 52;
  const colW = (w - labelW - totalW) / cols;
  const rowH = h / 3;
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = "rgba(16,34,66,.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(150,200,255,.35)";
  ctx.stroke();
  ctx.clip();
  // Header row.
  ctx.fillStyle = "rgba(70,120,190,.35)";
  ctx.fillRect(x, y, w, rowH);
  text(ctx, "END", x + labelW / 2, y + rowH / 2, 10.5, DIM, "center", 700);
  for (let e = 0; e < cols; e++) {
    const cx = x + labelW + colW * (e + 0.5);
    const current = e === match.end - 1 && !match.finished;
    if (current) {
      ctx.fillStyle = "rgba(255,214,90,.22)";
      ctx.fillRect(x + labelW + colW * e, y, colW, h);
    }
    text(ctx, String(e + 1), cx, y + rowH / 2, 11.5, current ? "#ffd65a" : DIM, "center", 700);
  }
  text(ctx, "TOT", x + w - totalW / 2, y + rowH / 2, 10.5, DIM, "center", 700);
  for (let team = 0; team < 2; team++) {
    const ry = y + rowH * (team + 1.5);
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath();
    ctx.arc(x + 14, ry, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, TEAMS[team].short, x + 26, ry, 12, INK, "left", 800);
    for (let e = 0; e < cols; e++) {
      const v = match.scores[team][e];
      const cx = x + labelW + colW * (e + 0.5);
      text(ctx, v === undefined ? "·" : String(v), cx, ry, 13, v > 0 ? "#ffd65a" : DIM, "center", 800);
    }
    text(ctx, String(match.totals[team]), x + w - totalW / 2, ry, 16, INK, "center", 800);
  }
  ctx.strokeStyle = "rgba(150,200,255,.18)";
  for (let e = 0; e <= cols; e++) {
    const lx = x + labelW + colW * e;
    ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(lx, y + h); ctx.stroke();
  }
  ctx.restore();
}

function drawPips(ctx, match, team, x, y, alignRight) {
  const left = stonesLeft(match, team);
  text(ctx, TEAMS[team].name, alignRight ? x : x, y - 15, 12, TEAMS[team].scarf, alignRight ? "right" : "left", 800);
  for (let i = 0; i < STONES_PER_END; i++) {
    const px = alignRight ? x - i * 21 - 8 : x + i * 21 + 8;
    ctx.beginPath();
    ctx.arc(px, y + 6, 7.5, 0, Math.PI * 2);
    if (i < left) {
      ctx.fillStyle = TEAMS[team].handle;
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.fillRect(px - 4.5, y + 3.4, 9, 3);
    } else {
      ctx.strokeStyle = "rgba(157,184,221,.4)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

export function drawBottomBar(ctx, game, time) {
  const { match, phase } = game;
  panel(ctx, 14, VIEW_H - 84, VIEW_W - 28, 70, 14);
  drawPips(ctx, match, 0, 36, VIEW_H - 52, false);
  drawPips(ctx, match, 1, VIEW_W - 36, VIEW_H - 52, true);

  if (phase === "aim" || phase === "charge") drawWeightMeter(ctx, game);
  else if (phase === "slide") drawSweepMeter(ctx, game, time);
  else text(ctx, game.hint, VIEW_W / 2, VIEW_H - 49, 16.5, INK, "center", 650);
}

// Weight meter with the skip's named calls marked along it.
function drawWeightMeter(ctx, game) {
  const x = 400, w = 480, y = VIEW_H - 56;
  const spin = game.aim.spin > 0 ? "IN-TURN ⟳" : "OUT-TURN ⟲";
  text(ctx, `WEIGHT — ${weightName(game.aim.speed)}   ·   ${spin} (Q/E)   ·   hold to charge, release to deliver`, VIEW_W / 2, y - 15, 13, "#ffd65a", "center", 800);
  ctx.fillStyle = "rgba(70,110,170,.45)";
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  const frac = (game.aim.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#57c8ff");
  grad.addColorStop(0.55, "#ffd65a");
  grad.addColorStop(1, "#ff7a4d");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(10, w * frac), 13, 6);
  ctx.fill();
  for (const call of WEIGHTS) {
    const tx = x + ((call.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)) * w;
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.fillRect(tx - 1, y - 3, 2, 19);
    text(ctx, call.name, tx, y + 26, 10, DIM, "center", 700);
  }
}

function drawSweepMeter(ctx, game, time) {
  const x = 440, w = 400, y = VIEW_H - 62;
  const mine = game.deliveredTeam === 0;
  const label = mine
    ? (game.sweep > 0.12 ? "SWEEPING — line holding, stone carrying!" : "SCRUB THE MOUSE or HOLD S TO SWEEP")
    : "GLACIER'S STONE — hold SHIFT to fast-forward";
  text(ctx, label, VIEW_W / 2, y - 16, 14.5, mine && game.sweep > 0.12 ? "#ffd65a" : INK, "center", 800);
  ctx.fillStyle = "rgba(70,110,170,.45)";
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = "#ffd65a";
  roundRect(ctx, x, y, Math.max(6, w * game.sweep), 12, 6);
  ctx.fill();
  text(ctx, "sweeping cuts drag and straightens the curl", VIEW_W / 2, y + 26, 11.5, DIM, "center", 600);
  void time;
}

// Centre-screen announcement that fades ("EMBER SCORES 2", "FREE-GUARD FOUL").
export function drawBanner(ctx, game, time) {
  if (!game.banner || time > game.banner.until) return;
  const left = game.banner.until - time;
  const alpha = Math.min(1, left / 0.5, (game.banner.until - game.banner.at) - left > 0.25 ? 1 : left);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = Math.max(360, game.banner.text.length * 21);
  panel(ctx, VIEW_W / 2 - w / 2, 118, w, 62, 14);
  text(ctx, game.banner.text, VIEW_W / 2, 140, 27, game.banner.color || INK, "center", 800);
  if (game.banner.sub) text(ctx, game.banner.sub, VIEW_W / 2, 164, 13.5, DIM, "center", 600);
  ctx.restore();
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = "rgba(4,10,26,.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 96, 700, 500, 20);
  text(ctx, "AURORA ICE", VIEW_W / 2, 168, 64, INK, "center", 800);
  text(ctx, "M I D N I G H T   C U R L I N G   C L U B", VIEW_W / 2, 212, 15, "#7fe7c4", "center", 700);
  text(ctx, "Six ends under the northern lights. You skip EMBER; the Glacier skip answers.", VIEW_W / 2, 248, 16, DIM, "center", 600);
  text(ctx, "Last stone — the hammer — is yours to lose. Guards are protected early;", VIEW_W / 2, 272, 16, DIM, "center", 600);
  text(ctx, "draw, freeze, or peel them out once the free-guard zone opens.", VIEW_W / 2, 296, 16, DIM, "center", 600);

  text(ctx, "RIVAL SKIP", VIEW_W / 2, 338, 12, DIM, "center", 700);
  game.titleButtons = [];
  const labels = ["CLUB", "PRO", "WORLD"];
  labels.forEach((label, i) => {
    const bx = VIEW_W / 2 - 240 + i * 166, by = 356, bw = 148, bh = 46;
    const active = game.difficultyIndex === i;
    ctx.fillStyle = active ? "rgba(255,214,90,.9)" : "rgba(40,70,120,.8)";
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    text(ctx, label, bx + bw / 2, by + bh / 2, 17, active ? "#173a5e" : INK, "center", 800);
    game.titleButtons.push({ x: bx, y: by, w: bw, h: bh, index: i });
  });

  const pulse = 0.75 + 0.25 * Math.sin(time * 3);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, "CLICK OR PRESS ENTER TO PLAY", VIEW_W / 2, 448, 20, "#ffd65a", "center", 800);
  ctx.restore();
  text(ctx, "Mouse aims · hold to charge weight · Q/E sets the turn · scrub or hold S to sweep", VIEW_W / 2, 492, 14.5, DIM, "center", 600);
  text(ctx, "Arrows fine-aim · SHIFT fast-forwards · M mutes · R restarts the match", VIEW_W / 2, 518, 14.5, DIM, "center", 600);
  text(ctx, "EMBER throws second — you hold the hammer in end 1", VIEW_W / 2, 552, 14, TEAMS[0].scarf, "center", 700);
}

export function drawEndSummary(ctx, game) {
  const { match, lastEnd } = game;
  ctx.fillStyle = "rgba(4,10,26,.42)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 360, 138, 560, 348, 20);
  const headline = lastEnd.team === null
    ? "BLANK END"
    : `${TEAMS[lastEnd.team].name} SCORES ${lastEnd.points}`;
  text(ctx, headline, VIEW_W / 2, 212, 40, lastEnd.team === null ? INK : TEAMS[lastEnd.team].scarf, "center", 800);
  text(ctx, lastEnd.team === null
    ? "No stone counted — the hammer stays put."
    : `The hammer passes to ${TEAMS[match.hammer].name}.`,
    VIEW_W / 2, 252, 16, DIM, "center", 600);
  drawScoreboard(ctx, match, 400, 286, 480, 92);
  text(ctx, `EMBER ${match.totals[0]} — ${match.totals[1]} GLACIER`, VIEW_W / 2, 428, 22, INK, "center", 800);
  text(ctx, "Click or press Enter for the next end", VIEW_W / 2, 478, 15, "#ffd65a", "center", 700);
}

export function drawGameOver(ctx, game, time) {
  const { match } = game;
  ctx.fillStyle = "rgba(4,10,26,.5)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 300, 120, 680, 440, 20);
  const won = match.winner === 0;
  text(ctx, won ? "🏆  EMBER TAKES THE NIGHT" : "GLACIER TAKES THE NIGHT",
    VIEW_W / 2, 196, 38, TEAMS[match.winner].scarf, "center", 800);
  text(ctx, won ? "The aurora applauds. The club trophy is yours." : "The ice was honest; the skip was sharper. Run it back.",
    VIEW_W / 2, 240, 16, DIM, "center", 600);
  drawScoreboard(ctx, match, 390, 278, 500, 96);
  text(ctx, `FINAL — EMBER ${match.totals[0]} : ${match.totals[1]} GLACIER`, VIEW_W / 2, 428, 24, INK, "center", 800);
  const pulse = 0.75 + 0.25 * Math.sin(time * 3);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, "CLICK OR PRESS ENTER FOR A REMATCH", VIEW_W / 2, 486, 18, "#ffd65a", "center", 800);
  ctx.restore();
}
