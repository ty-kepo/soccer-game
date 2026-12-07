// Match state: teams, ball, clock, score, banners and the shootout record.
import { PITCH, CENTER, FORMATION, TEAMS, makeRng } from './config.js';

let nextId = 1;

function makePlayer(teamId, slot) {
  const team = TEAMS[teamId];
  const f = FORMATION[slot];
  const fx = team.dir === 1 ? f.fx : 1 - f.fx;
  const home = { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
  return {
    id: nextId++, team: teamId, slot, role: f.role,
    x: home.x, y: home.y, home, vx: 0, vy: 0,
    face: team.dir, speed: f.role === 'GK' ? 170 : 215,
    tackleCd: 0, stun: 0, kickCd: 0, runPhase: Math.random() * 6,
    target: { ...home },
  };
}

export function createMatch(difficulty = 'pro', seed = 20261208) {
  nextId = 1;
  const players = [];
  for (let i = 0; i < 5; i++) players.push(makePlayer('gold', i));
  for (let i = 0; i < 5; i++) players.push(makePlayer('crimson', i));
  const state = {
    phase: 'menu', // menu | play | goal | restart | shootout | end
    difficulty,
    rng: makeRng(seed),
    players,
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, owner: null, lastTouch: null, lift: 0, spin: 0, receiver: null },
    score: { gold: 0, crimson: 0 },
    clock: 0,
    controlledId: null,
    power: 0, charging: false,
    banner: '', bannerSub: '', bannerT: 0,
    comment: 'Welcome to Golden Boot Stadium!',
    goalT: 0, restartT: 0, restartKind: '',
    confetti: [],
    muted: false,
    stats: { shots: { gold: 0, crimson: 0 }, saves: { gold: 0, crimson: 0 }, tackles: 0 },
    shootout: null,
    winner: null,
    time: 0,
    paused: false,
    hint: 'Move with WASD or arrows. Hold SPACE to charge a shot!',
    hintT: 8,
  };
  resetKickoff(state, 'gold');
  return state;
}

export function teamPlayers(state, teamId) {
  return state.players.filter((p) => p.team === teamId);
}

export function goalkeeper(state, teamId) {
  return state.players.find((p) => p.team === teamId && p.role === 'GK');
}

export function playerById(state, id) {
  return state.players.find((p) => p.id === id) || null;
}

export function resetKickoff(state, toTeam) {
  for (const p of state.players) {
    p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0;
    p.tackleCd = 0; p.stun = 0; p.kickCd = 0;
    p.face = TEAMS[p.team].dir;
    p.target = { ...p.home };
  }
  state.ball.x = CENTER.x; state.ball.y = CENTER.y;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.lift = 0;
  const fw = state.players.find((p) => p.team === toTeam && p.role === 'FW');
  state.ball.owner = fw.id;
  state.ball.lastTouch = toTeam;
  state.ball.receiver = null;
  state.controlledId = fw.id;
  state.power = 0; state.charging = false;
  // Brief grace after kickoff so the receiver is not tackled instantly.
  state.kickoffGrace = 1.4;
}

export function setBanner(state, text, sub = '', seconds = 2.2) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerT = seconds;
}

export function say(state, text) {
  state.comment = text;
}

// --- Penalty shootout (the Golden Boot tie-breaker) -----------------------
export function createShootout(state) {
  state.shootout = {
    round: 1, // 1..5, then sudden death
    turn: 'gold', // whose kick it is
    kicks: { gold: [], crimson: [] }, // true = scored
    phase: 'aim', // aim | flight | result | keep
    aim: { col: 1, row: 1 },
    power: 0, charging: false,
    keeperZone: null, shotZone: null, scored: null,
    resultT: 0, flightT: 0,
    playerZones: [], // zones the player has shot at (keeper learning)
    keeperLean: null, // zone the AI keeper is leaning toward, if any
    tell: null, // hinted zone when the player is keeping goal
    diveZone: null,
    message: 'Penalty shootout! Aim with the mouse, hold SPACE for power.',
    ballX: 0, ballY: 0,
  };
  return state.shootout;
}

// The AI keeper studies the player's last kicks: repeat a zone twice and
// the keeper starts leaning that way. Returns {zone, weight} or null.
export function keeperLeanFor(zones, learn) {
  if (!zones || zones.length < 2) return null;
  const last = zones[zones.length - 1];
  const prev = zones[zones.length - 2];
  const sameZone = last.col === prev.col && last.row === prev.row;
  const sameCol = last.col === prev.col;
  if (sameZone) return { zone: { ...last }, weight: Math.min(0.85, 0.45 + learn * 0.4), kind: 'zone' };
  if (sameCol) return { zone: { col: last.col, row: 1 }, weight: 0.25 + learn * 0.3, kind: 'column' };
  return null;
}
