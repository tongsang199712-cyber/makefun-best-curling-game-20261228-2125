// Rendering the midnight rink: aurora sky, pine ridge, lanterns, pebbled ice,
// the house, granite stones, sweepers and their glossy brush trail. All canvas,
// all generated — the game ships no image assets.

import {
  VIEW_W, VIEW_H, TEE_X, HOUSE_R, STONE_R, SHEET_HALF, HOG_X, BACK_X, TEAMS,
} from "./config.js";
import { distToButton } from "./physics.js";

export const PLAY_CY = 374; // screen y of the sheet centre line

export function makeCamera() {
  return { cx: 13.2, scale: 37, tx: 13.2, tScale: 37 };
}

export function setCameraTarget(cam, cx, scale) {
  cam.tx = cx;
  cam.tScale = scale;
}

export function updateCamera(cam, dt) {
  const k = 1 - Math.exp(-dt * 3.2);
  cam.cx += (cam.tx - cam.cx) * k;
  cam.scale += (cam.tScale - cam.scale) * k;
}

export function worldToScreen(cam, x, y) {
  return [VIEW_W / 2 + (x - cam.cx) * cam.scale, PLAY_CY + y * cam.scale];
}

export function screenToWorld(cam, sx, sy) {
  return [(sx - VIEW_W / 2) / cam.scale + cam.cx, (sy - PLAY_CY) / cam.scale];
}

