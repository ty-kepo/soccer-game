// Team AI: formation movement, pressing, dribbling, passing and shooting.
import { PITCH, CENTER, TEAMS, DIFFICULTY, clamp, dist } from './config.js';
import { playerById, goalkeeper, teamPlayers, say } from './state.js';
import { moveToward, kickBall, nearestPlayer } from './physics.js';

function anchorFor(state, p) {
  const b = state.ball;
  const shiftX = (b.x - CENTER.x) * 0.16;
  const shiftY = (b.y - CENTER.y) * 0.12;
  let x = p.home.x + shiftX;
  let y = p.home.y + shiftY;
  const attacking = b.owner != null && playerById(state, b.owner)?.team === p.team;
  if (attacking && p.role !== 'GK') x += TEAMS[p.team].dir * 55;
  if (!attacking && p.role === 'DF') x -= TEAMS[p.team].dir * 25;
  return { x: clamp(x, PITCH.x + 14, PITCH.x + PITCH.w - 14), y: clamp(y, PITCH.y + 14, PITCH.y + PITCH.h - 14) };
}

export function tryTackle(state, tackler, events) {
  const b = state.ball;
  if (state.kickoffGrace > 0) return false;
  if (b.owner == null || tackler.tackleCd > 0 || tackler.stun > 0) return false;
  const owner = playerById(state, b.owner);
  if (!owner || owner.team === tackler.team) return false;
  if (dist(tackler, owner) > 30) return false;
  const diff = DIFFICULTY[state.difficulty];
  const isAI = tackler.team === 'crimson';
  const chance = isAI ? diff.aiTackle : 0.62;
  tackler.tackleCd = 1.1;
  events.push({ type: 'tackle', player: tackler.id });
  if (state.rng() < chance) {
    b.owner = null;
    b.vx = (state.rng() - 0.5) * 160; b.vy = (state.rng() - 0.5) * 160;
    b.lastTouch = tackler.team;
    owner.stun = 0.45;
    tackler.kickCd = 0.05;
    state.stats.tackles++;
    say(state, tackler.team === 'gold' ? 'Great tackle! Ball won!' : 'Tackled! Crimson steal it!');
    return true;
  }
  tackler.stun = 0.5;
  say(state, 'The tackle misses — play on!');
  return false;
}

function aiShoot(state, shooter, events) {
  const diff = DIFFICULTY[state.difficulty];
  const goalX = TEAMS[shooter.team].goalX;
  const corner = state.rng() < 0.5 ? -1 : 1;
  const aimY = CENTER.y + corner * (34 + state.rng() * 20) * diff.shootSkill
    + (state.rng() - 0.5) * (1 - diff.shootSkill) * 90;
  const d = Math.hypot(goalX - state.ball.x, aimY - state.ball.y);
  const speed = clamp(420 + d * 0.55, 460, 760);
  kickBall(state, shooter, goalX, aimY, speed, 0.7);
  state.stats.shots[shooter.team]++;
  events.push({ type: 'shoot', team: shooter.team });
  say(state, shooter.team === 'crimson' ? 'Crimson shoot!' : 'Shot on goal!');
}

function aiPass(state, passer, events) {
  const mates = teamPlayers(state, passer.team).filter((p) => p.id !== passer.id && p.role !== 'GK');
  if (!mates.length) return;
  const dir = TEAMS[passer.team].dir;
  mates.sort((a, b2) => ((b2.x - a.x) * dir) - 0);
  // Prefer a forward mate, sometimes switch play sideways.
  const target = state.rng() < 0.7 ? mates[0] : mates[Math.floor(state.rng() * mates.length)];
  const lead = 26;
  const tx = target.x + dir * lead, ty = target.y + (state.rng() - 0.5) * 16;
  const d = Math.hypot(tx - state.ball.x, ty - state.ball.y);
  kickBall(state, passer, tx, ty, clamp(240 + d * 1.15, 280, 560));
  state.ball.receiver = target.id;
  events.push({ type: 'pass', team: passer.team });
}

