// The Golden Boot penalty shootout: five kicks each, sudden death after.
// The AI keeper learns the player's favourite zones; when the player keeps
// goal, the AI shooter's run-up leaks a tell that fades on higher levels.
import { DIFFICULTY, clamp } from './config.js';
import { keeperLeanFor } from './state.js';
import { sfx } from './sound.js';

export const SHOOT_GOAL = { x: 340, y: 150, w: 600, h: 300 };

export function zoneCenter(col, row) {
  return {
    x: SHOOT_GOAL.x + (col + 0.5) * (SHOOT_GOAL.w / 3),
    y: SHOOT_GOAL.y + (row + 0.5) * (SHOOT_GOAL.h / 3),
  };
}

export function zoneFromPoint(x, y) {
  const col = clamp(Math.floor((x - SHOOT_GOAL.x) / (SHOOT_GOAL.w / 3)), 0, 2);
  const row = clamp(Math.floor((y - SHOOT_GOAL.y) / (SHOOT_GOAL.h / 3)), 0, 2);
  return { col, row };
}

function shootoutWinner(so) {
  const g = so.kicks.gold, c = so.kicks.crimson;
  const gs = g.filter(Boolean).length, cs = c.filter(Boolean).length;
  const gLeft = 5 - g.length, cLeft = 5 - c.length;
  if (g.length <= 5 && c.length <= 5) {
    if (gs > cs + cLeft) return 'gold';
    if (cs > gs + gLeft) return 'crimson';
    if (g.length === 5 && c.length === 5 && gs !== cs) return gs > cs ? 'gold' : 'crimson';
    return null;
  }
  // Sudden death: compare after both have taken the same number of kicks.
  if (g.length === c.length && gs !== cs) return gs > cs ? 'gold' : 'crimson';
  return null;
}

function pickKeeperZone(state) {
  const so = state.shootout;
  const diff = DIFFICULTY[state.difficulty];
  const lean = keeperLeanFor(so.playerZones, diff.keeperLearn);
  so.keeperLean = lean;
  if (lean && state.rng() < lean.weight) return { ...lean.zone };
  // Keepers favour the corners and low shots.
  const bag = [
    { col: 0, row: 2 }, { col: 2, row: 2 }, { col: 0, row: 0 }, { col: 2, row: 0 },
    { col: 1, row: 2 }, { col: 0, row: 1 }, { col: 2, row: 1 }, { col: 1, row: 1 },
  ];
  return bag[Math.floor(state.rng() * bag.length)];
}

function resolvePlayerKick(state) {
  const so = state.shootout;
  const zone = { ...so.aim };
  const keeper = pickKeeperZone(state);
  so.keeperZone = keeper;
  so.shotZone = zone;
  so.playerZones.push(zone);
  const power = so.power; // 0..1, sweet spot near 0.62
  let scored;
  if (power > 0.92) {
    scored = false; // blazed over the bar
    so.message = 'Over the bar! Too much power!';
  } else if (keeper.col === zone.col && keeper.row === zone.row) {
    const corner = zone.col !== 1 && zone.row !== 1;
    scored = corner && power > 0.55 && state.rng() < 0.3;
    so.message = scored ? 'In off the post — the keeper nearly had it!' : 'Saved! The keeper read it!';
  } else if (Math.abs(keeper.col - zone.col) + Math.abs(keeper.row - zone.row) === 1 && power < 0.3) {
    scored = state.rng() < 0.45;
    so.message = scored ? 'Scored — just beyond the fingertips!' : 'Too weak — the keeper smothers it!';
  } else {
    scored = true;
    so.message = zone.col === 1 && zone.row === 1 ? 'Straight down the middle — scored!' : 'Top bins! What a penalty!';
  }
  so.scored = scored;
  so.kicks.gold.push(scored);
  so.phase = 'flight';
  so.flightT = 0;
  sfx('kick', state.muted);
}

function startAiKick(state) {
  const so = state.shootout;
  const diff = DIFFICULTY[state.difficulty];
  const bag = [
    { col: 0, row: 2 }, { col: 2, row: 2 }, { col: 0, row: 0 }, { col: 2, row: 0 },
    { col: 1, row: 2 }, { col: 0, row: 1 }, { col: 2, row: 1 },
  ];
  so.shotZone = bag[Math.floor(state.rng() * bag.length)];
  // The run-up tell: usually honest, sometimes a bluff. Fainter on Legend.
  const honest = state.rng() < 0.55 + diff.tell * 0.3;
  if (honest) {
    so.tell = { col: so.shotZone.col, row: state.rng() < 0.6 ? so.shotZone.row : 1 };
  } else {
    so.tell = { col: 2 - so.shotZone.col, row: 1 };
  }
  so.phase = 'keep';
  so.diveZone = null;
  so.message = 'Your turn in goal! Watch the run-up, then click a zone to dive.';
}