// Deterministic speckle so granite and stars do not shimmer between frames.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawBackdrop(ctx, cam, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#07102a");
  sky.addColorStop(0.45, "#0c1c42");
  sky.addColorStop(1, "#12264f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars.
  ctx.fillStyle = "rgba(220,235,255,.8)";
  for (let i = 0; i < 130; i++) {
    const x = hash(i) * VIEW_W, y = hash(i + 500) * 300;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - y / 340);
    ctx.fillRect(x, y, hash(i + 9) > 0.85 ? 2 : 1.3, 1.3);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons: three translucent curtains waving over the far ridge.
  const ribbons = [
    { base: 58, amp: 26, hue: "64,255,190", alpha: 0.30, speed: 0.22 },
    { base: 92, amp: 34, hue: "90,200,255", alpha: 0.22, speed: 0.16 },
    { base: 34, amp: 18, hue: "190,120,255", alpha: 0.18, speed: 0.27 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const r of ribbons) {
    ctx.beginPath();
    for (let x = -20; x <= VIEW_W + 20; x += 16) {
      const y = r.base + Math.sin(x * 0.006 + time * r.speed) * r.amp
        + Math.sin(x * 0.017 - time * r.speed * 1.7) * r.amp * 0.35;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = VIEW_W + 20; x >= -20; x -= 16) {
      const y = r.base + 74 + Math.sin(x * 0.006 + time * r.speed + 0.6) * r.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, r.base - 30, 0, r.base + 110);
    g.addColorStop(0, `rgba(${r.hue},0)`);
    g.addColorStop(0.35, `rgba(${r.hue},${r.alpha})`);
    g.addColorStop(1, `rgba(${r.hue},0)`);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();

  drawPineRidge(ctx, cam, -1, time);
  drawPineRidge(ctx, cam, 1, time);

  // Snow field around the sheet.
  const snow = ctx.createLinearGradient(0, 120, 0, VIEW_H);
  snow.addColorStop(0, "rgba(38,62,110,.0)");
  snow.addColorStop(0.35, "rgba(52,82,138,.38)");
  snow.addColorStop(1, "rgba(30,52,96,.9)");
  ctx.fillStyle = snow;
  ctx.fillRect(0, 120, VIEW_W, VIEW_H - 120);
}

// A row of spruce silhouettes anchored in world space so the camera slides past them.
function drawPineRidge(ctx, cam, side, time) {
  for (let i = -2; i < 26; i++) {
    const wx = i * 2.3 + hash(i * 3 + side) * 1.1;
    const wy = side * (4.6 + hash(i * 7 + side) * 2.6);
    const [sx, sy] = worldToScreen(cam, wx, wy);
    const h = cam.scale * (1.5 + hash(i * 11 + side) * 1.5);
    if (sx < -90 || sx > VIEW_W + 90 || sy < 60 || sy > VIEW_H - 40) continue;
    const sway = Math.sin(time * 0.5 + i) * 1.2;
    ctx.fillStyle = side < 0 ? "#0a1a33" : "#0d2140";
    for (let tier = 0; tier < 3; tier++) {
      const w = h * (0.52 - tier * 0.13);
      const ty = sy - tier * h * 0.3;
      ctx.beginPath();
      ctx.moveTo(sx - w / 2, ty);
      ctx.lineTo(sx + sway * (tier + 1) * 0.4, ty - h * 0.46);
      ctx.lineTo(sx + w / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(sx - 2, sy - 4, 4, 8);
    // Snow dusting on the top tier.
    ctx.fillStyle = "rgba(200,225,255,.35)";
    ctx.beginPath();
    ctx.moveTo(sx - h * 0.09, sy - h * 0.98);
    ctx.lineTo(sx + sway * 1.2, sy - h * 1.36);
    ctx.lineTo(sx + h * 0.09, sy - h * 0.98);
    ctx.closePath();
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSheet(ctx, cam, time) {
  const [x0, y0] = worldToScreen(cam, -2.6, -SHEET_HALF - 0.32);
  const [x1, y1] = worldToScreen(cam, 29.9, SHEET_HALF + 0.32);
  // Wooden boards and the snow bank they sit in.
  ctx.fillStyle = "#5a4030";
  roundRect(ctx, x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12, 14);
  ctx.fill();
  ctx.fillStyle = "#6e4f39";
  roundRect(ctx, x0 - 6, y0 - 6, x1 - x0 + 12, 7, 4);
  ctx.fill();
  roundRect(ctx, x0 - 6, y1 - 1, x1 - x0 + 12, 7, 4);
  ctx.fill();

  const ice = ctx.createLinearGradient(0, y0, 0, y1);
  ice.addColorStop(0, "#cfe6f7");
  ice.addColorStop(0.5, "#eef7ff");
  ice.addColorStop(1, "#c3ddf2");
  ctx.fillStyle = ice;
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.clip();
  // Pebbled ice speckle and long skate-polish streaks.
  ctx.fillStyle = "rgba(120,170,215,.20)";
  const step = Math.max(9, cam.scale * 0.34);
  for (let gx = Math.floor(x0 / step) * step; gx < x1; gx += step) {
    for (let gy = Math.floor(y0 / step) * step; gy < y1; gy += step) {
      const jx = hash(gx * 0.37 + gy) * step * 0.7;
      const jy = hash(gy * 0.41 + gx) * step * 0.7;
      ctx.fillRect(gx + jx, gy + jy, 1.6, 1.6);
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const yy = y0 + hash(i * 13) * (y1 - y0);
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, yy + 6, x0 + (x1 - x0) * 0.7, yy - 6, x1, yy + 3);
    ctx.stroke();
  }
  // Aurora reflected in the polished ice.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const ry = y0 + (y1 - y0) * (0.22 + i * 0.26) + Math.sin(time * 0.4 + i * 2) * 4;
    const rg = ctx.createLinearGradient(x0, ry - 16, x0, ry + 16);
    const hue = ["64,255,190", "90,200,255", "190,120,255"][i];
    rg.addColorStop(0, `rgba(${hue},0)`);
    rg.addColorStop(0.5, `rgba(${hue},.10)`);
    rg.addColorStop(1, `rgba(${hue},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x0, ry - 16, x1 - x0, 32);
  }
  ctx.restore();
  drawHouseAndLines(ctx, cam);
  ctx.restore();

  drawLanterns(ctx, cam, time);
}

function drawHouseAndLines(ctx, cam) {
  const s = cam.scale;
  const [teeSx, teeSy] = worldToScreen(cam, TEE_X, 0);
  const line = (wx, color, width, dash = []) => {
    const [lx] = worldToScreen(cam, wx, 0);
    const [, top] = worldToScreen(cam, wx, -SHEET_HALF);
    const [, bot] = worldToScreen(cam, wx, SHEET_HALF);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(lx, top); ctx.lineTo(lx, bot); ctx.stroke();
    ctx.setLineDash([]);
  };
  // Centre line and side lines.
  const [cx0, cy0] = worldToScreen(cam, -2.6, 0);
  const [cx1] = worldToScreen(cam, 29.9, 0);
  ctx.strokeStyle = "rgba(70,120,180,.45)";
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx1, cy0); ctx.stroke();
  for (const side of [-1, 1]) {
    const [, ly] = worldToScreen(cam, 0, side * SHEET_HALF);
    ctx.strokeStyle = "rgba(40,90,150,.65)";
    ctx.beginPath(); ctx.moveTo(cx0, ly); ctx.lineTo(cx1, ly); ctx.stroke();
  }
  line(HOG_X, "#d23b2e", Math.max(2, s * 0.09));        // far hog line
  line(TEE_X - 19.6, "#d23b2e", Math.max(2, s * 0.09)); // near hog line
  line(TEE_X, "rgba(40,90,150,.55)", Math.max(1, s * 0.04));
  line(BACK_X, "rgba(40,90,150,.55)", Math.max(1, s * 0.04));

  // The house: 12-foot blue, 8-foot white, 4-foot red, button.
  const rings = [
    [HOUSE_R, "#2b6cb0"],
    [HOUSE_R * 0.667, "#f4f9ff"],
    [HOUSE_R * 0.333, "#d23b2e"],
    [0.15, "#f4f9ff"],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(teeSx, teeSy, r * s, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,50,90,.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(teeSx, teeSy, Math.max(2, 0.035 * s), 0, Math.PI * 2);
  ctx.fillStyle = "#173a5e";
  ctx.fill();
  // Hack footholds at the delivery end.
  const [hx, hy] = worldToScreen(cam, 0, 0);
  ctx.fillStyle = "#33506e";
  for (const side of [-1, 1]) {
    roundRect(ctx, hx - s * 0.3, hy + side * s * 0.16 - s * 0.05, s * 0.6, s * 0.1, 3);
    ctx.fill();
  }
}

// Lantern posts along both boards, with a warm pool of light on the snow.
function drawLanterns(ctx, cam, time) {
  for (let i = 0; i <= 8; i++) {
    const wx = -1.5 + i * 3.9;
    for (const side of [-1, 1]) {
      const [sx, sy] = worldToScreen(cam, wx, side * (SHEET_HALF + 0.85));
      if (sx < -40 || sx > VIEW_W + 40 || sy < 84 || sy > VIEW_H - 66) continue;
      const flicker = 0.85 + 0.15 * Math.sin(time * 7 + i * 2.4 + side);
      const glow = ctx.createRadialGradient(sx, sy - cam.scale * 0.32, 2, sx, sy - cam.scale * 0.32, cam.scale * 1.15);
      glow.addColorStop(0, `rgba(255,196,110,${0.4 * flicker})`);
      glow.addColorStop(1, "rgba(255,196,110,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy - cam.scale * 0.32, cam.scale * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2c2118";
      ctx.lineWidth = Math.max(2, cam.scale * 0.05);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - cam.scale * 0.42);
      ctx.stroke();
      ctx.fillStyle = "#ffca7a";
      roundRect(ctx, sx - cam.scale * 0.09, sy - cam.scale * 0.52, cam.scale * 0.18, cam.scale * 0.22, 3);
      ctx.fill();
      ctx.strokeStyle = "#2c2118";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

export function drawStone(ctx, cam, stone, time, opts = {}) {
  const [sx, sy] = worldToScreen(cam, stone.x, stone.y);
  const r = STONE_R * cam.scale;
  if (sx < -60 || sx > VIEW_W + 60) return;
  const team = TEAMS[stone.team];
  // Shadow and team-coloured under-glow so ownership reads at a glance.
  ctx.beginPath();
  ctx.ellipse(sx + r * 0.16, sy + r * 0.3, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,45,80,.30)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.14, 0, Math.PI * 2);
  ctx.fillStyle = team.glow;
  ctx.globalAlpha = opts.dim ? 0.25 : 0.5;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Granite body.
  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.15, sx, sy, r);
  body.addColorStop(0, "#aebdd0");
  body.addColorStop(0.55, "#7e93ab");
  body.addColorStop(1, "#54687f");
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(25,45,70,.55)";
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.stroke();
  // Speckles turning with the stone.
  ctx.fillStyle = "rgba(230,240,250,.5)";
  for (let i = 0; i < 9; i++) {
    const a = stone.angle + hash(stone.id * 31 + i) * Math.PI * 2;
    const d = r * (0.35 + hash(stone.id * 17 + i) * 0.5);
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, Math.max(0.8, r * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  // Running band, then the handle: coloured collar, stem and grip, rotated by the turn.
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(240,248,255,.35)";
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(stone.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  roundRect(ctx, -r * 0.13, -r * 0.62, r * 0.26, r * 0.5, r * 0.12);
  ctx.fill();
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.34, -r * 0.78, r * 0.68, r * 0.24, r * 0.12);
  ctx.fill();
  ctx.restore();
  if (opts.shot) {
    const pulse = 1 + 0.1 * Math.sin(time * 4);
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.45 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,214,90,.95)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (opts.counting) {
    ctx.fillStyle = "#ffd65a";
    ctx.font = `700 ${Math.max(11, r * 0.85)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("★", sx, sy - r * 1.35);
  }
}

// One sweeper, seen from above-ish: coat, hat, scarf, and a broom working the ice.
export function drawSweeper(ctx, cam, x, y, team, phase, effort, facing = 1) {
  const [sx, sy] = worldToScreen(cam, x, y);
  const s = cam.scale * 0.8;
  const bob = Math.sin(phase * 9) * s * 0.03 * (0.4 + effort);
  const t = TEAMS[team];
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.scale(facing, 1);
  // Skating legs.
  ctx.strokeStyle = "#22314a";
  ctx.lineWidth = Math.max(2.5, s * 0.09);
  ctx.lineCap = "round";
  const stride = Math.sin(phase * 7) * s * 0.16;
  ctx.beginPath(); ctx.moveTo(-s * 0.05, s * 0.22); ctx.lineTo(-s * 0.28 - stride, s * 0.52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.08, s * 0.22); ctx.lineTo(-s * 0.1 + stride, s * 0.54); ctx.stroke();
  // Coat.
  const coat = ctx.createLinearGradient(0, -s * 0.4, 0, s * 0.3);
  coat.addColorStop(0, t.handle);
  coat.addColorStop(1, t.handleDark);
  ctx.fillStyle = coat;
  roundRect(ctx, -s * 0.21, -s * 0.38, s * 0.44, s * 0.66, s * 0.18);
  ctx.fill();
  ctx.strokeStyle = "rgba(10,25,45,.4)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // Scarf trailing behind.
  ctx.strokeStyle = t.scarf;
  ctx.lineWidth = Math.max(2.5, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, -s * 0.34);
  ctx.quadraticCurveTo(-s * 0.5, -s * 0.3 + Math.sin(phase * 6) * s * 0.07, -s * 0.72, -s * 0.16);
  ctx.stroke();
  // Head and bobble hat.
  ctx.beginPath();
  ctx.arc(s * 0.02, -s * 0.52, s * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = "#f2c49b";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.02, -s * 0.58, s * 0.175, Math.PI, Math.PI * 2);
  ctx.fillStyle = t.handleDark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.02, -s * 0.76, s * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Broom: shaft from hands to a brush head scrubbing ahead of the stone.
  const scrub = Math.sin(phase * (10 + effort * 14)) * s * (0.1 + effort * 0.22);
  const bx = s * 0.62, by = s * 0.34 + scrub;
  ctx.strokeStyle = "#8a6844";
  ctx.lineWidth = Math.max(2, s * 0.055);
  ctx.beginPath(); ctx.moveTo(s * 0.14, -s * 0.1); ctx.lineTo(bx, by); ctx.stroke();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(0.5 + scrub * 0.01);
  ctx.fillStyle = "#e8b13c";
  roundRect(ctx, -s * 0.05, -s * 0.2, s * 0.1, s * 0.4, s * 0.04);
  ctx.fill();
  ctx.fillStyle = "rgba(255,240,200,.8)";
  for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.02, -s * 0.18 + i * s * 0.1, s * 0.09, 1.6);
  ctx.restore();
  ctx.restore();
  return [sx + facing * s * 0.62, sy + bob + s * 0.34 + Math.sin(phase * (10 + effort * 14)) * s * (0.1 + effort * 0.22)];
}

// The glossy trail the brushes leave: bright streaks that fade as the ice refreezes.
export function drawBrushTrail(ctx, cam, trail, time) {
  for (const p of trail) {
    const age = time - p.t;
    if (age > 2.6) continue;
    const [sx, sy] = worldToScreen(cam, p.x, p.y);
    const alpha = Math.max(0, 0.85 * (1 - age / 2.6)) * p.strength;
    const r = cam.scale * (0.22 + age * 0.12);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(255,252,230,${alpha})`);
    g.addColorStop(1, "rgba(255,252,230,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.5, r * 0.62, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSparkles(ctx, cam, particles, time) {
  for (const p of particles) {
    const age = time - p.t;
    if (age > p.life) continue;
    const [sx, sy] = worldToScreen(cam, p.x + p.vx * age, p.y + p.vy * age - age * age * 0.6);
    const alpha = 1 - age / p.life;
    ctx.fillStyle = `rgba(255,246,210,${alpha})`;
    const r = 1 + p.size * alpha;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 2);
    ctx.lineTo(sx + r * 0.6, sy);
    ctx.lineTo(sx, sy + r * 2);
    ctx.lineTo(sx - r * 0.6, sy);
    ctx.closePath();
    ctx.fill();
  }
}

// Aim line, ghost curl path and the skip's broom at the target point.
export function drawAim(ctx, cam, aim, ghostPath, team, time) {
  const [hx, hy] = worldToScreen(cam, 0, 0);
  const [tx, ty] = worldToScreen(cam, aim.targetX, aim.targetY);
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  // Ghost path: where the stone will actually curl at the chosen weight.
  for (let i = 0; i < ghostPath.length; i += 2) {
    const [gx, gy] = worldToScreen(cam, ghostPath[i].x, ghostPath[i].y);
    const fade = 1 - i / ghostPath.length;
    ctx.beginPath();
    ctx.arc(gx, gy, 2 + fade * 2.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,214,90,${0.25 + fade * 0.6})`;
    ctx.fill();
  }
  if (ghostPath.length) {
    const last = ghostPath[ghostPath.length - 1];
    const [lx, ly] = worldToScreen(cam, last.x, last.y);
    ctx.beginPath();
    ctx.arc(lx, ly, STONE_R * cam.scale, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,214,90,.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Skip's broom planted on the target.
  ctx.strokeStyle = TEAMS[team].handle;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx, ty + 4); ctx.stroke();
  ctx.fillStyle = "#e8b13c";
  roundRect(ctx, tx - 4, ty + 2, 8, 13, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tx, ty, 9 + Math.sin(time * 4) * 1.6, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function shotStoneId(stones) {
  let best = null, bestD = Infinity;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    if (d <= HOUSE_R + STONE_R && d < bestD) { bestD = d; best = s.id; }
  }
  return best;
}

export { roundRect };