function updateCarrierAI(state, carrier, dt, events) {
  const diff = DIFFICULTY[state.difficulty];
  const team = TEAMS[carrier.team];
  const goalX = team.goalX;
  const distGoal = Math.abs(goalX - carrier.x);
  const nearestOpp = nearestPlayer(state, carrier.team === 'gold' ? 'crimson' : 'gold', carrier.x, carrier.y, true);
  const pressured = nearestOpp && dist(nearestOpp, carrier) < 78;

  if (carrier.role === 'GK') {
    if (carrier.kickCd <= 0) { aiPass(state, carrier, events); carrier.kickCd = 0.8; }
    return;
  }
  if (distGoal < 240 && Math.abs(carrier.y - CENTER.y) < 175) {
    if (carrier.kickCd <= 0) { aiShoot(state, carrier, events); carrier.kickCd = 0.9; return; }
  }
  if (pressured && state.rng() < dt * 2.2) { aiPass(state, carrier, events); return; }
  // Dribble toward goal, veering away from the nearest opponent.
  let ty = CENTER.y + Math.sin(state.time * 1.3 + carrier.id) * 60;
  if (nearestOpp && dist(nearestOpp, carrier) < 90) ty = carrier.y + (carrier.y < nearestOpp.y ? -70 : 70);
  moveToward(carrier, goalX, clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30), carrier.speed * diff.aiSpeed * 0.92, dt);
}

function updateGoalkeeper(state, gk, dt) {
  const diff = DIFFICULTY[state.difficulty];
  const b = state.ball;
  const lineX = TEAMS[gk.team].ownGoalX + TEAMS[gk.team].dir * 20;
  const owner = b.owner != null ? playerById(state, b.owner) : null;
  if (owner && owner.id === gk.id) return; // distribution handled by carrier AI
  const ballSpeed = Math.hypot(b.vx, b.vy);
  let ty = CENTER.y + (b.y - CENTER.y) * 0.72;
  let tx = lineX;
  // Rush a slow loose ball near the box.
  if (b.owner == null && ballSpeed < 200 && Math.abs(b.x - lineX) < 120 && Math.abs(b.y - CENTER.y) < 150) {
    tx = b.x; ty = b.y;
  }
  // Shot reaction: dive toward the predicted crossing point.
  if (b.owner == null && ballSpeed > 260) {
    const towardGoal = gk.team === 'gold' ? b.vx < -40 : b.vx > 40;
    if (towardGoal) {
      const t = Math.abs((lineX - b.x) / (b.vx || 1));
      ty = clamp(b.y + b.vy * t * diff.gkReact, CENTER.y - 58, CENTER.y + 58);
      tx = lineX + TEAMS[gk.team].dir * 8;
    }
  }
  moveToward(gk, tx, ty, diff.gkSpeed, dt);
}

export function updateAI(state, dt, events) {
  const diff = DIFFICULTY[state.difficulty];
  const b = state.ball;
  const owner = b.owner != null ? playerById(state, b.owner) : null;

  for (const p of state.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.stun = Math.max(0, p.stun - dt);
    if (p.stun > 0) continue;

    if (p.role === 'GK') { updateGoalkeeper(state, p, dt); continue; }
    if (p.id === state.controlledId && p.team === 'gold') continue; // human
    if (owner && owner.id === p.id) { updateCarrierAI(state, p, dt, events); continue; }

    // Receiver runs to meet a pass.
    if (b.receiver === p.id && b.owner == null) {
      moveToward(p, b.x + b.vx * 0.12, b.y + b.vy * 0.12, p.speed * 1.02, dt);
      continue;
    }

    const myTeamHasBall = owner && owner.team === p.team;
    const loose = b.owner == null;

    if (loose) {
      const chaser = nearestPlayer(state, p.team, b.x, b.y, true);
      if (chaser && chaser.id === p.id) {
        moveToward(p, b.x, b.y, p.speed * (p.team === 'crimson' ? diff.aiSpeed : 0.98), dt);
        continue;
      }
    }

    if (owner && !myTeamHasBall) {
      // Pressing: nearest (and second nearest on higher levels) hunt the ball.
      const mates = teamPlayers(state, p.team).filter((q) => q.role !== 'GK')
        .sort((a, b2) => dist(a, owner) - dist(b2, owner));
      const rank = mates.findIndex((q) => q.id === p.id);
      const pressCount = p.team === 'crimson' ? diff.press : 2;
      if (rank < pressCount && state.kickoffGrace <= 0) {
        moveToward(p, owner.x, owner.y, p.speed * (p.team === 'crimson' ? diff.aiSpeed : 0.95), dt);
        if (p.team === 'crimson') tryTackle(state, p, events);
        continue;
      }
    }

    const a = anchorFor(state, p);
    moveToward(p, a.x, a.y, p.speed * 0.78, dt);
  }

  // Crimson carrier AI when the human is not involved.
  if (owner && owner.team === 'crimson' && owner.role !== 'GK') {
    // updateCarrierAI already ran above via the loop.
  }
  void goalkeeper;
}
