// Golden Boot Stadium — main loop, player control and match flow.
import { PITCH, CENTER, MATCH_SECONDS, TEAMS, clamp, dist } from './config.js';
import { createMatch, resetKickoff, createShootout, playerById, setBanner, say } from './state.js';
import { updateBall, handleOut, kickBall, separatePlayers, nearestPlayer } from './physics.js';
import { updateAI, tryTackle } from './ai.js';
import { draw } from './render.js';
import { initInput, moveVector, sprinting, mouse, consumeClick, keys } from './input.js';
import { shootoutAction, updateShootout, zoneFromPoint } from './shootout.js';
import { sfx, ensureAudio } from './sound.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261208);
let state = createMatch('pro', seed);
const shot = params.get('shot');
if (shot) applyShot(state, shot);

function controlled() {
  return playerById(state, state.controlledId);
}

function ballOwner() {
  return state.ball.owner != null ? playerById(state, state.ball.owner) : null;
}

function startMatch(difficulty) {
  const muted = state.muted;
  state = createMatch(difficulty || state.difficulty, seed);
  state.muted = muted;
  state.phase = 'play';
  setBanner(state, 'KICK OFF!', 'Golden Boot FC vs Crimson Rovers', 1.6);
  say(state, 'And we are underway under the lights!');
  sfx('whistle', state.muted);
  ensureAudio();
}

function switchPlayer() {
  const b = state.ball;
  const mates = state.players.filter((p) => p.team === 'gold' && p.role !== 'GK')
    .sort((a, b2) => dist(a, b) - dist(b2, b));
  const cur = mates.findIndex((p) => p.id === state.controlledId);
  const next = mates[(cur + 1) % mates.length];
  if (next) state.controlledId = next.id;
}

function autoSwitch() {
  const owner = ballOwner();
  if (owner && owner.team === 'gold') { state.controlledId = owner.id; return; }
  const nearest = nearestPlayer(state, 'gold', state.ball.x, state.ball.y, true);
  if (nearest) state.controlledId = nearest.id;
}

function aimPoint() {
  if (mouse.used) return { x: mouse.x, y: mouse.y };
  const p = controlled();
  const mv = moveVector();
  const gx = TEAMS.gold.goalX;
  if (mv.active) return { x: p.x + mv.x * 300, y: p.y + mv.y * 300 };
  return { x: gx, y: CENTER.y + (p.y < CENTER.y ? 34 : -34) };
}

function playerPass() {
  const p = controlled();
  const owner = ballOwner();
  if (!p || !owner || owner.id !== p.id) return;
  const aim = aimPoint();
  const mates = state.players.filter((q) => q.team === 'gold' && q.id !== p.id && q.role !== 'GK');
  mates.sort((a, b2) => {
    const da = Math.atan2(a.y - p.y, a.x - p.x), db = Math.atan2(b2.y - p.y, b2.x - p.x);
    const want = Math.atan2(aim.y - p.y, aim.x - p.x);
    return Math.abs(da - want) - Math.abs(db - want);
  });
  const target = mates[0];
  if (!target) return;
  const tx = target.x + target.vx * 0.18, ty = target.y + target.vy * 0.18;
  const d = Math.hypot(tx - state.ball.x, ty - state.ball.y);
  kickBall(state, p, tx, ty, clamp(250 + d * 1.2, 290, 580));
  state.ball.receiver = target.id;
  sfx('pass', state.muted);
  say(state, 'Neat pass into space.');
}

function playerShoot() {
  const p = controlled();
  const owner = ballOwner();
  if (!p || !owner || owner.id !== p.id) return;
  const aim = aimPoint();
  const power = state.power;
  const speed = 380 + power * 430;
  const lift = power > 0.8 ? (power - 0.8) * 2.4 : 0.25;
  kickBall(state, p, aim.x, aim.y, speed, lift);
  state.stats.shots.gold++;
  sfx('kick', state.muted);
  say(state, power > 0.85 ? 'He absolutely leathers it!' : 'Shot from Golden Boot!');
  state.power = 0; state.charging = false;
}

function onGoal(team) {
  state.score[team]++;
  state.lastScorer = team;
  state.phase = 'goal';
  state.goalT = 2.6;
  const scorer = team === 'gold' ? 'Golden Boot FC' : 'Crimson Rovers';
  setBanner(state, team === 'gold' ? 'GOAL!' : 'GOAL — CRIMSON', `${scorer} score! ${state.score.gold}–${state.score.crimson}`, 2.6);
  say(state, team === 'gold' ? 'GOAL! The crowd goes wild!' : 'Crimson score. Heads up, Gold!');
  sfx('goal', state.muted);
  sfx('whistle', state.muted);
  spawnConfetti(team === 'gold' ? 90 : 30);
}

