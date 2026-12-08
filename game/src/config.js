// Cinderline Soccer — shared constants: pitch geometry, kits, difficulty, cup rounds.

export const VIEW = { w: 1280, h: 720 };

// The pitch in canvas pixels. Ember attack left-to-right in the first period.
export const PITCH = { x: 96, y: 128, w: 1088, h: 512 };
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;
export const GOAL = { mouth: 132, depth: 34 };
GOAL.top = PITCH.cy - GOAL.mouth / 2;
GOAL.bottom = PITCH.cy + GOAL.mouth / 2;

export const PLAYER_R = 13;
export const BALL_R = 8;

export const TEAMS = [
  {
    name: 'Cinderline FC', short: 'CIN',
    shirt: '#f2542d', shirtDark: '#c73e1d', trim: '#ffd166',
    shorts: '#232946', skin: ['#f2c29b', '#c68642', '#8d5524', '#ffdbac'],
    hair: ['#2b2118', '#4a2c14', '#111111', '#7a4a21'],
  },
  {
    name: 'Harbor Tide', short: 'TID',
    shirt: '#0e7c86', shirtDark: '#0a5c64', trim: '#e8fbff',
    shorts: '#f4f6f8', skin: ['#ffdbac', '#e0ac69', '#8d5524', '#f2c29b'],
    hair: ['#111111', '#3a2a1a', '#5c3a21', '#222222'],
  },
];

// Cup opponents get sharper each round; kits change so a run feels like a journey.
export const CUP_ROUNDS = [
  { label: 'Quarter-final', foe: 'Harbor Tide', short: 'TID', shirt: '#0e7c86', shirtDark: '#0a5c64', trim: '#e8fbff', shorts: '#f4f6f8', boost: 0, style: 'balanced', tackleCd: 1, counter: 1 },
  { label: 'Semi-final', foe: 'Granite Rovers', short: 'GRN', shirt: '#5b5f97', shirtDark: '#43466e', trim: '#ffc8dd', shorts: '#1d1e2c', boost: 0.06, style: 'physical', tackleCd: 0.62, counter: 0.94 },
  { label: 'The Final', foe: 'Velvet Comets', short: 'VEL', shirt: '#7b2d8b', shirtDark: '#5c1f68', trim: '#ffe45e', shorts: '#14101f', boost: 0.12, style: 'counter', tackleCd: 0.9, counter: 1.14 },
];

export const DIFFICULTY = [
  { id: 'rookie', label: 'Rookie', aiSpeed: 0.82, aiReact: 0.55, aiShot: 0.55, gk: 0.70, press: 1 },
  { id: 'pro', label: 'Pro', aiSpeed: 0.96, aiReact: 0.8, aiShot: 0.8, gk: 0.92, press: 2 },
  { id: 'legend', label: 'Legend', aiSpeed: 1.08, aiReact: 1.05, aiShot: 1.0, gk: 1.10, press: 2 },
];

export const DURATIONS = [
  { label: '2 min', seconds: 120 },
  { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 },
];

// 7-a-side formation, fractions of the pitch from a team's own goal.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.50, num: 1 },
  { role: 'DF', fx: 0.20, fy: 0.28, num: 4 },
  { role: 'DF', fx: 0.20, fy: 0.72, num: 5 },
  { role: 'MF', fx: 0.42, fy: 0.32, num: 8 },
  { role: 'MF', fx: 0.42, fy: 0.68, num: 10 },
  { role: 'FW', fx: 0.66, fy: 0.38, num: 9 },
  { role: 'FW', fx: 0.66, fy: 0.62, num: 11 },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Small seeded RNG so screenshot scenes and kick-offs are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
