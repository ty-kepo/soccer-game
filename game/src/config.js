// Golden Boot Stadium — shared constants for the night-match game.
// The pitch is drawn horizontally: GOLD attacks right, CRIMSON attacks left.

export const W = 1280;
export const H = 720;

export const PITCH = { x: 96, y: 118, w: 1088, h: 514 };
export const GOAL = { mouth: 118, depth: 30 };
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

export const MATCH_SECONDS = 90; // 90 real seconds shown as a 90-minute clock

export const TEAMS = {
  gold: {
    id: 'gold', name: 'GOLD', long: 'Golden Boot FC', dir: 1,
    shirt: '#ffd23f', shirtDark: '#e0a800', shorts: '#123a5c', skin: '#f2c79b',
    goalX: PITCH.x + PITCH.w, ownGoalX: PITCH.x,
  },
  crimson: {
    id: 'crimson', name: 'CRIM', long: 'Crimson Rovers', dir: -1,
    shirt: '#e63950', shirtDark: '#b51f35', shorts: '#2b1230', skin: '#c98a5e',
    goalX: PITCH.x, ownGoalX: PITCH.x + PITCH.w,
  },
};

export const DIFFICULTY = {
  amateur: {
    label: 'Amateur', aiSpeed: 0.8, aiTackle: 0.35, gkReact: 0.6, gkSpeed: 185,
    shootSkill: 0.55, keeperLearn: 0.35, tell: 1.0, press: 1,
  },
  pro: {
    label: 'Professional', aiSpeed: 0.97, aiTackle: 0.55, gkReact: 0.82, gkSpeed: 235,
    shootSkill: 0.74, keeperLearn: 0.6, tell: 0.65, press: 2,
  },
  legend: {
    label: 'Legend', aiSpeed: 1.12, aiTackle: 0.72, gkReact: 0.97, gkSpeed: 285,
    shootSkill: 0.88, keeperLearn: 0.85, tell: 0.35, press: 2,
  },
};

// Formation anchors as fractions of pitch width/height, mirrored per team.
// role order: GK, DF, MF, MF, FW
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.32 },
  { role: 'MF', fx: 0.42, fy: 0.62 },
  { role: 'MF', fx: 0.42, fy: 0.22 },
  { role: 'FW', fx: 0.62, fy: 0.5 },
];

export const PLAYER_R = 13;
export const BALL_R = 8;

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Deterministic RNG so screenshot presets and tests are reproducible.
export function makeRng(seed = 1234567) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function fmtClock(elapsed) {
  // One real second reads as one match minute: 90 seconds -> 90:00.
  const total = Math.floor(clamp(elapsed, 0, MATCH_SECONDS) * 60);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
