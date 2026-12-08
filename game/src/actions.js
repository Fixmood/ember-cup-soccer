// Ball actions shared by the human and the AI: pass, through ball, shoot, tackle.

import { PITCH, GOAL, clamp, dist } from './config.js';
import { teamPlayers, burst } from './world.js';
import { sfx } from './audio.js';

export function goalMouth(teamAttacking) {
  // Ember (0) attack the right goal; the foe attack the left.
  return { x: teamAttacking === 0 ? PITCH.right : PITCH.x, y: PITCH.cy };
}

function releaseBall(state, player) {
  const b = state.ball;
  b.owner = null;
  b.lastTouch = player.team;
  player.kickCd = 0.35;
  return b;
}

// Pick the teammate best aligned with the aim direction (or the most open one).
export function bestPassTarget(state, player, aim) {
  let best = null, bestScore = -Infinity;
  for (const mate of teamPlayers(state, player.team)) {
    if (mate === player || mate.role === 'GK') continue;
    const dx = mate.x - player.x, dy = mate.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * aim.x + (dy / d) * aim.y;
    const forward = player.team === 0 ? dx / PITCH.w : -dx / PITCH.w;
    // Prefer a receiver with room to turn, not one wearing a marker.
    let nearestOpp = 999;
    for (const opp of teamPlayers(state, 1 - player.team)) {
      nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
    }
    const openness = clamp(nearestOpp / 220, 0, 1);
    const score = align * 2.2 + forward * 0.9 + openness * 0.55 - d / 1400;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function passBall(state, player, aim, { through = false } = {}) {
  const b = state.ball;
  if (b.owner !== player) return false;
  const mate = bestPassTarget(state, player, aim);
  if (!mate) return false;
  releaseBall(state, player);
  // Lead the receiver; a through ball is played into the space beyond them.
  const lead = through ? 0.55 : 0.28;
  const tx = mate.x + mate.vx * lead + (through ? (player.team === 0 ? 120 : -120) : 0);
  const ty = clamp(mate.y + mate.vy * lead, PITCH.y + 16, PITCH.bottom - 16);
  const d = dist(b.x, b.y, tx, ty);
  const speed = clamp(285 + d * 1.15, 320, 640);
  const ang = Math.atan2(ty - b.y, tx - b.x);
  b.vx = Math.cos(ang) * speed;
  b.vy = Math.sin(ang) * speed;
  b.z = 0; b.vz = through ? 90 : 0;
  b.shot = false;
  b.intended = mate;
  state.stats[player.team].passes++;
  sfx.pass();
  return true;
}

export function shootBall(state, player, power, aimY = null) {
  const b = state.ball;
  if (b.owner !== player) return false;
  releaseBall(state, player);
  const goal = goalMouth(player.team);
  const ty = aimY ?? (GOAL.top + 18 + state.rng() * (GOAL.mouth - 36));
  const d = dist(b.x, b.y, goal.x, ty);
  const speed = (520 + power * 540) * (player.team === 0 && state.overloadT > 0 ? 1.16 : 1);
  const ang = Math.atan2(ty - b.y, goal.x - b.x);
  b.vx = Math.cos(ang) * speed;
  b.vy = Math.sin(ang) * speed;
  // A charged shot rises; too much power lifts it over the bar.
  b.vz = 60 + power * power * 300;
  b.shot = true;
  b.intended = null;
  b.shooter = player;
  state.stats[player.team].shots++;
  state.hitStop = Math.max(state.hitStop, 0.045 + power * 0.05);
  burst(state, b.x, b.y, ['#ffd166', '#f2542d', '#fff3d6'], 10 + Math.round(power * 16), 0.55, 120);
  sfx.kick(0.35 + power * 0.65);
  return true;
}

// A lunge at the ball carrier. Returns 'won' | 'poked' | 'missed'.
export function tackle(state, player) {
  const b = state.ball;
  if (player.tackleCd > 0 || player.role === 'GK') return 'missed';
  player.tackleCd = 0.85 * (player.team === 1 ? (state.foe.tackleCd ?? 1) : 1);
  const carrier = b.owner;
  const lunge = 300;
  const tx = carrier ? carrier.x : b.x;
  const ty = carrier ? carrier.y : b.y;
  const ang = Math.atan2(ty - player.y, tx - player.x);
  player.vx += Math.cos(ang) * lunge;
  player.vy += Math.sin(ang) * lunge;
  player.dir = ang;
  sfx.tackle();
  if (!carrier || carrier.team === player.team) return 'missed';
  const d = dist(player.x, player.y, carrier.x, carrier.y);
  if (d < 46) {
    state.stats[player.team].tackles++;
    if (player.team === 0) state.ember = clamp(state.ember + 18, 0, 100);
    state.hitStop = Math.max(state.hitStop, 0.05);
    burst(state, carrier.x, carrier.y + 10, ['#7bc96f', '#4e9b47', '#d9f2c2'], 14, 0.5, 260);
    if (state.rng() < 0.55) {
      b.owner = player;
      b.lastTouch = player.team;
      b.vx = 0; b.vy = 0; b.shot = false; b.intended = null;
      carrier.kickCd = 0.4;
      return 'won';
    }
    // Poked loose into space.
    b.owner = null;
    b.lastTouch = player.team;
    const poke = ang + (state.rng() - 0.5) * 1.1;
    b.vx = Math.cos(poke) * 330;
    b.vy = Math.sin(poke) * 330;
    b.shot = false; b.intended = null;
    return 'poked';
  }
  return 'missed';
}
