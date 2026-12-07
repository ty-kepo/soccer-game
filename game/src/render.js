// Canvas rendering: night stadium, striped pitch, two teams, scoreboard,
// clock, banners, the shootout goal view and the trophy celebration.
import { W, H, PITCH, GOAL, CENTER, TEAMS, fmtClock, clamp } from './config.js';
import { playerById } from './state.js';
import { SHOOT_GOAL, zoneCenter, shootoutScore } from './shootout.js';

const CROWD_COLORS = ['#ffd23f', '#e63950', '#4cc9f0', '#f8f9fa', '#90e0a8', '#f4a261'];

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
  // Night sky and stands.
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#0b1026'); sky.addColorStop(1, '#1b2a4a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#101c33'; ctx.fillRect(0, 46, W, 64);
  // Crowd dots that bounce with the match.
  for (let i = 0; i < 220; i++) {
    const x = (i * 53) % W;
    const row = Math.floor(i / 55);
    const y = 58 + row * 13 + Math.sin(state.time * 3 + i * 1.7) * 1.6;
    ctx.fillStyle = CROWD_COLORS[i % CROWD_COLORS.length];
    ctx.globalAlpha = 0.75;
    ctx.fillRect(x, y, 4, 5);
  }
  ctx.globalAlpha = 1;
  // Floodlights.
  for (const fx of [70, W - 70]) {
    const glow = ctx.createRadialGradient(fx, 30, 4, fx, 30, 130);
    glow.addColorStop(0, 'rgba(255,250,200,0.5)'); glow.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 130, 0, 260, 170);
    ctx.fillStyle = '#fff8d6';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) ctx.fillRect(fx - 18 + c * 14, 16 + r * 12, 9, 8);
  }
  // Advertising boards.
  ctx.fillStyle = '#123a5c'; ctx.fillRect(0, PITCH.y + PITCH.h + 12, W, 30);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('GOLDEN BOOT STADIUM  •  GOLDEN BOOT FC  •  CRIMSON ROVERS  •  GOLDEN BOOT STADIUM', W / 2, PITCH.y + PITCH.h + 33);
}

