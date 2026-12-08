// Cinderline Soccer — game loop, phases, human controls, menus, screenshot scenes.

import { VIEW, PITCH, GOAL, CUP_ROUNDS, clamp } from './config.js';
import { createMatch, resetKickoff, nearestOutfield, showBanner, showMessage, burst, updateParticles } from './world.js';
import { passBall, shootBall, tackle } from './actions.js';
import { stepMatch, excitementLevel } from './physics.js';
import { render, menuButtons } from './render.js';
import { attachInput, input, down, pressed, moveVector, endFrame } from './input.js';
import { initAudio, toggleMute, isMuted, sfx, setExcitement } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const shotScene = params.get('shot');
const seed = Number(params.get('seed') || 7);

let settings = { difficulty: 1, duration: 1, cupRound: 0, seed };
let state = createMatch(settings);
state.phase = 'title';

function announce(text) { if (statusEl) statusEl.textContent = text; }

function newMatch(cupRound) {
  settings = { ...settings, cupRound };
  state = createMatch(settings);
  beginKickoff(0, `${state.foe.label} — Cinderline FC vs ${state.foe.foe}`);
}

function beginKickoff(kickTeam, sub = '') {
  resetKickoff(state, kickTeam);
  // Strict state cleanup: no charge, hit-stop or celebration leaks across phases.
  state.charging = false;
  state.charge = 0;
  state.hitStop = 0;
  state.phase = 'kickoff';
  state.phaseT = 0.9;
  showBanner(state, 'KICK OFF', sub, 1.6);
  if (state.clock === 0) showMessage(state, 'WASD move · Shift sprint · J pass · hold K to shoot', 4.5);
  announce(`Kick off. Cinderline FC ${state.score[0]}, ${state.kits[1].name} ${state.score[1]}.`);
}

function enterFulltime() {
  state.phase = 'fulltime';
  const won = state.score[0] > state.score[1];
  const champion = won && state.cupRound === CUP_ROUNDS.length - 1;
  state.nextLabel = champion
    ? 'PLAY AGAIN'
    : won
      ? `NEXT: ${CUP_ROUNDS[state.cupRound + 1].label.toUpperCase()}`
      : 'RETRY MATCH';
  sfx.whistle(3);
  setExcitement(won ? 1 : 0.25);
  if (won) burst(state, PITCH.cx, PITCH.cy - 60, ['#ffd166', '#f2542d', '#ffffff', '#57cc99'], 180, 1.3);
  announce(`Full time. Cinderline FC ${state.score[0]}, ${state.kits[1].name} ${state.score[1]}.`);
}

function onGoal(team) {
  state.phase = 'goal';
  state.phaseT = 3.1;
  const scorer = state.lastScorer;
  const who = scorer ? `No. ${scorer.num} scores for ${state.kits[team].name}` : `${state.kits[team].name} score`;
  showBanner(state, team === 0 ? 'GOAL!' : 'GOAL', `${who} · ${state.score[0]} - ${state.score[1]}`, 2.9);
  announce(`Goal for ${state.kits[team].name}. Score ${state.score[0]} to ${state.score[1]}.`);
}

function aimDirection() {
  const move = moveVector();
  if (move.x || move.y) return move;
  const p = state.controlled;
  return { x: Math.cos(p.dir), y: Math.sin(p.dir) };
}

