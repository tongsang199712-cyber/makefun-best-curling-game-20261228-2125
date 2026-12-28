// Aurora Ice — sheet geometry, stone physics constants, teams and shot weights.
// World units are metres along the sheet: x runs hack -> house, y across the sheet.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TEE_X = 26;            // centre of the house
export const HOUSE_R = 1.83;        // 12-foot ring radius
export const STONE_R = 0.21;        // slightly fat for readability from above
export const SHEET_HALF = 2.375;    // side lines at y = +/- this
export const HOG_X = TEE_X - 6.4;   // far hog line; a stone must fully cross it
export const BACK_X = TEE_X + 1.83; // back line; fully past it is out
export const HACK_X = 0;            // release point

export const FRICTION = 0.155;      // m/s^2 of pebble drag on a resting line
export const CURL = 0.0115;         // lateral acceleration scale from the turn
export const RESTITUTION = 0.93;    // stone-on-stone bounciness
export const SWEEP_FRICTION = 0.7;  // sweeping multiplies drag by this
export const SWEEP_CURL = 0.42;     // ... and straightens the curl to this
export const SLIDE_TIME_SCALE = 1.4; // a draw takes ~13 s of wall time, not 18

export const ENDS = 6;
export const STONES_PER_END = 8;
export const FREE_GUARD_STONES = 5; // guards are protected for the first five stones

export const TEAMS = [
  { id: 0, name: "EMBER", short: "EMB", handle: "#e8402f", handleDark: "#a82318", glow: "rgba(255,110,70,.55)", scarf: "#ff7a4d" },
  { id: 1, name: "GLACIER", short: "GLA", handle: "#1f8fe0", handleDark: "#0f5d96", glow: "rgba(80,190,255,.55)", scarf: "#57c8ff" },
];

// Named weights a skip calls, as release speeds in m/s. Draw weight stops on the tee.
export const WEIGHTS = [
  { name: "GUARD", speed: 2.52 },
  { name: "DRAW", speed: 2.84 },
  { name: "HACK", speed: 3.28 },
  { name: "CONTROL", speed: 3.95 },
  { name: "PEEL", speed: 5.3 },
];
export const MIN_SPEED = 1.9;
export const MAX_SPEED = 5.7;

export function weightName(speed) {
  let best = WEIGHTS[0];
  for (const w of WEIGHTS) if (Math.abs(w.speed - speed) < Math.abs(best.speed - speed)) best = w;
  return best.name;
}

// Where an untouched stone released at this speed comes to rest (for the weight marker).
export function restDistance(speed) {
  return (speed * speed) / (2 * FRICTION);
}

export const DIFFICULTIES = [
  { name: "CLUB", angleErr: 0.011, speedErr: 0.055, blurb: "a friendly rival skip" },
  { name: "PRO", angleErr: 0.006, speedErr: 0.03, blurb: "tournament sharp" },
  { name: "WORLD", angleErr: 0.0032, speedErr: 0.016, blurb: "barely misses" },
];
