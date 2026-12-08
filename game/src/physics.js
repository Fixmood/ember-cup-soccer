// Movement and ball physics: dribbling, loose balls, goalkeeper saves, posts,
// goals, and out-of-bounds restarts (throw-in, corner, goal kick).

import { PITCH, GOAL, PLAYER_R, clamp, dist } from './config.js';
import { nearestOutfield, showBanner, burst } from './world.js';
import { passBall } from './actions.js';
import { planTargets } from './ai.js';
import { sfx, setExcitement } from './audio.js';

const BASE_SPEED = 242;

function movePlayer(state, p, dt, human) {
  let desiredX = 0, desiredY = 0, maxSpeed = BASE_SPEED * p.speedMul;
  const isHuman = p === state.controlled && state.phase === 'play';
  if (isHuman) {
    const sprinting = human.sprint && p.stamina > 0.04 && (human.move.x || human.move.y);
    maxSpeed *= sprinting ? 1.30 : 1.0;
    if (state.overloadT > 0) maxSpeed *= 1.12;
    if (state.ball.owner === p) maxSpeed *= sprinting ? 0.98 : 0.92;
    desiredX = human.move.x * maxSpeed;
    desiredY = human.move.y * maxSpeed;
    p.stamina = clamp(p.stamina + (sprinting ? -0.34 : 0.16) * dt, 0, 1);
    p.sprinting = sprinting;
  } else {
    if (p.team === 1) {
      maxSpeed *= state.difficulty.aiSpeed + state.foe.boost;
      if (state.ball.owner === p) maxSpeed *= state.foe.counter ?? 1;
    }
    if (state.ball.owner === p) maxSpeed *= 0.95;
    const dx = p.target.x - p.x, dy = p.target.y - p.y;
    const d = Math.hypot(dx, dy);
    const arrive = clamp(d / 46, 0, 1);
    const sp = maxSpeed * (p.wantSpeed ?? 0.7) * arrive;
    if (d > 2) { desiredX = (dx / d) * sp; desiredY = (dy / d) * sp; }
    p.stamina = clamp(p.stamina + 0.1 * dt, 0, 1);
    p.sprinting = (p.wantSpeed ?? 0) > 0.95 && d > 60;
  }
  const accel = 1 - Math.exp(-9 * dt);
  p.vx += (desiredX - p.vx) * accel;
  p.vy += (desiredY - p.vy) * accel;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 24) {
    p.dir = Math.atan2(p.vy, p.vx);
    p.runPhase += dt * speed * 0.055;
  }
  p.x = clamp(p.x, PITCH.x - 10, PITCH.right + 10);
  p.y = clamp(p.y, PITCH.y - 10, PITCH.bottom + 10);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.dive = Math.max(0, (p.dive || 0) - dt * 2.2);
}

function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], c = ps[j];
      const dx = c.x - a.x, dy = c.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 3;
      if (d > 0.01 && d < min) {
        const push = ((min - d) / 2) * 0.7;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        c.x += ux * push; c.y += uy * push;
      }
    }
  }
}

function captureBall(state, p) {
  const b = state.ball;
  b.owner = p;
  b.lastTouch = p.team;
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  b.shot = false; b.intended = null;
  p.holdT = 0;
  if (p.team === 0 && p.role !== 'GK') state.controlled = p;
}

