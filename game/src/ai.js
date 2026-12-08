// Team AI: shape-shifting formations, pressing, support runs, goalkeeper play,
// and the foe's on-ball decisions (dribble, pass, shoot) scaled by difficulty.

import { PITCH, GOAL, clamp, dist } from './config.js';
import { teamPlayers, nearestOutfield } from './world.js';
import { passBall, shootBall, tackle, goalMouth } from './actions.js';

const attackDir = (team) => (team === 0 ? 1 : -1);

// Where a player wants to be when they are not on the ball: their home spot
// shifted toward the ball, pushed up when their team has it.
function shapeTarget(state, p) {
  const b = state.ball;
  const hasBall = b.owner && b.owner.team === p.team;
  const ballShiftX = (b.x - PITCH.cx) * (p.role === 'DF' ? 0.34 : 0.42);
  const ballShiftY = (b.y - PITCH.cy) * 0.30;
  const push = hasBall ? attackDir(p.team) * (p.role === 'FW' ? 90 : p.role === 'MF' ? 70 : 34) : 0;
  let x = p.home.x + ballShiftX + push;
  let y = p.home.y + ballShiftY;
  // Forwards stretch the line and drift to the far side for a switch.
  if (hasBall && p.role === 'FW' && b.owner !== p) {
    y += (p.home.y < PITCH.cy ? -1 : 1) * 26;
  }
  x = clamp(x, PITCH.x + 24, PITCH.right - 24);
  y = clamp(y, PITCH.y + 24, PITCH.bottom - 24);
  return { x, y };
}

function goalkeeperTarget(state, p) {
  const b = state.ball;
  const lineX = p.team === 0 ? PITCH.x + 26 : PITCH.right - 26;
  // A shot on its way: get to where it will cross the line.
  const towardMe = p.team === 0 ? b.vx < -120 : b.vx > 120;
  if (!b.owner && b.shot && towardMe && Math.abs(b.vx) > 1) {
    const t = (lineX - b.x) / b.vx;
    if (t > 0 && t < 1.2) {
      return { x: lineX, y: clamp(b.y + b.vy * t, GOAL.top - 10, GOAL.bottom + 10) };
    }
  }
  // Track the ball's angle, stepping out when it is close and loose.
  const threat = clamp(1 - dist(b.x, b.y, lineX, PITCH.cy) / 620, 0, 1);
  const out = 10 + threat * 52;
  const x = p.team === 0 ? lineX + out : lineX - out;
  // Stand on the bisector between ball and goal centre, narrowing the angle.
  const bisect = clamp(0.46 + threat * 0.36, 0, 0.86);
  const y = clamp(PITCH.cy + (b.y - PITCH.cy) * bisect, GOAL.top - 26, GOAL.bottom + 26);
  return { x, y };
}

// The foe carrier: dribble at goal, evade pressure, pass or shoot by range.
function foeCarrier(state, p, dt) {
  const diff = state.difficulty;
  const boost = state.foe.boost;
  const goal = goalMouth(1);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  p.decideT = (p.decideT ?? 0) - dt * diff.aiReact;

  const presser = nearestOutfield(state, 0, p.x, p.y);
  const pressD = presser ? dist(p.x, p.y, presser.x, presser.y) : 999;

  const shootRange = (295 * diff.aiShot + boost * 200) * (state.foe.counter ?? 1);
  if (dGoal < shootRange && Math.abs(p.y - PITCH.cy) < 300 && state.rng() < dt * 4) {
    const power = clamp(0.42 + dGoal / 760 + state.rng() * 0.22, 0.38, 0.9);
    const aimError = (state.rng() - 0.5) * (1.15 - diff.aiShot) * 130;
    const aimY = GOAL.top + 16 + state.rng() * (GOAL.mouth - 32) + aimError;
    shootBall(state, p, power, aimY);
    return;
  }
  if (p.decideT <= 0) {
    p.decideT = 0.45 + state.rng() * 0.5;
    // Team identity: Harbor circulate, Granite drive through contact, Velvet
    // play the early vertical ball and sprint onto it.
    const style = state.foe.style;
    const passWhenPressed = style === 'balanced' ? 0.92 : style === 'counter' ? 0.7 : 0.45;
    const throughChance = style === 'counter' ? 0.62 : 0.3;
    const recycleChance = style === 'balanced' ? 0.42 : style === 'counter' ? 0.3 : 0.12;
    if (pressD < 95 && state.rng() < passWhenPressed) {
      const aim = { x: -0.8, y: (state.rng() - 0.5) * 1.4 };
      if (passBall(state, p, aim, { through: state.rng() < throughChance })) return;
    }
    if (state.rng() < recycleChance) {
      const aim = { x: -1, y: (state.rng() - 0.5) * 1.8 };
      if (passBall(state, p, aim, { through: style === 'counter' && state.rng() < 0.5 })) return;
    }
  }
  // Dribble toward goal, veering away from the nearest presser.
  let tx = goal.x, ty = PITCH.cy + (p.y - PITCH.cy) * 0.45;
  if (presser && pressD < 130) {
    ty += (p.y < presser.y ? -1 : 1) * 130;
    tx -= 40;
  }
  p.target = { x: tx, y: clamp(ty, PITCH.y + 30, PITCH.bottom - 30) };
  p.wantSpeed = 0.88;
}