function resolveAiKick(state, dive) {
  const so = state.shootout;
  const diff = DIFFICULTY[state.difficulty];
  so.diveZone = dive;
  so.keeperZone = dive;
  const z = so.shotZone;
  let scored;
  if (dive.col === z.col && dive.row === z.row) {
    scored = state.rng() < diff.shootSkill * 0.22;
    so.message = scored ? 'You guessed right, but the shot was unstoppable!' : 'SAVED! Brilliant stop!';
  } else if (Math.abs(dive.col - z.col) + Math.abs(dive.row - z.row) === 1) {
    scored = state.rng() < 0.72;
    so.message = scored ? 'So close — it squeezes past your glove!' : 'Fingertips! You keep it out!';
  } else {
    scored = state.rng() > 0.06; // rare AI miss wide
    so.message = scored ? 'Scored. Wrong way, keeper!' : 'Wide! Crimson miss the target!';
  }
  so.scored = scored;
  so.kicks.crimson.push(scored);
  so.phase = 'flight';
  so.flightT = 0;
  sfx('kick', state.muted);
}

export function shootoutAction(state, kind, payload = {}) {
  const so = state.shootout;
  if (!so) return;
  if (kind === 'aim' && so.phase === 'aim') so.aim = zoneFromPoint(payload.x, payload.y);
  if (kind === 'charge-start' && so.phase === 'aim') { so.charging = true; so.power = 0; }
  if (kind === 'charge-release' && so.phase === 'aim' && so.charging) {
    so.charging = false;
    resolvePlayerKick(state);
  }
  if (kind === 'dive' && so.phase === 'keep') {
    resolveAiKick(state, zoneFromPoint(payload.x, payload.y));
  }
  if (kind === 'dive-zone' && so.phase === 'keep') {
    resolveAiKick(state, payload.zone);
  }
}

export function updateShootout(state, dt) {
  const so = state.shootout;
  if (!so) return;
  if (so.phase === 'aim' && so.charging) {
    so.power = clamp(so.power + dt * 0.85, 0, 1);
  }
  if (so.phase === 'flight') {
    so.flightT += dt * 2.6;
    const target = zoneCenter(so.shotZone.col, so.shotZone.row);
    const overBar = so.turn === 'gold' && so.power > 0.92 && !so.scored;
    so.ballX = target.x;
    so.ballY = overBar ? SHOOT_GOAL.y - 40 : target.y;
    if (so.flightT >= 1) {
      so.phase = 'result';
      so.resultT = 1.5;
      if (so.scored) sfx('goal', state.muted); else sfx('save', state.muted);
    }
  }
  if (so.phase === 'result') {
    so.resultT -= dt;
    if (so.resultT > 0) return;
    const winner = shootoutWinner(so);
    if (winner) {
      state.winner = winner;
      state.phase = 'end';
      so.message = winner === 'gold' ? 'You win the shootout — Golden Boot champions!' : 'Crimson take the shootout.';
      return;
    }
    // Next kick.
    so.power = 0; so.charging = false; so.scored = null;
    so.keeperZone = null; so.shotZone = null; so.diveZone = null;
    if (so.turn === 'gold') {
      so.turn = 'crimson';
      startAiKick(state);
    } else {
      so.turn = 'gold';
      so.round = so.kicks.gold.length + 1;
      so.phase = 'aim';
      const lean = keeperLeanFor(so.playerZones, DIFFICULTY[state.difficulty].keeperLearn);
      so.keeperLean = lean;
      so.message = lean
        ? 'The keeper is reading your pattern — vary your corner!'
        : (so.round > 5 ? 'Sudden death! Score to stay alive.' : 'Your kick. Aim, hold for power, release to shoot.');
    }
  }
}

export function shootoutScore(so) {
  return {
    gold: so.kicks.gold.filter(Boolean).length,
    crimson: so.kicks.crimson.filter(Boolean).length,
  };
}
