// Match state: players, ball, clock, score, stats, and kick-off resets.

import { PITCH, FORMATION, TEAMS, CUP_ROUNDS, DIFFICULTY, DURATIONS, makeRng } from './config.js';

export function homeSpot(team, slot) {
  const fx = team === 0 ? slot.fx : 1 - slot.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + slot.fy * PITCH.h };
}

export function createMatch({ difficulty = 1, duration = 1, cupRound = 0, seed = 7 } = {}) {
  const foe = CUP_ROUNDS[cupRound];
  const kits = [
    TEAMS[0],
    { ...TEAMS[1], name: foe.foe, short: foe.short, shirt: foe.shirt, shirtDark: foe.shirtDark, trim: foe.trim, shorts: foe.shorts },
  ];
  const rng = makeRng(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((slot, i) => {
      const home = homeSpot(team, slot);
      players.push({
        team, slot: i, role: slot.role, num: slot.num,
        home, x: home.x, y: home.y, vx: 0, vy: 0,
        dir: team === 0 ? 0 : Math.PI,
        runPhase: rng() * Math.PI * 2,
        stamina: 1, tackleCd: 0, kickCd: 0, dive: 0, diveDir: 0,
        target: { ...home }, speedMul: 0.94 + rng() * 0.12,
        skin: kits[team].skin[i % kits[team].skin.length],
        hair: kits[team].hair[i % kits[team].hair.length],
        celebrate: 0,
      });
    });
  }
  const state = {
    phase: 'title', // title | kickoff | play | goal | paused | fulltime | restart
    phaseT: 0,
    difficulty: DIFFICULTY[difficulty],
    difficultyIdx: difficulty,
    durationIdx: duration,
    matchSeconds: DURATIONS[duration].seconds,
    cupRound, foe, kits,
    players,
    ball: { x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, spin: 0, intended: null, shot: false },
    controlled: players[5],
    score: [0, 0],
    clock: 0, // real seconds played; displayed as a 90-minute clock
    goldenGoal: false,
    banner: '', bannerSub: '', bannerT: 0,
    particles: [],
    shake: 0,
    hitStop: 0,
    ember: 0,
    overloadT: 0,
    charge: 0, charging: false,
    stats: [
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, possession: 0 },
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, possession: 0 },
    ],
    lastScorer: null,
    rng,
    time: 0,
    message: '',
    messageT: 0,
  };
  resetKickoff(state, 0);
  return state;
}

export function teamPlayers(state, team) {
  return state.players.filter((p) => p.team === team);
}

export function resetKickoff(state, kickTeam) {
  for (const p of state.players) {
    p.x = p.home.x; p.y = p.home.y;
    p.vx = 0; p.vy = 0;
    p.dir = p.team === 0 ? 0 : Math.PI;
    p.dive = 0; p.tackleCd = 0; p.kickCd = 0; p.celebrate = 0;
  }
  const b = state.ball;
  b.x = PITCH.cx; b.y = PITCH.cy; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  b.shot = false; b.intended = null;
  // A forward of the kicking team stands over the ball.
  const taker = teamPlayers(state, kickTeam).find((p) => p.role === 'FW');
  taker.x = PITCH.cx + (kickTeam === 0 ? -22 : 22);
  taker.y = PITCH.cy;
  b.owner = taker;
  b.lastTouch = kickTeam;
  state.controlled = nearestOutfield(state, 0, b.x, b.y);
  state.charge = 0; state.charging = false;
}

export function nearestOutfield(state, team, x, y, exclude = null) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK' || p === exclude) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function showBanner(state, text, sub = '', seconds = 2.2) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerT = seconds;
}

export function showMessage(state, text, seconds = 2.4) {
  state.message = text;
  state.messageT = seconds;
}

// Display clock: the chosen match length maps onto 90 minutes.
export function clockLabel(state) {
  const frac = state.clock / state.matchSeconds;
  const totalSec = Math.floor(frac * 90 * 60);
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function burst(state, x, y, colors, count = 90, power = 1, gravity = 340) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = (60 + state.rng() * 320) * power;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 140 * power,
      life: 0.9 + state.rng() * 1.4,
      age: 0,
      size: 3 + state.rng() * 5,
      color: colors[Math.floor(state.rng() * colors.length)],
      rot: state.rng() * Math.PI,
      vr: (state.rng() - 0.5) * 14,
      gravity,
    });
  }
}

export function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.age += dt;
    pt.vy += pt.gravity * dt;
    pt.vx *= 1 - 1.6 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vr * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);
}
