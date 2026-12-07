// Movement, ball physics, goals and restarts.
import { PITCH, GOAL, CENTER, PLAYER_R, BALL_R, TEAMS, DIFFICULTY, clamp, dist } from './config.js';
import { playerById, goalkeeper, setBanner, say } from './state.js';

export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx = 0; p.vy = 0; return d; }
  const sp = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.face = dx >= 0 ? 1 : -1;
  p.runPhase += dt * sp * 0.055;
  clampToPitch(p, 8);
  return d;
}

export function clampToPitch(p, pad = 0) {
  p.x = clamp(p.x, PITCH.x - 6 + pad * 0, PITCH.x + PITCH.w + 6);
  p.y = clamp(p.y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
}

export function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
}

export function giveBall(state, player) {
  state.ball.owner = player.id;
  state.ball.lastTouch = player.team;
  state.ball.receiver = null;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.lift = 0;
  if (player.team === 'gold') state.controlledId = player.id;
}

export function kickBall(state, from, tx, ty, speed, lift = 0) {
  const dx = tx - state.ball.x, dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.owner = null;
  state.ball.lastTouch = from.team;
  state.ball.lift = lift;
  from.kickCd = 0.35;
}

// Returns 'goal-gold' | 'goal-crimson' | 'out' | null after moving the ball.
export function updateBall(state, dt, events) {
  const b = state.ball;
  if (b.owner != null) {
    const owner = playerById(state, b.owner);
    if (!owner) { b.owner = null; return null; }
    const lead = 17;
    b.x = owner.x + owner.face * lead * 0.7 + owner.vx * 0.03;
    b.y = owner.y + 9 + owner.vy * 0.03;
    b.spin += dt * 6;
    return null;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.spin += dt * Math.hypot(b.vx, b.vy) * 0.06;
  const fr = Math.pow(0.32, dt); // rolling friction
  b.vx *= fr; b.vy *= fr;
  b.lift = Math.max(0, b.lift - dt * 2.2);

  // Goal posts: bounce off the post edges.
  const mouthTop = CENTER.y - GOAL.mouth / 2;
  const mouthBot = CENTER.y + GOAL.mouth / 2;
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    if (Math.abs(b.x - gx) < BALL_R + 3) {
      for (const py of [mouthTop, mouthBot]) {
        if (Math.abs(b.y - py) < BALL_R + 4) {
          b.vx = -b.vx * 0.65; b.vy += (b.y < py ? -60 : 60);
          events.push({ type: 'post' });
          say(state, 'Off the post! So close!');
        }
      }
    }
  }

  // Goals.
  if (b.y > mouthTop && b.y < mouthBot) {
    if (b.x < PITCH.x - 4) return 'goal-crimson';
    if (b.x > PITCH.x + PITCH.w + 4) return 'goal-gold';
  }

  // Swept keeper save: a fast shot cannot tunnel through the keeper
  // between frames. The keeper must be in the ball's path to attempt it.
  const speed0 = Math.hypot(b.vx, b.vy);
  if (speed0 > 240) {
    for (const teamId of ['gold', 'crimson']) {
      const gk = goalkeeper(state, teamId);
      const towardGoal = teamId === 'gold' ? b.vx < -60 : b.vx > 60;
      if (!towardGoal) continue;
      const prevX = b.x - b.vx * dt;
      const crossed = (prevX - gk.x) * (b.x - gk.x) <= 0 || Math.abs(b.x - gk.x) < 26;
      if (crossed && Math.abs(b.y - gk.y) < 30) {
        const react = teamId === 'gold' ? 0.88 : 0.55 + DIFFICULTY[state.difficulty].gkReact * 0.38;
        const saveChance = clamp(react - (speed0 - 380) / 1400, 0.35, 0.92);
        if (state.rng() < saveChance) {
          state.stats.saves[teamId]++;
          if (speed0 < 500 && state.rng() < 0.6) {
            giveBall(state, gk);
            events.push({ type: 'save', team: teamId, caught: true });
            say(state, teamId === 'gold' ? 'Caught by your keeper!' : 'The Crimson keeper holds it!');
          } else {
            const away = teamId === 'gold' ? 1 : -1;
            b.vx = away * (200 + state.rng() * 150);
            b.vy = (b.y < CENTER.y ? -1 : 1) * (140 + state.rng() * 130);
            b.x = gk.x + away * 20;
            b.lastTouch = teamId;
            events.push({ type: 'save', team: teamId, caught: false });
            say(state, 'Parried away by the keeper!');
          }
          return null;
        }
      }
    }
  }

  // Pickups: a loose ball can be collected (not by the kicker instantly).
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of state.players) {
    if (p.kickCd > 0 || p.stun > 0) continue;
    const reach = p.role === 'GK' ? 26 : 19;
    if (dist(p, b) < reach) {
      if (p.role === 'GK' && speed > 260) {
        // Parry: punch it away unless it is slow enough to catch.
        if (speed < 430 && state.rng() < 0.55) {
          giveBall(state, p);
          state.stats.saves[p.team]++;
          events.push({ type: 'save', team: p.team, caught: true });
          say(state, p.team === 'gold' ? 'Caught by your keeper!' : 'The Crimson keeper holds it!');
        } else {
          const away = p.team === 'gold' ? 1 : -1;
          b.vx = away * (180 + state.rng() * 140);
          b.vy = (b.y < CENTER.y ? -1 : 1) * (120 + state.rng() * 120);
          b.lastTouch = p.team;
          state.stats.saves[p.team]++;
          events.push({ type: 'save', team: p.team, caught: false });
          say(state, 'Parried away by the keeper!');
        }
        return null;
      }
      if (speed < 520) {
        giveBall(state, p);
        events.push({ type: 'pickup', player: p.id });
        return null;
      }
    }
  }

  // Out of play.
  if (b.y < PITCH.y - 6 || b.y > PITCH.y + PITCH.h + 6) return 'out-side';
  if (b.x < PITCH.x - GOAL.depth - 10 || b.x > PITCH.x + PITCH.w + GOAL.depth + 10) return 'out-end';
  return null;
}

