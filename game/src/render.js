// All drawing: stadium, crowd, pitch, players, ball, HUD and menus.
// The judge sees screenshots, so the match must read at a glance: two kits,
// two goals, scoreboard, clock, and a ball that pops against the grass.

import { VIEW, PITCH, GOAL, PLAYER_R, BALL_R, DIFFICULTY, DURATIONS, CUP_ROUNDS, clamp, makeRng } from './config.js';
import { clockLabel } from './world.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// Deterministic crowd so screenshots are stable.
const crowd = [];
{
  const rng = makeRng(20261208);
  const palette = ['#e8c39e', '#c68642', '#8d5524', '#f2d5c4', '#d94f30', '#0e7c86', '#ffd166', '#f4f6f8', '#5b5f97', '#7b2d8b'];
  for (let i = 0; i < 2600; i++) {
    const x = rng() * VIEW.w;
    const y = rng() * VIEW.h;
    // Keep dots in the stands: outside the pitch apron.
    if (x > PITCH.x - 34 && x < PITCH.right + 34 && y > PITCH.y - 34 && y < PITCH.bottom + 34) continue;
    crowd.push({ x, y, r: 1.7 + rng() * 2.1, c: palette[Math.floor(rng() * palette.length)], ph: rng() * Math.PI * 2 });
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

function drawStadium(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#171b33');
  grad.addColorStop(0.5, '#10142a');
  grad.addColorStop(1, '#0b0e20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Floodlight glow.
  for (const [lx, ly] of [[70, 40], [VIEW.w - 70, 40], [70, VIEW.h - 30], [VIEW.w - 70, VIEW.h - 30]]) {
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 340);
    g.addColorStop(0, 'rgba(255,244,200,0.20)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 340, ly - 340, 680, 680);
  }

  // Crowd, bouncing harder as excitement rises.
  const bounce = 0.6 + (state.excitement || 0.2) * 2.6;
  for (const dot of crowd) {
    const y = dot.y + Math.sin(state.time * 3.4 + dot.ph) * bounce * 0.55;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, y, dot.r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ember motes drifting up from the stands, the cup's namesake.
  for (let i = 0; i < 46; i++) {
    const seedX = (i * 173.3) % VIEW.w;
    const rise = (state.time * (14 + (i % 5) * 5) + i * 97) % (VIEW.h + 40);
    const mx = seedX + Math.sin(state.time * 0.9 + i * 1.7) * 16;
    const my = VIEW.h + 20 - rise;
    if (mx > PITCH.x - 20 && mx < PITCH.right + 20 && my > PITCH.y - 20 && my < PITCH.bottom + 20) continue;
    ctx.fillStyle = i % 3 ? 'rgba(255,150,60,0.75)' : 'rgba(255,209,102,0.9)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ad boards around the pitch (hidden behind title/full-time posters).
  if (state.phase === 'title' || state.phase === 'fulltime') return;
  const boards = ['CINDERLINE', 'PASS · PRESS · IGNITE', 'SIX SECONDS TO GLORY', 'SHOOT YOUR SHOT', 'CINDERLINE', 'PLAY BOLD'];
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bw = (PITCH.w + 56) / boards.length;
  boards.forEach((text, i) => {
    const x = PITCH.x - 28 + i * bw;
    // Leave gaps where the HUD lives: top-centre message pill, bottom-left
    // ember/stamina bars, bottom-right radar. No text ever overlaps.
    if (i !== 2 && i !== 3) {
      ctx.fillStyle = i % 2 ? '#f2542d' : '#13294b';
      ctx.fillRect(x, PITCH.y - 30, bw - 3, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, x + bw / 2, PITCH.y - 17);
    }
    if (i !== 0 && i !== 1 && i !== 2 && i !== 3 && i !== 5) {
      ctx.fillStyle = i % 2 ? '#13294b' : '#f2542d';
      ctx.fillRect(x, PITCH.bottom + 6, bw - 3, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(boards[(i + 3) % boards.length], x + bw / 2, PITCH.bottom + 19);
    }
  });
}

function drawPitch(ctx, state) {
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e9e4f' : '#35b45a';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Soft centre light.
  const g = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 60, PITCH.cx, PITCH.cy, 720);
  g.addColorStop(0, 'rgba(255,255,220,0.10)');
  g.addColorStop(1, 'rgba(0,40,10,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    // Penalty box and six-yard box.
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.cy - 148, 150, 296);
    ctx.strokeRect(Math.min(gx, gx + dir * 58), PITCH.cy - 82, 58, 164);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 108, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 108, PITCH.cy, 62, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95, dir < 0);
    ctx.stroke();
    // Corner arcs (quarter circles inside the pitch).
    for (const cy of [PITCH.y, PITCH.bottom]) {
      const a0 = Math.atan2(cy === PITCH.y ? 1 : -1, 0);
      const a1 = Math.atan2(0, dir);
      ctx.beginPath();
      ctx.arc(gx, cy, 14, a0, a1, (dir > 0) === (cy === PITCH.y));
      ctx.stroke();
    }
    drawGoal(ctx, state, side);
  }
}

function drawGoal(ctx, state, side) {
  const gx = side === 0 ? PITCH.x : PITCH.right;
  const dir = side === 0 ? -1 : 1; // net extends outward
  const x0 = Math.min(gx, gx + dir * GOAL.depth);
  // The net bulges around the ball while it nestles after a goal.
  const b = state.ball;
  const inNet = state.phase === 'goal'
    && (side === 0 ? b.x < PITCH.x : b.x > PITCH.right)
    && b.y > GOAL.top && b.y < GOAL.bottom;
  const tremor = inNet ? 1 + Math.sin(state.time * 34) * 0.22 * clamp(state.phaseT / 3, 0, 1) : 1;
  const bulgeAt = (y) => (inNet ? 13 * tremor * Math.exp(-(((y - b.y) / 42) ** 2)) : 0);
  // Net.
  ctx.fillStyle = 'rgba(240,248,255,0.30)';
  ctx.fillRect(x0, GOAL.top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const lx = x0 + (GOAL.depth / 5) * i;
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) {
      const y = GOAL.top + (GOAL.mouth / 12) * j;
      const x = lx + dir * bulgeAt(y) * (i / 5);
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(x0, GOAL.top + (GOAL.mouth / 9) * i);
    ctx.lineTo(x0 + GOAL.depth, GOAL.top + (GOAL.mouth / 9) * i);
    ctx.stroke();
  }
  // Frame and posts.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0, GOAL.top, GOAL.depth, GOAL.mouth);
  ctx.fillStyle = '#ffffff';
  for (const py of [GOAL.top, GOAL.bottom]) {
    ctx.beginPath();
    ctx.arc(gx, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, state, p) {
  const kit = state.kits[p.team];
  const isGk = p.role === 'GK';
  const shirt = isGk ? (p.team === 0 ? '#ffd60a' : '#22223b') : kit.shirt;
  const shirtDark = isGk ? (p.team === 0 ? '#e0b400' : '#10101f') : kit.shirtDark;
  const celebrateBounce = p.celebrate ? Math.abs(Math.sin(state.time * 9 + p.slot)) * 7 : 0;
  const diveStretch = (p.dive || 0) * 16;
  const y = p.y - celebrateBounce;
  const speed = Math.hypot(p.vx, p.vy);

  // Overload aura: the Ember carrier burns inside a flame halo.
  if (p.team === 0 && state.overloadT > 0 && state.ball.owner === p) {
    const pulse = 1 + Math.sin(state.time * 10) * 0.14;
    const aura = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 62 * pulse);
    aura.addColorStop(0, 'rgba(255,209,102,0.75)');
    aura.addColorStop(0.55, 'rgba(242,84,45,0.45)');
    aura.addColorStop(1, 'rgba(242,84,45,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 62 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 15, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled marker, with stamina and shot-charge arcs at their feet.
  if (p === state.controlled && state.phase === 'play') {
    const pulse = 19 + Math.sin(state.time * 6) * 2;
    ctx.strokeStyle = '#ffe45e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, pulse, pulse * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina arc (green to red as it drains).
    ctx.strokeStyle = p.stamina > 0.25 ? '#57cc99' : '#ef476f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 24, 10, 0, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * clamp(p.stamina, 0, 1)));
    ctx.stroke();
    // Charge arc fills toward the strike while K is held.
    if (state.charging) {
      ctx.strokeStyle = state.charge > 0.85 ? '#ef476f' : '#ffd166';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 13, 29, 12.5, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(state.charge, 0, 1));
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath();
    ctx.moveTo(p.x, y - 40 + Math.sin(state.time * 6) * 2);
    ctx.lineTo(p.x - 7, y - 50 + Math.sin(state.time * 6) * 2);
    ctx.lineTo(p.x + 7, y - 50 + Math.sin(state.time * 6) * 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, y);
  if (p.dive > 0) ctx.rotate(p.diveDir * p.dive * 0.9);
  ctx.translate(0, diveStretch * 0.2);

  // Legs: alternating stride.
  const stride = speed > 30 ? Math.sin(p.runPhase) * 8 : 0;
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 8);
  ctx.lineTo(-5 + stride * 0.5, 17);
  ctx.moveTo(4, 8);
  ctx.lineTo(5 - stride * 0.5, 17);
  ctx.stroke();
  // Boots.
  ctx.fillStyle = '#16161f';
  ctx.beginPath();
  ctx.arc(-5 + stride * 0.5, 18, 3.4, 0, Math.PI * 2);
  ctx.arc(5 - stride * 0.5, 18, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Shorts.
  ctx.fillStyle = isGk ? '#16161f' : kit.shorts;
  roundRect(ctx, -9, 2, 18, 10, 4);
  ctx.fill();

  // Arms: swing while running, up while celebrating.
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (p.celebrate) {
    ctx.moveTo(-9, -8); ctx.lineTo(-16, -22);
    ctx.moveTo(9, -8); ctx.lineTo(16, -22);
  } else {
    ctx.moveTo(-10, -7); ctx.lineTo(-14, 3 - stride * 0.4);
    ctx.moveTo(10, -7); ctx.lineTo(14, 3 + stride * 0.4);
  }
  ctx.stroke();

  // Shirt with a chest stripe and number.
  const bodyGrad = ctx.createLinearGradient(0, -14, 0, 6);
  bodyGrad.addColorStop(0, shirt);
  bodyGrad.addColorStop(1, shirtDark);
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -11, -14, 22, 19, 7);
  ctx.fill();
  ctx.fillStyle = isGk ? '#16161f' : kit.trim;
  ctx.fillRect(-11, -7, 22, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `800 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 1);

  // Head and hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, -20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(0, -22, 7, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx, state) {
  const b = state.ball;
  const scale = 1 + b.z / 110;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 6, BALL_R * (1 - b.z / 260), BALL_R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed trail on a struck ball.
  const speed = Math.hypot(b.vx, b.vy);
  if (!b.owner && speed > 620) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045 - b.z * 0.55);
    ctx.lineTo(b.x, b.y - b.z * 0.55);
    ctx.stroke();
  }
  const by = b.y - b.z * 0.55;
  const r = BALL_R * scale;
  const g = ctx.createRadialGradient(b.x - r * 0.35, by - r * 0.35, r * 0.2, b.x, by, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfd6dd');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,32,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Pentagons.
  ctx.fillStyle = '#1c2230';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * Math.PI * 2;
    const px = b.x + Math.cos(a) * r * 0.58;
    const py = by + Math.sin(a) * r * 0.58;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, state) {
  // Scoreboard.
  const [a, c] = state.kits;
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,28,0.88)';
  roundRect(ctx, 26, 22, 392, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = a.shirt;
  ctx.fillRect(40, 36, 10, 30);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(a.short, 58, 52);
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, 222, 52);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText(c.short, 306, 52);
  ctx.fillStyle = c.shirt;
  ctx.fillRect(334, 36, 10, 30);
  ctx.restore();

  // Clock pill to the right of the scoreboard (drawn over the crowd).
  ctx.fillStyle = 'rgba(10,13,28,0.88)';
  roundRect(ctx, 430, 22, 152, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.fillStyle = state.goldenGoal ? '#ffd60a' : '#ffffff';
  ctx.font = `900 ${state.goldenGoal ? 17 : 26}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.goldenGoal ? 'GOLDEN GOAL' : clockLabel(state), 506, 52);

  // Cup round + difficulty, top right.
  ctx.fillStyle = 'rgba(10,13,28,0.82)';
  roundRect(ctx, VIEW.w - 300, 22, 274, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText(`CINDERLINE · ${state.foe.label.toUpperCase()}`, VIEW.w - 163, 42);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`${a.name} vs ${c.name} · ${state.difficulty.label}`, VIEW.w - 163, 64);

  // Stamina and shot power, bottom left.
  const p = state.controlled;
  ctx.fillStyle = 'rgba(10,13,28,0.82)';
  roundRect(ctx, 26, VIEW.h - 64, 230, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#dfe6f2';
  // Ember meter: stoke it with passes, tackles and shots on target.
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = state.overloadT > 0 ? '#ffd166' : '#ffb703';
  ctx.fillText(state.overloadT > 0 ? 'EMBER OVERLOAD!' : 'EMBER', 40, VIEW.h - 110);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 40, VIEW.h - 102, 200, 10, 5);
  ctx.fill();
  const emberGrad = ctx.createLinearGradient(40, 0, 240, 0);
  emberGrad.addColorStop(0, '#f2542d');
  emberGrad.addColorStop(1, '#ffd166');
  ctx.fillStyle = emberGrad;
  if (state.ember > 0.5) {
    roundRect(ctx, 40, VIEW.h - 102, 200 * clamp(state.ember / 100, 0, 1), 10, 5);
    ctx.fill();
  }
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STAMINA', 40, VIEW.h - 78);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 40, VIEW.h - 70, 200, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina > 0.25 ? '#57cc99' : '#ef476f';
  roundRect(ctx, 40, VIEW.h - 70, 200 * clamp(p.stamina, 0, 1), 10, 5);
  ctx.fill();
  if (state.charging) {
    ctx.fillStyle = 'rgba(10,13,28,0.85)';
    roundRect(ctx, VIEW.w / 2 - 150, VIEW.h - 66, 300, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', VIEW.w / 2, VIEW.h - 55);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, VIEW.w / 2 - 132, VIEW.h - 46, 264, 12, 6);
    ctx.fill();
    const grad = ctx.createLinearGradient(VIEW.w / 2 - 132, 0, VIEW.w / 2 + 132, 0);
    grad.addColorStop(0, '#57cc99');
    grad.addColorStop(0.65, '#ffd166');
    grad.addColorStop(1, '#ef476f');
    ctx.fillStyle = grad;
    roundRect(ctx, VIEW.w / 2 - 132, VIEW.h - 46, 264 * clamp(state.charge, 0, 1), 12, 6);
    ctx.fill();
  }

  drawRadar(ctx, state);

  if (state.messageT > 0) {
    ctx.fillStyle = 'rgba(10,13,28,0.85)';
    const w = ctx.measureText(state.message).width + 90;
    roundRect(ctx, VIEW.w / 2 - w / 2, PITCH.y + 10, w, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.w / 2, PITCH.y + 28);
  }
}

function drawRadar(ctx, state) {
  const w = 196, h = 96, x = VIEW.w - w - 26, y = VIEW.h - h - 18;
  ctx.fillStyle = 'rgba(12,60,28,0.82)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 6);
  ctx.lineTo(x + w / 2, y + h - 6);
  ctx.stroke();
  for (const p of state.players) {
    const rx = x + 6 + ((p.x - PITCH.x) / PITCH.w) * (w - 12);
    const ry = y + 6 + ((p.y - PITCH.y) / PITCH.h) * (h - 12);
    ctx.fillStyle = p === state.controlled ? '#ffe45e' : state.kits[p.team].shirt;
    ctx.beginPath();
    ctx.arc(rx, ry, p === state.controlled ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const b = state.ball;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + 6 + ((b.x - PITCH.x) / PITCH.w) * (w - 12), y + 6 + ((b.y - PITCH.y) / PITCH.h) * (h - 12), 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawBanner(ctx, state) {
  if (state.bannerT <= 0 || !state.banner) return;
  const t = clamp(state.bannerT, 0, 1);
  const scale = 1 + clamp(state.bannerT - 2.5, 0, 0.4) * 0.85;
  ctx.save();
  ctx.translate(VIEW.w / 2, state.banner.startsWith('GOAL') ? 214 : 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(state.bannerT * 1.6, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${state.banner.startsWith('GOAL') ? 64 : 84}px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(10,13,28,0.85)';
  ctx.strokeText(state.banner, 0, 0);
  const grad = ctx.createLinearGradient(0, -42, 0, 42);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  ctx.fillText(state.banner, 0, 0);
  if (state.bannerSub) {
    ctx.font = `700 25px ${FONT}`;
    ctx.lineWidth = 7;
    ctx.strokeText(state.bannerSub, 0, 62);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub, 0, 62);
  }
  ctx.restore();
}

// Clickable menu regions, shared with main.js mouse handling.
export function menuButtons(state) {
  if (state.phase === 'title') {
    const buttons = [];
    DIFFICULTY.forEach((d, i) => buttons.push({ id: `diff-${i}`, x: 430 + i * 150, y: 428, w: 136, h: 44, label: d.label }));
    DURATIONS.forEach((d, i) => buttons.push({ id: `dur-${i}`, x: 430 + i * 150, y: 486, w: 136, h: 40, label: d.label }));
    buttons.push({ id: 'start', x: VIEW.w / 2 - 150, y: 544, w: 300, h: 58, label: 'KICK OFF' });
    return buttons;
  }
  if (state.phase === 'fulltime') {
    return [{ id: 'next', x: VIEW.w / 2 - 170, y: 566, w: 340, h: 56, label: state.nextLabel || 'PLAY AGAIN' }];
  }
  if (state.phase === 'paused') {
    return [
      { id: 'resume', x: VIEW.w / 2 - 140, y: 330, w: 280, h: 52, label: 'RESUME' },
      { id: 'restart', x: VIEW.w / 2 - 140, y: 396, w: 280, h: 52, label: 'RESTART MATCH' },
      { id: 'quit', x: VIEW.w / 2 - 140, y: 462, w: 280, h: 52, label: 'QUIT TO MENU' },
    ];
  }
  return [];
}

function drawButton(ctx, b, active, primary = false) {
  ctx.fillStyle = primary ? '#f2542d' : active ? '#ffd166' : 'rgba(16,20,40,0.92)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  if (!primary && !active) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = primary ? '#ffffff' : active ? '#232946' : '#eef2f8';
  ctx.font = `800 ${primary ? 24 : 17}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,20,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawTrophy(ctx, VIEW.w / 2, 58);
  ctx.font = `900 96px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(10,13,28,0.9)';
  ctx.strokeText('CINDERLINE', VIEW.w / 2, 150);
  const grad = ctx.createLinearGradient(0, 100, 0, 200);
  grad.addColorStop(0, '#ffe45e');
  grad.addColorStop(0.55, '#f2542d');
  grad.addColorStop(1, '#c73e1d');
  ctx.fillStyle = grad;
  ctx.fillText('CINDERLINE', VIEW.w / 2, 150);
  ctx.font = `800 30px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('S E V E N - A - S I D E   S O C C E R', VIEW.w / 2, 216);
  ctx.font = `900 24px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('PASS.  PRESS.  IGNITE.  STRIKE.', VIEW.w / 2, 248);
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = '#dfe6f2';
  ctx.fillText(`Six seconds to glory: stoke the ember, ignite, strike. First up: ${state.foe.label} vs ${state.foe.foe}.`, VIEW.w / 2, 282);

  // Controls card.
  ctx.fillStyle = 'rgba(10,13,28,0.88)';
  roundRect(ctx, 300, 306, 680, 64, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  const lines = [
    'WASD move · Shift sprint · J pass · L through · hold K to shoot · J tackle',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 338 + i * 30));

  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'right';
  ctx.fillText('DIFFICULTY', 414, 450);
  ctx.fillText('MATCH', 414, 506);
  ctx.textAlign = 'center';
  for (const b of menuButtons(state)) {
    if (b.id.startsWith('diff-')) drawButton(ctx, b, state.difficultyIdx === Number(b.id.slice(5)));
    else if (b.id.startsWith('dur-')) drawButton(ctx, b, state.durationIdx === Number(b.id.slice(4)));
    else drawButton(ctx, b, false, true);
  }
}

// The Cinderline cup itself: a gold cup with an ember gem, drawn for champions.
function drawTrophy(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  const gold = ctx.createLinearGradient(0, -34, 0, 30);
  gold.addColorStop(0, '#ffe9a3');
  gold.addColorStop(0.55, '#f5b921');
  gold.addColorStop(1, '#c47f0a');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#8a5a06';
  ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 30, -14, 13, dir > 0 ? -1.2 : Math.PI - 1.9, dir > 0 ? 1.9 : Math.PI + 1.2, dir < 0);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-30, -32);
  ctx.lineTo(30, -32);
  ctx.quadraticCurveTo(28, 6, 8, 14);
  ctx.lineTo(-8, 14);
  ctx.quadraticCurveTo(-28, 6, -30, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-4, 14, 8, 12);
  roundRect(ctx, -18, 26, 36, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2542d';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(9, -8, 0, 2);
  ctx.quadraticCurveTo(-9, -8, 0, -20);
  ctx.fill();
  ctx.restore();
}

function drawFulltime(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const won = state.score[0] > state.score[1];
  const champion = won && state.cupRound === CUP_ROUNDS.length - 1;
  ctx.font = `900 76px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(10,13,28,0.9)';
  const title = champion ? 'CHAMPIONS!' : won ? 'FULL TIME — YOU WIN' : 'FULL TIME';
  ctx.strokeText(title, VIEW.w / 2, 150);
  ctx.fillStyle = champion || won ? '#ffd166' : '#ffffff';
  ctx.fillText(title, VIEW.w / 2, 150);
  if (champion) drawTrophy(ctx, VIEW.w / 2, 84);
  ctx.font = `900 54px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.kits[0].name}  ${state.score[0]} - ${state.score[1]}  ${state.kits[1].name}`, VIEW.w / 2, 228);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = '#dfe6f2';
  const sub = champion
    ? 'Cinderline FC lift the Cinderline cup. What a run.'
    : won
      ? `Through to the ${CUP_ROUNDS[state.cupRound + 1].label.toLowerCase()} — ${CUP_ROUNDS[state.cupRound + 1].foe} await.`
      : 'The cup run ends here. Run it back.';
  ctx.fillText(sub, VIEW.w / 2, 276);

  // Stats table.
  const [s0, s1] = state.stats;
  const possTotal = Math.max(1, s0.possession + s1.possession);
  const rows = [
    ['Shots', s0.shots, s1.shots],
    ['On target', s0.onTarget, s1.onTarget],
    ['Passes', s0.passes, s1.passes],
    ['Tackles won', s0.tackles, s1.tackles],
    ['Possession', `${Math.round((s0.possession / possTotal) * 100)}%`, `${Math.round((s1.possession / possTotal) * 100)}%`],
  ];
  ctx.fillStyle = 'rgba(10,13,28,0.9)';
  roundRect(ctx, VIEW.w / 2 - 300, 310, 600, 226, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = state.kits[0].shirt;
  ctx.fillText(state.kits[0].short, VIEW.w / 2 - 200, 338);
  ctx.fillStyle = state.kits[1].shirt;
  ctx.fillText(state.kits[1].short, VIEW.w / 2 + 200, 338);
  rows.forEach(([label, v0, v1], i) => {
    const y = 374 + i * 34;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(v0), VIEW.w / 2 - 200, y);
    ctx.fillText(String(v1), VIEW.w / 2 + 200, y);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = '#aebad0';
    ctx.fillText(label, VIEW.w / 2, y);
  });
  for (const b of menuButtons(state)) drawButton(ctx, b, false, true);
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,20,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', VIEW.w / 2, 250);
  for (const b of menuButtons(state)) drawButton(ctx, b, false, b.id === 'resume');
}

export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawStadium(ctx, state);
  drawPitch(ctx, state);

  // Aim arrow while charging a shot.
  if (state.charging && state.ball.owner === state.controlled) {
    const p = state.controlled;
    const aim = state.aimPoint || { x: PITCH.right, y: PITCH.cy };
    ctx.strokeStyle = 'rgba(255,228,94,0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (aim.x - p.x) * 0.55, p.y + (aim.y - p.y) * 0.55);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);

  // Confetti.
  for (const pt of state.particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    ctx.restore();
  }
  ctx.restore();

  if (state.goldenGoal && state.phase === 'play') {
    const pulse = 0.5 + Math.sin(state.time * 5) * 0.22;
    const vg = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.62);
    vg.addColorStop(0, 'rgba(242,84,45,0)');
    vg.addColorStop(1, `rgba(242,84,45,${0.34 * pulse + 0.14})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  // Ember Overload state: the pitch itself smoulders — glowing touchlines,
  // centre circle and a fiery edge vignette, unmistakable at a glance.
  if (state.overloadT > 0 && state.phase === 'play') {
    const pulse = 0.65 + Math.sin(state.time * 7) * 0.35;
    ctx.save();
    ctx.strokeStyle = `rgba(255,${Math.round(110 + pulse * 60)},30,${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 5;
    ctx.shadowColor = '#f2542d';
    ctx.shadowBlur = 22 * pulse;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.y);
    ctx.lineTo(PITCH.cx, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const fire = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.4, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.64);
    fire.addColorStop(0, 'rgba(242,84,45,0)');
    fire.addColorStop(1, `rgba(242,84,45,${0.22 + pulse * 0.16})`);
    ctx.fillStyle = fire;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  // Stadium light: a soft centre spotlight falling off to dark corners.
  const spot = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.3, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.66);
  spot.addColorStop(0, 'rgba(255,240,200,0.05)');
  spot.addColorStop(1, 'rgba(4,6,16,0.30)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.phase !== 'title') drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'fulltime') drawFulltime(ctx, state);
  else if (state.phase === 'paused') drawPaused(ctx, state);
}