function spawnConfetti(n) {
  const colors = ['#ffd23f', '#51cf66', '#4cc9f0', '#ff8fa3', '#ffffff'];
  for (let i = 0; i < n; i++) {
    state.confetti.push({
      x: 200 + state.rng() * 880, y: -10 - state.rng() * 120,
      vx: (state.rng() - 0.5) * 60, vy: 90 + state.rng() * 130,
      rot: state.rng() * 6, vr: (state.rng() - 0.5) * 8,
      color: colors[Math.floor(state.rng() * colors.length)],
    });
  }
}

function fullTime() {
  sfx('whistle', state.muted);
  if (state.score.gold === state.score.crimson) {
    createShootout(state);
    state.phase = 'shootout';
    setBanner(state, 'FULL TIME — LEVEL!', 'The Golden Boot shootout decides it', 2.4);
    say(state, 'Level at full time! Penalties will decide the trophy.');
  } else {
    state.winner = state.score.gold > state.score.crimson ? 'gold' : 'crimson';
    state.phase = 'end';
    if (state.winner === 'gold') spawnConfetti(140);
    say(state, state.winner === 'gold' ? 'Full time! Golden Boot are champions!' : 'Full time. Crimson take it this time.');
  }
}

function updatePlayer(dt) {
  const p = controlled();
  if (!p || p.stun > 0) return;
  const mv = moveVector();
  const owner = ballOwner();
  const hasBall = owner && owner.id === p.id;
  if (mv.active) {
    const speed = p.speed * (sprinting() ? 1.32 : 1) * (hasBall ? 0.92 : 1);
    p.vx = mv.x * speed; p.vy = mv.y * speed;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.face = mv.x !== 0 ? Math.sign(mv.x) : p.face;
    p.runPhase += dt * speed * 0.055;
    p.x = clamp(p.x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
    p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  } else {
    p.vx = 0; p.vy = 0;
  }
  if (state.charging) {
    state.power = clamp(state.power + dt * 1.15, 0, 1);
    const aim = aimPoint();
    state.aimX = aim.x; state.aimY = aim.y;
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'kick' || e.type === 'shoot') sfx('kick', state.muted);
    if (e.type === 'pass') sfx('pass', state.muted);
    if (e.type === 'tackle') sfx('tackle', state.muted);
    if (e.type === 'save') sfx('save', state.muted);
    if (e.type === 'post') sfx('post', state.muted);
  }
}

function update(dt) {
  state.time += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.hintT = Math.max(0, state.hintT - dt);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < 740);
  if (state.paused) return;

  if (state.phase === 'goal') {
    // The match clock keeps running through the celebration, as in a
    // real match; full time is called once the kickoff would restart.
    state.clock = Math.min(MATCH_SECONDS, state.clock + dt);
    state.goalT -= dt;
    if (state.goalT <= 0) {
      if (state.clock >= MATCH_SECONDS) { fullTime(); return; }
      // Kickoff goes to the team that conceded the goal.
      resetKickoff(state, state.lastScorer === 'gold' ? 'crimson' : 'gold');
      state.phase = 'play';
      sfx('whistle', state.muted);
    }
    return;
  }
  if (state.phase === 'restart') {
    state.clock = Math.min(MATCH_SECONDS, state.clock + dt);
    state.restartT -= dt;
    if (state.restartT <= 0) {
      if (state.clock >= MATCH_SECONDS) { fullTime(); return; }
      state.phase = 'play';
    }
    return;
  }
  if (state.phase === 'shootout') {
    updateShootout(state, dt);
    if (state.phase === 'end' && state.winner === 'gold') spawnConfetti(120);
    return;
  }
  if (state.phase !== 'play') return;

  state.clock += dt;
  state.kickoffGrace = Math.max(0, (state.kickoffGrace || 0) - dt);
  if (state.clock >= MATCH_SECONDS) { state.clock = MATCH_SECONDS; fullTime(); return; }

  const events = [];
  updatePlayer(dt);
  updateAI(state, dt, events);
  separatePlayers(state);
  autoSwitch();
  const result = updateBall(state, dt, events);
  handleEvents(events);
  if (result === 'goal-gold') onGoal('gold');
  else if (result === 'goal-crimson') onGoal('crimson');
  else if (result === 'out-side' || result === 'out-end') handleOut(state, result);

  if (statusEl) {
    statusEl.textContent = `Golden Boot ${state.score.gold}, Crimson ${state.score.crimson}, clock ${Math.floor(state.clock)} of ${MATCH_SECONDS} seconds. ${state.comment}`;
  }
}