function humanActions(dt) {
  const b = state.ball;
  const p = state.controlled;
  const mine = b.owner === p;

  if (pressed('Space')) {
    if (b.owner && b.owner.team === 0 && b.owner.role !== 'GK') {
      state.controlled = b.owner;
    } else {
      const next = nearestOutfield(state, 0, b.x, b.y, p) || p;
      // Only switch if the other player is meaningfully closer, else nearest overall.
      const nearest = nearestOutfield(state, 0, b.x, b.y);
      state.controlled = nearest === p ? next : nearest;
    }
    sfx.click();
  }

  if (pressed('KeyJ', 'KeyZ')) {
    if (mine) passBall(state, p, aimDirection());
    else if (b.owner && b.owner.team === 1) {
      const result = tackle(state, p);
      if (result === 'won') showMessage(state, 'Won it back! Drive forward — Shift to sprint.');
    } else tackle(state, p);
  }
  if (pressed('KeyL', 'KeyC') && mine) {
    passBall(state, p, aimDirection(), { through: true });
  }

  // Charged shot: hold K / X, release to strike. Aim with the mouse or movement.
  if (down('KeyK', 'KeyX') && mine) {
    if (!state.charging) { state.charging = true; state.charge = 0.12; state.chargeCued = false; }
    state.charge = clamp(state.charge + dt * 1.25, 0, 1);
    if (state.charge >= 1 && !state.chargeCued) {
      state.chargeCued = true;
      sfx.fullCharge();
      showMessage(state, 'FULL POWER — release!', 0.8);
    }
    const mv = moveVector();
    state.aimPoint = input.mouse.active && input.mouse.x > p.x
      ? { x: PITCH.right, y: clamp(input.mouse.y, GOAL.top + 6, GOAL.bottom - 6) }
      : { x: PITCH.right, y: clamp(PITCH.cy + mv.y * 54, GOAL.top + 6, GOAL.bottom - 6) };
  } else if (state.charging) {
    state.charging = false;
    if (mine) {
      const move = moveVector();
      const aimY = input.mouse.active && input.mouse.x > p.x
        ? clamp(input.mouse.y, GOAL.top + 8, GOAL.bottom - 8)
        : clamp(PITCH.cy + move.y * 54, GOAL.top + 8, GOAL.bottom - 8);
      shootBall(state, p, state.charge, aimY);
    }
    state.charge = 0;
  }

  // Mouse: click to shoot at the cursor, or to close down the carrier.
  if (input.mouse.clicked && state.phase === 'play') {
    if (mine) {
      const aimY = clamp(input.mouse.y, GOAL.top + 8, GOAL.bottom - 8);
      shootBall(state, p, 0.68, aimY);
    } else if (b.owner && b.owner.team === 1) {
      tackle(state, p);
    }
  }
}

function menuClick() {
  if (!input.mouse.clicked) return;
  const { x, y } = input.mouse;
  for (const b of menuButtons(state)) {
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    initAudio();
    sfx.click();
    if (b.id.startsWith('diff-')) {
      settings.difficulty = Number(b.id.slice(5));
      state = createMatch(settings);
      state.phase = 'title';
    } else if (b.id.startsWith('dur-')) {
      settings.duration = Number(b.id.slice(4));
      state = createMatch(settings);
      state.phase = 'title';
    } else if (b.id === 'start') newMatch(0);
    else if (b.id === 'next') advanceFromFulltime();
    else if (b.id === 'resume') state.phase = 'play';
    else if (b.id === 'restart') newMatch(state.cupRound);
    else if (b.id === 'quit') { state = createMatch(settings); state.phase = 'title'; }
    return;
  }
}

function advanceFromFulltime() {
  const won = state.score[0] > state.score[1];
  if (won && state.cupRound < CUP_ROUNDS.length - 1) newMatch(state.cupRound + 1);
  else if (won) newMatch(0);
  else newMatch(state.cupRound);
}