function goalkeeperPlay(state, dt) {
  const b = state.ball;
  for (const gk of state.players) {
    if (gk.role !== 'GK') continue;
    gk.saveCd = Math.max(0, (gk.saveCd || 0) - dt);
    if (b.owner === gk) {
      gk.holdT = (gk.holdT || 0) + dt;
      if (gk.holdT > 0.9) {
        passBall(state, gk, { x: gk.team === 0 ? 1 : -1, y: (state.rng() - 0.5) * 1.2 });
        sfx.kick(0.5);
      }
      continue;
    }
    if (b.owner || gk.saveCd > 0) continue;
    const speed = Math.hypot(b.vx, b.vy);
    const d = dist(gk.x, gk.y, b.x, b.y);
    const reach = b.shot ? 54 : 32;
    if (d < reach && b.z < 42) {
      const skill = gk.team === 1 ? state.difficulty.gk + state.foe.boost : 0.95;
      const saveChance = clamp(skill - Math.max(0, speed - 780) / 1600, 0.25, 0.97);
      gk.dive = 1;
      gk.diveDir = b.y < gk.y ? -1 : 1;
      if (state.rng() < saveChance) {
        gk.saveCd = 0.8;
        if (b.shot) {
          state.stats[b.shooter.team].onTarget++;
          if (b.shooter.team === 0) state.ember = clamp(state.ember + 15, 0, 100);
        }
        if (speed < 640) {
          captureBall(state, gk);
          showBanner(state, 'SAVED!', `${state.kits[gk.team].name} keeper holds it`, 1.4);
        } else {
          // Parried away from goal, into the danger zone or out wide.
          const away = gk.team === 0 ? 1 : -1;
          b.vx = away * (260 + state.rng() * 220);
          b.vy = (b.y < PITCH.cy ? -1 : 1) * (200 + state.rng() * 260);
          b.shot = false; b.intended = null; b.lastTouch = gk.team;
          showBanner(state, 'PARRIED!', 'What a stop from the keeper', 1.4);
        }
        state.hitStop = Math.max(state.hitStop, 0.09);
        burst(state, b.x, b.y, ['#ffffff', '#ffd166', '#a8dadc'], 22, 0.7, 200);
        sfx.save();
        setExcitement(0.85);
        return;
      }
      gk.saveCd = 0.5; // beaten this time; the ball may still go wide
    }
  }
}

function setupRestart(state, kind, team, x, y) {
  const b = state.ball;
  b.x = clamp(x, PITCH.x + 14, PITCH.right - 14);
  b.y = clamp(y, PITCH.y + 14, PITCH.bottom - 14);
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.shot = false; b.intended = null;
  const taker = kind === 'goalkick'
    ? state.players.find((p) => p.team === team && p.role === 'GK')
    : nearestOutfield(state, team, b.x, b.y);
  taker.x = b.x + (team === 0 ? -20 : 20) * (kind === 'corner' ? (team === 0 ? -0.4 : 0.4) : 1);
  taker.y = b.y;
  taker.vx = 0; taker.vy = 0;
  // Opponents back off so the restart is playable.
  for (const p of state.players) {
    if (p.team === team) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < 96 && d > 0.01) {
      p.x = b.x + ((p.x - b.x) / d) * 96;
      p.y = b.y + ((p.y - b.y) / d) * 96;
    }
  }
  captureBall(state, taker);
  if (team === 0 && taker.role !== 'GK') state.controlled = taker;
  const label = { throwin: 'Throw-in', corner: 'Corner kick', goalkick: 'Goal kick' }[kind];
  showBanner(state, label, `${state.kits[team].name} ball`, 1.5);
  sfx.whistle(1);
  return 'restart';
}

function ballOutOfPlay(state) {
  const b = state.ball;
  // Goals first.
  const inMouth = b.y > GOAL.top && b.y < GOAL.bottom;
  if (b.x > PITCH.right + 4 && inMouth && b.z < 46) return goalScored(state, 0);
  if (b.x < PITCH.x - 4 && inMouth && b.z < 46) return goalScored(state, 1);

  if (b.y < PITCH.y - 4 || b.y > PITCH.bottom + 4) {
    const team = 1 - b.lastTouch;
    return setupRestart(state, 'throwin', team, b.x, b.y < PITCH.cy ? PITCH.y + 10 : PITCH.bottom - 10);
  }
  if (b.x < PITCH.x - 4 || b.x > PITCH.right + 4) {
    const defending = b.x < PITCH.cx ? 0 : 1;
    const attacking = 1 - defending;
    if (b.lastTouch === attacking) {
      const gx = defending === 0 ? PITCH.x + 70 : PITCH.right - 70;
      return setupRestart(state, 'goalkick', defending, gx, PITCH.cy);
    }
    const cx = attacking === 0 ? PITCH.right - 16 : PITCH.x + 16;
    const cy = b.y < PITCH.cy ? PITCH.y + 16 : PITCH.bottom - 16;
    return setupRestart(state, 'corner', attacking, cx, cy);
  }
  return null;
}