function menuClick(x, y) {
  const ids = ['amateur', 'pro', 'legend'];
  ids.forEach((id, i) => {
    const bx = 1280 / 2 - 330 + i * 230;
    if (x >= bx && x <= bx + 200 && y >= 370 && y <= 426) {
      state.difficulty = id;
      sfx('click', state.muted);
    }
  });
  if (x >= 1280 / 2 - 130 && x <= 1280 / 2 + 130 && y >= 460 && y <= 524) startMatch(state.difficulty);
}

function onAction(kind, key) {
  ensureAudio();
  if (kind === 'keydown') {
    if (key === 'm') { state.muted = !state.muted; return; }
    if (state.phase === 'menu') {
      if (key === 'enter' || key === ' ') startMatch(state.difficulty);
      if (key === '1') state.difficulty = 'amateur';
      if (key === '2') state.difficulty = 'pro';
      if (key === '3') state.difficulty = 'legend';
      return;
    }
    if (state.phase === 'end') {
      if (key === 'enter' || key === ' ') startMatch(state.difficulty);
      if (key === 'escape') { state = createMatch(state.difficulty, seed); }
      return;
    }
    if (key === 'p' || key === 'escape') { state.paused = !state.paused; return; }
    if (key === 'r') { startMatch(state.difficulty); return; }
    if (state.phase === 'shootout') {
      if (key === ' ') shootoutAction(state, 'charge-start');
      const zoneKeys = { '1': [0, 0], '2': [1, 0], '3': [2, 0], '4': [0, 1], '5': [1, 1], '6': [2, 1], '7': [0, 2], '8': [1, 2], '9': [2, 2] };
      if (zoneKeys[key]) {
        const [col, row] = zoneKeys[key];
        shootoutAction(state, 'dive-zone', { zone: { col, row } });
      }
      return;
    }
    if (state.phase !== 'play' || state.paused) return;
    if (key === 'q') switchPlayer();
    if (key === 'x' || key === 'j') {
      const owner = ballOwner();
      if (owner && owner.team === 'gold') playerPass();
      else {
        const events = [];
        if (tryTackle(state, controlled(), events)) autoSwitch();
        handleEvents(events);
      }
    }
    if (key === ' ') {
      const owner = ballOwner();
      if (owner && owner.team === 'gold') { state.charging = true; state.power = 0; }
    }
  }
  if (kind === 'keyup' && key === ' ') {
    if (state.phase === 'shootout') shootoutAction(state, 'charge-release');
    else if (state.charging) playerShoot();
  }
  if (kind === 'mousedown') {
    if (state.phase === 'menu') { menuClick(mouse.x, mouse.y); return; }
    if (state.phase === 'end') {
      if (mouse.x >= 490 && mouse.x <= 790 && mouse.y >= 500 && mouse.y <= 558) startMatch(state.difficulty);
      return;
    }
    if (state.phase === 'shootout') {
      const so = state.shootout;
      if (so.phase === 'aim') shootoutAction(state, 'charge-start');
      else if (so.phase === 'keep') shootoutAction(state, 'dive', { x: mouse.x, y: mouse.y });
      return;
    }
    if (state.phase === 'play') {
      const owner = ballOwner();
      if (owner && owner.team === 'gold') { state.charging = true; state.power = 0; }
    }
  }
  if (kind === 'mouseup') {
    if (state.phase === 'shootout') shootoutAction(state, 'charge-release');
    else if (state.charging && state.phase === 'play') playerShoot();
  }
}

initInput(canvas, onAction);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (state.phase === 'shootout' && state.shootout && state.shootout.phase === 'aim') {
    shootoutAction(state, 'aim', { x: mouse.x, y: mouse.y });
  }
  if (shot) {
    // Screenshot presets hold a lively but stable scene.
    state.time += dt;
    draw(ctx, state);
  } else {
    update(dt);
    draw(ctx, state);
  }
  consumeClick();
  void keys;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for the headless play-test (not used in normal play).
window.__gb = {
  get state() { return state; },
  startMatch,
  setState(next) { state = next; },
  createMatch,
  update,
  onGoal,
  fullTime,
  zoneFromPoint,
  playerShoot,
  playerPass,
  simulate(seconds, step = 1 / 30) {
    const steps = Math.floor(seconds / step);
    for (let i = 0; i < steps; i++) update(step);
    return state;
  },
};