function update(rawDt) {
  // Hit-stop: a brief slow-motion beat on shots, tackles, saves and goals.
  let dt = rawDt;
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - rawDt);
    dt = rawDt * 0.14;
  }
  state.time += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.messageT = Math.max(0, state.messageT - dt);
  state.shake = Math.max(0, state.shake - dt * 26);
  updateParticles(state, dt);
  state.excitement = excitementLevel(state);
  setExcitement(state.phase === 'play' ? state.excitement : 0.25);

  if (pressed('KeyM')) {
    initAudio();
    showMessage(state, toggleMute() || isMuted() ? 'Sound off' : 'Sound on');
  }

  if (state.phase === 'title') {
    for (let i = 0; i < 3; i++) {
      if (input.keys.has(`Digit${i + 1}`) && settings.difficulty !== i) {
        settings.difficulty = i;
        state = createMatch(settings);
        state.phase = 'title';
      }
    }
    if (pressed('Enter')) { initAudio(); newMatch(0); }
    menuClick();
    return;
  }
  if (state.phase === 'fulltime') {
    if (pressed('Enter', 'Space')) { initAudio(); advanceFromFulltime(); }
    menuClick();
    return;
  }
  if (state.phase === 'paused') {
    if (pressed('KeyP', 'Escape', 'Enter')) state.phase = 'play';
    menuClick();
    return;
  }
  if (pressed('KeyP', 'Escape') && state.phase === 'play') {
    state.phase = 'paused';
    return;
  }
  if (pressed('KeyR')) { newMatch(state.cupRound); return; }

  if (state.phase === 'kickoff' || state.phase === 'restart') {
    state.phaseT -= dt;
    if (state.phaseT <= 0) {
      state.phase = 'play';
      sfx.whistle(1);
    }
    return;
  }
  if (state.phase === 'goal') {
    // Celebration is skippable once it has had its moment.
    if (state.phaseT < 2.4 && (pressed('Enter', 'Space', 'KeyJ') || input.mouse.clicked)) {
      state.phaseT = 0;
    }
    state.phaseT -= dt;
    // Ball settles in the net.
    state.ball.vx *= Math.exp(-3 * dt);
    state.ball.vy *= Math.exp(-3 * dt);
    state.ball.x += state.ball.vx * dt;
    state.ball.y += state.ball.vy * dt;
    if (state.phaseT <= 0) {
      if (state.goldenGoal || state.clock >= state.matchSeconds) enterFulltime();
      else beginKickoff(state.lastScorer && state.lastScorer.team === 0 ? 1 : 0);
    }
    return;
  }

  if (input.blurred) {
    input.blurred = false;
    state.charging = false;
    state.charge = 0;
  }

  // Play.
  state.clock += dt;
  // Ember Overload: passes, tackles and shots on target stoke the meter; at
  // full it ignites for six seconds of extra pace and shot power.
  if (state.overloadT > 0) {
    state.overloadT = Math.max(0, state.overloadT - dt);
    state.ember = clamp((state.overloadT / 6) * 100, 0, 100);
  } else if (state.ember >= 100) {
    state.overloadT = 6;
    showBanner(state, 'EMBER OVERLOAD!', 'Pace and power up — strike now', 1.8);
    sfx.overload();
    burst(state, state.controlled.x, state.controlled.y, ['#ffd166', '#f2542d', '#fff3d6'], 60, 0.9, 60);
  } else {
    state.ember = Math.max(0, state.ember - dt * 0.8);
  }
  humanActions(dt);
  const human = { move: moveVector(), sprint: down('ShiftLeft', 'ShiftRight') };
  const event = stepMatch(state, dt, human);
  if (event === 'goal-ember') onGoal(0);
  else if (event === 'goal-foe') onGoal(1);
  else if (event === 'restart') { state.phase = 'restart'; state.phaseT = 1.05; }

  if (state.phase === 'play' && state.clock >= state.matchSeconds) {
    if (state.score[0] === state.score[1] && !state.goldenGoal) {
      state.goldenGoal = true;
      showBanner(state, 'GOLDEN GOAL', 'Next goal wins the match', 2.6);
      sfx.whistle(2);
    } else if (!state.goldenGoal || state.clock > state.matchSeconds + 45) {
      enterFulltime();
    }
  }
}