function goalScored(state, team) {
  const b = state.ball;
  state.score[team]++;
  if (team === 0) state.ember = clamp(state.ember + 25, 0, 100);
  if (b.shooter && b.shooter.team === team) state.stats[team].onTarget++;
  state.lastScorer = b.shooter || null;
  b.vx *= 0.25; b.vy *= 0.25; // nestle in the net
  b.x = clamp(b.x, PITCH.x - GOAL.depth + 8, PITCH.right + GOAL.depth - 8);
  for (const p of state.players) if (p.team === team) p.celebrate = 1;
  burst(state, b.x, b.y, [state.kits[team].shirt, state.kits[team].trim, '#ffffff', '#ffd166'], 130, 1.15);
  state.shake = team === 0 ? 9 : 5;
  state.hitStop = Math.max(state.hitStop, 0.12);
  sfx.goal();
  setExcitement(1);
  return team === 0 ? 'goal-ember' : 'goal-foe';
}

function postCollision(state) {
  const b = state.ball;
  const posts = [
    { x: PITCH.x, y: GOAL.top }, { x: PITCH.x, y: GOAL.bottom },
    { x: PITCH.right, y: GOAL.top }, { x: PITCH.right, y: GOAL.bottom },
  ];
  for (const post of posts) {
    const d = dist(b.x, b.y, post.x, post.y);
    if (d < 13 && b.z < 48) {
      const nx = (b.x - post.x) / (d || 1), ny = (b.y - post.y) / (d || 1);
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx = (b.vx - 2 * dot * nx) * 0.72;
        b.vy = (b.vy - 2 * dot * ny) * 0.72;
        b.x = post.x + nx * 14;
        b.y = post.y + ny * 14;
        if (b.shot) { sfx.post(); sfx.ooh(); showBanner(state, 'OFF THE POST!', 'So close', 1.5); }
        b.shot = false;
      }
    }
  }
}

function stepBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const p = b.owner;
    const ahead = p.sprinting ? 30 : 21;
    const tx = p.x + Math.cos(p.dir) * ahead;
    const ty = p.y + Math.sin(p.dir) * ahead;
    const k = 1 - Math.exp(-16 * dt);
    b.x += (tx - b.x) * k;
    b.y += (ty - b.y) * k;
    b.vx = p.vx; b.vy = p.vy;
    b.z = 0; b.vz = 0;
    b.spin += Math.hypot(p.vx, p.vy) * dt * 0.04;
    // Ember Overload: the carrier burns a flame trail.
    if (p.team === 0 && state.overloadT > 0 && state.rng() < dt * 46) {
      state.particles.push({
        x: p.x - Math.cos(p.dir) * 14, y: p.y + 8,
        vx: -p.vx * 0.3 + (state.rng() - 0.5) * 36, vy: -46 - state.rng() * 44,
        life: 0.42, age: 0, size: 4 + state.rng() * 5,
        color: ['#ffd166', '#f2542d', '#ff8c42'][Math.floor(state.rng() * 3)],
        rot: 0, vr: 0, gravity: -120,
      });
    }
    // Grass puffs at a sprinting carrier's heels.
    if (p.sprinting && state.rng() < dt * 22) {
      state.particles.push({
        x: p.x - Math.cos(p.dir) * 12, y: p.y + 13,
        vx: -p.vx * 0.25 + (state.rng() - 0.5) * 30, vy: -20 - state.rng() * 30,
        life: 0.4, age: 0, size: 3 + state.rng() * 3,
        color: '#8fd07a', rot: 0, vr: 0, gravity: 160,
      });
    }
    // Dribbling over a line is out of play (or a goal) just like a loose ball.
    // A legal goal is judged first, at the same threshold, so carrying the
    // ball into the net always counts.
    const inMouth = b.y > GOAL.top && b.y < GOAL.bottom;
    if (inMouth && b.x > PITCH.right + 4) { b.owner = null; b.shooter = p; return goalScored(state, 0); }
    if (inMouth && b.x < PITCH.x - 4) { b.owner = null; b.shooter = p; return goalScored(state, 1); }
    if (b.x < PITCH.x - 4 || b.x > PITCH.right + 4 || b.y < PITCH.y - 4 || b.y > PITCH.bottom + 4) {
      b.owner = null;
      b.lastTouch = p.team;
      b.shooter = p;
      return ballOutOfPlay(state);
    }
    return null;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= 620 * dt;
  if (b.z <= 0) {
    if (b.vz < -160) { b.vz = -b.vz * 0.42; sfx.bounce(); }
    else { b.z = 0; b.vz = 0; }
  }
  const friction = b.z > 2 ? 0.12 : 0.85; // rolling friction vs air drag
  const damp = Math.exp(-friction * dt);
  b.vx *= damp; b.vy *= damp;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.045;
  // Ember trail on a struck ball.
  if (b.shot && Math.hypot(b.vx, b.vy) > 520 && state.rng() < 0.85) {
    state.particles.push({
      x: b.x, y: b.y - b.z * 0.55,
      vx: -b.vx * 0.06 + (state.rng() - 0.5) * 40,
      vy: -b.vy * 0.06 + (state.rng() - 0.5) * 40,
      life: 0.32 + state.rng() * 0.25, age: 0,
      size: 3 + state.rng() * 4,
      color: ['#ffd166', '#f2542d', '#fff3d6'][Math.floor(state.rng() * 3)],
      rot: state.rng() * Math.PI, vr: 0, gravity: -60,
    });
  }

  postCollision(state);
  goalkeeperPlay(state, dt);
  if (b.owner) return null;
  const out = ballOutOfPlay(state);
  if (out) return out;

  // Outfield capture / deflection.
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of state.players) {
    if (p.role === 'GK' || p.kickCd > 0) continue;
    if (dist(p.x, p.y, b.x, b.y) < 21 && b.z < 30) {
      // Lower difficulties forgive a heavier first touch for Ember receivers.
      const trapLimit = b.intended === p
        ? (p.team === 0 ? [700, 620, 560][state.difficultyIdx] : 610)
        : 450;
      const canTrap = speed < trapLimit;
      if (canTrap) {
        // A completed pass answers with a soft ring at the receiver's feet.
        if (b.intended === p && p.team === 0) {
          burst(state, p.x, p.y + 12, ['#a7f3d0', '#ffffff'], 7, 0.32, 40);
          state.ember = clamp(state.ember + 12, 0, 100);
        }
        captureBall(state, p);
        return null;
      }
      if (speed >= 470) {
        // Blocked: ricochet off the defender.
        const ang = Math.atan2(b.y - p.y, b.x - p.x) + (state.rng() - 0.5) * 0.7;
        b.vx = Math.cos(ang) * speed * 0.38;
        b.vy = Math.sin(ang) * speed * 0.38;
        b.lastTouch = p.team;
        if (b.shot) { sfx.ooh(); showBanner(state, 'BLOCKED!', 'Bodies on the line', 1.3); }
        b.shot = false; b.intended = null;
        p.kickCd = 0.3;
        return null;
      }
    }
  }
  return null;
}

// One simulation step. Returns an event: 'goal-ember' | 'goal-foe' | 'restart' | null.
export function stepMatch(state, dt, human) {
  planTargets(state, dt);
  for (const p of state.players) movePlayer(state, p, dt, human);
  separatePlayers(state);
  const ownerTeam = state.ball.owner ? state.ball.owner.team : -1;
  if (ownerTeam >= 0) state.stats[ownerTeam].possession += dt;
  // Substep a fast ball so a struck shot can never tunnel through the line,
  // a post, or the keeper between frames.
  const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
  const steps = state.ball.owner ? 1 : ballSpeed > 760 ? 4 : ballSpeed > 460 ? 2 : 1;
  for (let i = 0; i < steps; i++) {
    const event = stepBall(state, dt / steps);
    if (event) return event;
  }
  return null;
}

// Crowd excitement from ball position and speed.
export function excitementLevel(state) {
  const b = state.ball;
  const danger = b.owner && b.owner.team === 0
    ? clamp((b.x - PITCH.cx) / (PITCH.w / 2), 0, 1)
    : clamp((PITCH.cx - b.x) / (PITCH.w / 2), 0, 1) * 0.55;
  return 0.15 + danger * 0.75;
}