function drawPitch(ctx) {
  // Striped grass.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2f9e44' : '#37b24d';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(CENTER.x, PITCH.y); ctx.lineTo(CENTER.x, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2); ctx.fill();
  // Boxes.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - 120, CENTER.y - 120, 120, 240);
    ctx.strokeRect(side === 0 ? gx : gx - 48, CENTER.y - 62, 48, 124);
    ctx.beginPath(); ctx.arc(gx + dir * 86, CENTER.y, 4, 0, Math.PI * 2); ctx.fill();
    // Goal frame + net.
    const nx = side === 0 ? gx - GOAL.depth : gx;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(nx, CENTER.y - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(nx, CENTER.y - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(nx, CENTER.y - GOAL.mouth / 2 + (GOAL.mouth / 5) * i);
      ctx.lineTo(nx + GOAL.depth, CENTER.y - GOAL.mouth / 2 + (GOAL.mouth / 5) * i);
      ctx.stroke();
    }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  }
  // Corner arcs.
  for (const [cx, cy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  const running = Math.hypot(p.vx, p.vy) > 12;
  const bob = running ? Math.abs(Math.sin(p.runPhase)) * 2.2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // Controlled ring.
  if (p.id === state.controlledId && p.team === 'gold' && state.phase === 'play') {
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 16 + Math.sin(state.time * 6) * 1.5, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30); ctx.lineTo(p.x - 6, p.y - 39); ctx.lineTo(p.x + 6, p.y - 39);
    ctx.closePath(); ctx.fill();
  }
  // Legs.
  const legSwing = running ? Math.sin(p.runPhase) * 6 : 0;
  ctx.strokeStyle = team.shorts; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x - 3, p.y + 4); ctx.lineTo(p.x - 4 + legSwing * 0.5, p.y + 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 3, p.y + 4); ctx.lineTo(p.x + 4 - legSwing * 0.5, p.y + 13); ctx.stroke();
  // Shorts + shirt.
  ctx.fillStyle = team.shorts; ctx.fillRect(p.x - 7, p.y - 1, 14, 7);
  ctx.fillStyle = p.role === 'GK' ? '#20c997' : team.shirt;
  roundRect(ctx, p.x - 8, p.y - 14 - bob, 16, 14, 4); ctx.fill();
  ctx.fillStyle = p.role === 'GK' ? '#0ca678' : team.shirtDark;
  ctx.fillRect(p.x - 8, p.y - 5 - bob, 16, 3);
  // Arms.
  ctx.strokeStyle = team.skin; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(p.x - 8, p.y - 11 - bob); ctx.lineTo(p.x - 12, p.y - 4 - bob + legSwing * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 8, p.y - 11 - bob); ctx.lineTo(p.x + 12, p.y - 4 - bob - legSwing * 0.3); ctx.stroke();
  // Head.
  ctx.fillStyle = team.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 20 - bob, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(p.x, p.y - 23 - bob, 6, Math.PI, Math.PI * 2); ctx.fill();
  if (p.stun > 0) {
    ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✦', p.x, p.y - 32);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  const lift = b.lift * 14;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y - lift, 8 + b.lift * 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#222';
  for (let i = 0; i < 3; i++) {
    const a = b.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 3.6, b.y - lift + Math.sin(a) * 3.6, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aim guide while charging a shot.
  if (state.charging && state.phase === 'play') {
    const owner = playerById(state, b.owner);
    if (owner) {
      ctx.strokeStyle = 'rgba(255,230,109,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(state.aimX ?? b.x + 120, state.aimY ?? b.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,28,0.88)';
  roundRect(ctx, W / 2 - 300, 8, 600, 38, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`GOLD ${state.score.gold}`, W / 2 - 170, 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fmtClock(state.clock), W / 2, 34);
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText(`${state.score.crimson} CRIM`, W / 2 + 170, 34);
  // Commentary line.
  ctx.fillStyle = 'rgba(8,12,28,0.75)';
  roundRect(ctx, W / 2 - 330, H - 34, 660, 26, 8); ctx.fill();
  ctx.fillStyle = '#e9f5ff'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(state.comment, W / 2, H - 16);
  // Power meter.
  if (state.charging || state.power > 0) {
    const bx = W / 2 - 110, by = H - 66;
    ctx.fillStyle = 'rgba(8,12,28,0.85)'; roundRect(ctx, bx - 8, by - 18, 236, 34, 8); ctx.fill();
    ctx.fillStyle = '#495057'; ctx.fillRect(bx, by, 220, 10);
    const grad = ctx.createLinearGradient(bx, 0, bx + 220, 0);
    grad.addColorStop(0, '#51cf66'); grad.addColorStop(0.62, '#ffd43b'); grad.addColorStop(1, '#fa5252');
    ctx.fillStyle = grad; ctx.fillRect(bx, by, 220 * clamp(state.power, 0, 1), 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText('SHOT POWER', W / 2, by - 5);
  }
  if (state.hintT > 0 && state.phase === 'play') {
    ctx.fillStyle = 'rgba(255,230,109,0.95)'; ctx.font = 'bold 16px system-ui';
    ctx.fillText(state.hint, W / 2, 66);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px system-ui';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '17px system-ui'; ctx.fillText('Press P to resume · R to restart · M to mute', W / 2, H / 2 + 36);
  }
}

function drawBanner(ctx, state) {
  if (state.bannerT <= 0 || !state.banner) return;
  const scale = state.phase === 'goal' ? 1 + Math.sin(state.time * 8) * 0.04 : 1;
  ctx.save();
  ctx.translate(W / 2, 250); ctx.scale(scale, scale);
  ctx.fillStyle = state.phase === 'goal' ? '#ffd23f' : 'rgba(8,12,28,0.9)';
  roundRect(ctx, -280, -48, 560, 96, 16); ctx.fill();
  ctx.fillStyle = state.phase === 'goal' ? '#123a5c' : '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(state.banner, 0, 2);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(state.bannerSub, 0, 32);
  ctx.restore();
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOLDEN BOOT STADIUM', W / 2, 150);
  ctx.fillStyle = '#ffffff'; ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('A 5-a-side night match — score more than Crimson Rovers before the clock runs out!', W / 2, 190);
  ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = '#cfe8ff';
  ctx.fillText('WASD / Arrows — move        SHIFT — sprint        Mouse — aim', W / 2, 238);
  ctx.fillText('Hold SPACE or Mouse — charge shot, release to shoot', W / 2, 266);
  ctx.fillText('X — pass / tackle        Q — switch player        P — pause', W / 2, 294);
  ctx.fillText('Tied at full time? The Golden Boot penalty shootout decides it!', W / 2, 330);
  const labels = [['amateur', 'AMATEUR'], ['pro', 'PROFESSIONAL'], ['legend', 'LEGEND']];
  labels.forEach(([id, label], i) => {
    const x = W / 2 - 330 + i * 230, y = 370;
    ctx.fillStyle = state.difficulty === id ? '#ffd23f' : '#1b2a4a';
    roundRect(ctx, x, y, 200, 56, 12); ctx.fill();
    ctx.fillStyle = state.difficulty === id ? '#123a5c' : '#ffffff';
    ctx.font = 'bold 20px system-ui'; ctx.fillText(label, x + 100, y + 36);
  });
  ctx.fillStyle = '#51cf66'; roundRect(ctx, W / 2 - 130, 460, 260, 64, 14); ctx.fill();
  ctx.fillStyle = '#08130c'; ctx.font = 'bold 30px system-ui';
  ctx.fillText('▶ KICK OFF', W / 2, 503);
  ctx.fillStyle = '#9fb7d9'; ctx.font = '15px system-ui';
  ctx.fillText('Click a difficulty, then KICK OFF — or press ENTER', W / 2, 560);
}

function drawShootout(ctx, state) {
  const so = state.shootout;
  const g = SHOOT_GOAL;
  ctx.fillStyle = 'rgba(5,8,20,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 36px system-ui';
  ctx.fillText(so.round > 5 ? 'SUDDEN DEATH' : `PENALTY SHOOTOUT — ROUND ${so.round}`, W / 2, 78);
  const sc = shootoutScore(so);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui';
  ctx.fillText(`GOLD ${sc.gold} — ${sc.crimson} CRIM`, W / 2, 112);
  // Kick pips.
  for (const [team, y] of [['gold', 128], ['crimson', 146]]) {
    for (let i = 0; i < Math.max(5, so.kicks[team].length); i++) {
      const k = so.kicks[team][i];
      ctx.fillStyle = k === undefined ? 'rgba(255,255,255,0.25)' : k ? '#51cf66' : '#fa5252';
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 34, y, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#cfe8ff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(team === 'gold' ? 'GOLD' : 'CRIM', W / 2 - 110, y + 4);
    ctx.textAlign = 'center';
  }
  // Goal with net and 9 zones.
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.strokeRect(g.x, g.y, g.w, g.h);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let i = 1; i < 12; i++) {
    ctx.beginPath(); ctx.moveTo(g.x + (g.w / 12) * i, g.y); ctx.lineTo(g.x + (g.w / 12) * i, g.y + g.h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x, g.y + (g.h / 8) * i); ctx.lineTo(g.x + g.w, g.y + (g.h / 8) * i); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,210,63,0.5)'; ctx.lineWidth = 2;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(g.x + (g.w / 3) * i, g.y); ctx.lineTo(g.x + (g.w / 3) * i, g.y + g.h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x, g.y + (g.h / 3) * i); ctx.lineTo(g.x + g.w, g.y + (g.h / 3) * i); ctx.stroke();
  }
  // Aim marker.
  if (so.phase === 'aim') {
    const c = zoneCenter(so.aim.col, so.aim.row);
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, 26 + Math.sin(state.time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x - 34, c.y); ctx.lineTo(c.x + 34, c.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 34); ctx.lineTo(c.x, c.y + 34); ctx.stroke();
  }
  // Run-up tell when keeping goal.
  if (so.phase === 'keep' && so.tell) {
    const c = zoneCenter(so.tell.col, so.tell.row);
    ctx.fillStyle = `rgba(255,230,109,${0.25 + Math.sin(state.time * 5) * 0.12})`;
    ctx.fillRect(g.x + so.tell.col * (g.w / 3), g.y + so.tell.row * (g.h / 3), g.w / 3, g.h / 3);
    ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('run-up lean?', c.x, c.y);
  }
  // Keeper figure: dives to keeperZone during flight/result.
  const kz = (so.phase === 'flight' || so.phase === 'result') && so.keeperZone ? zoneCenter(so.keeperZone.col, so.keeperZone.row) : zoneCenter(1, 1);
  const t = so.phase === 'flight' ? clamp(so.flightT, 0, 1) : 1;
  const kx = kz.x, ky = kz.y;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate((kz.x - W / 2) * 0.0012 * t);
  ctx.fillStyle = so.turn === 'gold' ? '#e63950' : '#20c997';
  roundRect(ctx, -16, -30, 32, 44, 8); ctx.fill();
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(0, -40, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(-34, -34 - t * 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -22); ctx.lineTo(34, -34 - t * 8); ctx.stroke();
  ctx.restore();
  // Ball flight.
  if (so.phase === 'flight' || so.phase === 'result') {
    const sx = W / 2, sy = 640;
    const bx = sx + (so.ballX - sx) * t, by = sy + (so.ballY - sy) * t;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 8 + t * 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.stroke();
  } else {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, 640, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.stroke();
  }
  // Shooter silhouette.
  ctx.fillStyle = so.turn === 'gold' ? '#ffd23f' : '#e63950';
  roundRect(ctx, W / 2 - 14, 560, 28, 38, 7); ctx.fill();
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(W / 2, 548, 10, 0, Math.PI * 2); ctx.fill();
  // Power meter for the player's kick.
  if (so.phase === 'aim') {
    const bx = W / 2 - 140, by = 492;
    ctx.fillStyle = 'rgba(8,12,28,0.85)'; roundRect(ctx, bx - 8, by - 20, 296, 40, 8); ctx.fill();
    ctx.fillStyle = '#495057'; ctx.fillRect(bx, by, 280, 11);
    const grad = ctx.createLinearGradient(bx, 0, bx + 280, 0);
    grad.addColorStop(0, '#51cf66'); grad.addColorStop(0.62, '#ffd43b'); grad.addColorStop(0.92, '#fa5252');
    ctx.fillStyle = grad; ctx.fillRect(bx, by, 280 * clamp(so.power, 0, 1), 11);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui';
    ctx.fillText('PENALTY POWER — release in the gold zone!', W / 2, by - 6);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px system-ui';
  ctx.fillText(so.message, W / 2, 690);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.7)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = state.winner === 'gold';
  if (won) {
    // Trophy.
    ctx.save(); ctx.translate(W / 2, 210);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-52, -60); ctx.lineTo(52, -60); ctx.lineTo(40, 8); ctx.quadraticCurveTo(0, 34, -40, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-58, -34, 22, Math.PI * 0.5, Math.PI * 1.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(58, -34, 22, Math.PI * 1.4, Math.PI * 0.5); ctx.stroke();
    ctx.fillStyle = '#e0a800'; ctx.fillRect(-9, 24, 18, 26);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-34, 50, 68, 12);
    ctx.fillStyle = '#123a5c'; ctx.font = 'bold 26px system-ui'; ctx.fillText('★', 0, -12);
    ctx.restore();
  }
  ctx.fillStyle = won ? '#ffd23f' : '#ff8fa3';
  ctx.font = 'bold 54px system-ui';
  ctx.fillText(won ? 'GOLDEN BOOT CHAMPIONS!' : 'FULL TIME — CRIMSON WIN', W / 2, 340);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui';
  const so = state.shootout;
  const extra = so ? `  ·  Penalties ${shootoutScore(so).gold}–${shootoutScore(so).crimson}` : '';
  ctx.fillText(`GOLD ${state.score.gold} — ${state.score.crimson} CRIM${extra}`, W / 2, 392);
  ctx.font = '18px system-ui'; ctx.fillStyle = '#cfe8ff';
  ctx.fillText(`Shots ${state.stats.shots.gold}–${state.stats.shots.crimson} · Saves ${state.stats.saves.gold}–${state.stats.saves.crimson} · Tackles won ${state.stats.tackles}`, W / 2, 432);
  ctx.fillText(won ? 'The Golden Boot trophy is yours. Play again on a harder level?' : 'So close — run it back and take the trophy!', W / 2, 468);
  ctx.fillStyle = '#51cf66'; roundRect(ctx, W / 2 - 150, 500, 300, 58, 14); ctx.fill();
  ctx.fillStyle = '#08130c'; ctx.font = 'bold 25px system-ui';
  ctx.fillText('↻ PLAY AGAIN', W / 2, 538);
  ctx.fillStyle = '#9fb7d9'; ctx.font = '15px system-ui';
  ctx.fillText('Press ENTER or click PLAY AGAIN · ESC for menu', W / 2, 592);
}

export function draw(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  drawStadium(ctx, state);
  drawPitch(ctx);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  if (state.phase !== 'shootout') drawScoreboard(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'shootout') drawShootout(ctx, state);
  if (state.phase === 'end') drawEnd(ctx, state);
}