export function handleOut(state, kind) {
  const b = state.ball;
  const other = b.lastTouch === 'gold' ? 'crimson' : 'gold';
  if (kind === 'out-side') {
    b.y = clamp(b.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    b.x = clamp(b.x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const taker = nearestPlayer(state, other, b.x, b.y, true);
    placeBallAt(state, taker, b.x, b.y);
    setBanner(state, 'Throw-in', `${TEAMS[other].long} ball`, 1.2);
    say(state, 'Out for a throw-in.');
    return;
  }
  // Beyond a goal line without a goal.
  const leftEnd = b.x < CENTER.x;
  const defending = leftEnd ? 'gold' : 'crimson';
  const attacking = defending === 'gold' ? 'crimson' : 'gold';
  if (b.lastTouch === attacking) {
    const gk = goalkeeper(state, defending);
    placeBallAt(state, gk, gk.x + TEAMS[defending].dir * 26, CENTER.y);
    setBanner(state, 'Goal kick', `${TEAMS[defending].long} restart`, 1.2);
    say(state, 'Wide of the goal — goal kick.');
  } else {
    const cx = leftEnd ? PITCH.x + 12 : PITCH.x + PITCH.w - 12;
    const cy = b.y < CENTER.y ? PITCH.y + 12 : PITCH.y + PITCH.h - 12;
    const taker = nearestPlayer(state, attacking, cx, cy, true);
    placeBallAt(state, taker, cx, cy);
    setBanner(state, 'Corner!', `${TEAMS[attacking].long} corner kick`, 1.4);
    say(state, 'Corner kick — danger in the box!');
  }
}

function placeBallAt(state, player, x, y) {
  player.x = x; player.y = y; player.vx = 0; player.vy = 0;
  state.ball.x = x; state.ball.y = y;
  giveBall(state, player);
  state.phase = 'restart';
  state.restartT = 0.9;
}

export function nearestPlayer(state, teamId, x, y, outfieldOnly = false) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamId) continue;
    if (outfieldOnly && p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