// Ember teammates when the human has the ball: make runs, offer angles.
function supportRun(state, p) {
  const b = state.ball;
  const base = shapeTarget(state, p);
  if (p.role === 'FW') {
    base.x = clamp(base.x + 130, PITCH.x + 30, PITCH.right - 60);
    base.y = clamp(PITCH.cy + (p.home.y < PITCH.cy ? -150 : 150) + (b.y - PITCH.cy) * 0.25,
      PITCH.y + 40, PITCH.bottom - 40);
  } else if (p.role === 'MF') {
    base.x = clamp(b.x - 90, PITCH.x + 40, PITCH.right - 40);
    base.y = clamp(PITCH.cy + (p.home.y < PITCH.cy ? -190 : 190), PITCH.y + 40, PITCH.bottom - 40);
  }
  p.target = base;
  p.wantSpeed = 0.85;
}

export function planTargets(state, dt) {
  const b = state.ball;
  const diff = state.difficulty;
  const ownerTeam = b.owner ? b.owner.team : -1;

  // Who presses: closest foe(s) to the ball when Ember have it, and vice versa.
  const pressers = new Set();
  if (ownerTeam === 0) {
    const foes = teamPlayers(state, 1).filter((p) => p.role !== 'GK')
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
    // Granite's physical style sends an extra presser; Harbor stay patient.
    const pressCount = diff.press + (state.foe.style === 'physical' ? 1 : 0);
    for (let i = 0; i < Math.min(pressCount, foes.length); i++) pressers.add(foes[i]);
  }

  for (const p of state.players) {
    p.wantSpeed = 0.72;
    if (p === state.controlled && state.phase === 'play') continue; // human drives
    if (p.role === 'GK') {
      p.target = goalkeeperTarget(state, p);
      p.wantSpeed = 1.18;
      continue;
    }
    if (b.owner === p) {
      if (p.team === 1) foeCarrier(state, p, dt);
      else { p.target = { x: p.x, y: p.y }; p.wantSpeed = 0; }
      continue;
    }
    // Chase a loose ball if you are your team's closest (or the intended receiver).
    if (!b.owner) {
      const closest = nearestOutfield(state, p.team, b.x, b.y);
      if (closest === p || b.intended === p) {
        const lead = 0.22;
        p.target = { x: clamp(b.x + b.vx * lead, PITCH.x + 12, PITCH.right - 12), y: clamp(b.y + b.vy * lead, PITCH.y + 12, PITCH.bottom - 12) };
        p.wantSpeed = 1;
        continue;
      }
    }
    if (pressers.has(p) && b.owner && b.owner.team === 0) {
      // Close down the carrier, aiming slightly goal-side. On Legend the second
      // presser instead screens the likeliest passing lane.
      const carrier = b.owner;
      const presserList = [...pressers];
      if (state.difficultyIdx === 2 && presserList[1] === p) {
        const outlet = nearestOutfield(state, 0, carrier.x, carrier.y, carrier);
        p.target = outlet
          ? { x: carrier.x + (outlet.x - carrier.x) * 0.42, y: carrier.y + (outlet.y - carrier.y) * 0.42 }
          : { x: carrier.x + 14, y: carrier.y };
        p.wantSpeed = 1;
        continue;
      }
      // Intercept the carrier's path rather than chasing their heels: aim at
      // where they will be, goal-side, so a straight sprint runs into a body.
      const lead = 0.34 + diff.aiReact * 0.22;
      p.target = {
        x: clamp(carrier.x + carrier.vx * lead + 16, PITCH.x + 12, PITCH.right - 12),
        y: clamp(carrier.y + carrier.vy * lead, PITCH.y + 12, PITCH.bottom - 12),
      };
      p.wantSpeed = 1.12;
      if (dist(p.x, p.y, carrier.x, carrier.y) < 52 && p.tackleCd <= 0
          && state.rng() < dt * 1.5 * diff.aiReact) {
        tackle(state, p);
      }
      continue;
    }
    if (p.team === 0 && ownerTeam === 0) { supportRun(state, p); continue; }
    p.target = shapeTarget(state, p);
    if (p.team === 0 && ownerTeam === 1 && p.role === 'DF') {
      p.target.x = Math.min(p.target.x, Math.max(PITCH.x + 60, b.x - 110));
      p.target.y = PITCH.cy + (p.target.y - PITCH.cy) * 0.8 + (b.y - PITCH.cy) * 0.2;
    }
    // Ember AI teammates press a little when the foe has it, but the human leads.
    if (p.team === 0 && ownerTeam === 1 && b.owner && b.owner.team === 1) {
      const defenders = teamPlayers(state, 0)
        .filter((q) => q.role !== 'GK' && q !== state.controlled)
        .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
      if (defenders[0] === p || defenders[1] === p) {
        p.target = { x: b.owner.x - 10, y: b.owner.y };
        p.wantSpeed = 0.98;
        if (dist(p.x, p.y, b.owner.x, b.owner.y) < 50 && p.tackleCd <= 0
            && state.rng() < dt * 0.95) {
          tackle(state, p);
        }
      }
    }
  }
}