// Deterministic scenes for the entry screenshots (?shot=play&seed=1), the same
// pattern the kit starter uses: real renders of the game's own code.
function setupShotScene(name) {
  state = createMatch({ difficulty: 1, duration: 1, cupRound: 0, seed });
  state.time = 12.3;
  if (name === 'title') { state.phase = 'title'; return; }
  state.phase = 'play';
  state.score = [2, 1];
  state.clock = state.matchSeconds * 0.68;
  const place = (team, slot, x, y, dir = 0) => {
    const p = state.players.find((q) => q.team === team && q.slot === slot);
    p.x = x; p.y = y; p.dir = dir; p.vx = 0; p.vy = 0;
    return p;
  };
  // An Ember attack building down the right: carrier charging a shot.
  place(0, 0, 150, 384);
  place(0, 1, 360, 250, 0.4); place(0, 2, 380, 520, -0.3);
  place(0, 3, 640, 300, 0.2); place(0, 4, 700, 500, -0.2);
  const carrier = place(0, 5, 905, 360, 0.15);
  place(0, 6, 990, 505, -0.4);
  place(1, 0, 1148, 392, Math.PI);
  place(1, 1, 1010, 300, Math.PI + 0.5); place(1, 2, 1030, 480, Math.PI - 0.4);
  place(1, 3, 820, 250, Math.PI); place(1, 4, 760, 430, Math.PI + 0.3);
  place(1, 5, 560, 330, Math.PI); place(1, 6, 520, 470, Math.PI);
  state.ball.owner = carrier;
  state.ball.x = carrier.x + 22; state.ball.y = carrier.y + 3;
  state.controlled = carrier;
  carrier.stamina = 0.72;
  if (name === 'play') {
    // Cover frame: Ember Overload ignited, carrier in a flame aura at full
    // charge, keeper set, defender closing — six seconds to glory.
    state.overloadT = 5.4;
    state.ember = 90;
    state.charging = true;
    state.charge = 1;
    state.ball.owner = carrier;
    state.ball.x = carrier.x + 26; state.ball.y = carrier.y + 4;
    const gk = state.players.find((q) => q.team === 1 && q.role === 'GK');
    gk.x = 1146; gk.y = 356; gk.dive = 0.55; gk.diveDir = -1;
    for (let i = 0; i < 42; i++) {
      state.particles.push({
        x: carrier.x - 16 - i * 2.2, y: carrier.y + 10 + (state.rng() - 0.5) * 26,
        vx: -70, vy: -30 - state.rng() * 40,
        life: 0.55, age: i * 0.01, size: 3 + state.rng() * 6,
        color: ['#ffd166', '#f2542d', '#fff3d6'][i % 3],
        rot: 0, vr: 0, gravity: -70,
      });
    }
    burst(state, carrier.x + 28, carrier.y + 8, ['#ffd166', '#f2542d', '#fff3d6'], 24, 0.55, 90);
    for (let i = 0; i < 8; i++) updateParticles(state, 1 / 60);
    state.aimPoint = { x: PITCH.right, y: GOAL.top + 24 };
    showMessage(state, 'EMBER OVERLOAD · 6 SECONDS — FULL POWER!', 99);
  } else if (name === 'goal') {
    state.score = [1, 0];
    state.clock = state.matchSeconds * 0.38;
    state.phase = 'goal';
    state.phaseT = 2.7;
    state.ball.owner = null;
    state.ball.x = PITCH.right + 34; state.ball.y = GOAL.top + 30;
    const beatenGk = state.players.find((q) => q.team === 1 && q.role === 'GK');
    beatenGk.x = 1128; beatenGk.y = 438; beatenGk.dive = 1; beatenGk.diveDir = 1;
    state.lastScorer = carrier;
    for (const p of state.players) if (p.team === 0) p.celebrate = 1;
    burst(state, state.ball.x, state.ball.y, ['#f2542d', '#ffd166', '#ffffff', '#57cc99'], 150, 1.15);
    for (let i = 0; i < 26; i++) updateParticles(state, 1 / 60);
    showBanner(state, 'GOAL!', 'No. 9 scores for Cinderline FC · 1 - 0', 99);
  } else if (name === 'fulltime') {
    state.cupRound = 2;
    state.foe = CUP_ROUNDS[2];
    state.kits[1] = { name: CUP_ROUNDS[2].foe, short: CUP_ROUNDS[2].short, shirt: CUP_ROUNDS[2].shirt, shirtDark: CUP_ROUNDS[2].shirtDark, trim: CUP_ROUNDS[2].trim, shorts: CUP_ROUNDS[2].shorts };
    state.score = [3, 1];
    state.clock = state.matchSeconds;
    state.stats = [
      { shots: 11, onTarget: 7, passes: 84, tackles: 9, possession: 104 },
      { shots: 6, onTarget: 3, passes: 61, tackles: 7, possession: 76 },
    ];
    enterFulltime();
    state.bannerT = 0;
  }
  state.excitement = 0.85;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

attachInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.h,
  };
});
window.addEventListener('keydown', initAudio, { once: true });
canvas.addEventListener('mousedown', initAudio);

if (shotScene) setupShotScene(shotScene);

// Small read-only hook so automated play-tests can see the match state.
window.__emberCup = () => ({
  phase: state.phase,
  score: [...state.score],
  clock: Math.round(state.clock),
  ownerTeam: state.ball.owner ? state.ball.owner.team : -1,
  ball: { x: Math.round(state.ball.x), y: Math.round(state.ball.y) },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shotScene) update(dt);
  render(ctx, state);
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
