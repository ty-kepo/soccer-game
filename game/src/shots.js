// Deterministic screenshot presets: ?shot=start|play|goal|trophy
// Each preset stages a real scene with the game's own state and renderer.
import { PITCH, CENTER } from './config.js';
import { resetKickoff, setBanner, say, playerById } from './state.js';

export function applyShot(state, shot) {
  state.time = 12;
  if (shot === 'start') {
    state.phase = 'menu';
    state.difficulty = 'pro';
    resetKickoff(state, 'gold');
    return;
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.score = { gold: 2, crimson: 1 };
    state.clock = 67;
    resetKickoff(state, 'gold');
    // Stage an attack: Gold's forward dribbles toward the Crimson goal
    // with a defender closing in and the keeper set.
    const fw = state.players.find((p) => p.team === 'gold' && p.role === 'FW');
    const mf = state.players.find((p) => p.team === 'gold' && p.slot === 2);
    const df = state.players.find((p) => p.team === 'crimson' && p.role === 'DF');
    const cmf = state.players.find((p) => p.team === 'crimson' && p.slot === 3);
    fw.x = PITCH.x + PITCH.w - 265; fw.y = CENTER.y - 40; fw.face = 1;
    mf.x = fw.x - 120; mf.y = fw.y + 95;
    df.x = fw.x + 62; df.y = fw.y - 26;
    cmf.x = fw.x - 40; cmf.y = fw.y - 120;
    state.ball.owner = fw.id;
    state.ball.x = fw.x + 14; state.ball.y = fw.y + 9;
    state.controlledId = fw.id;
    state.charging = true;
    state.power = 0.62;
    state.aimX = PITCH.x + PITCH.w;
    state.aimY = CENTER.y - 38;
    say(state, 'Golden Boot break forward — he lines up the shot!');
    state.hint = 'Hold SPACE to charge — release to shoot!';
    state.hintT = 99;
    void playerById;
    return;
  }
  if (shot === 'goal') {
    state.phase = 'goal';
    state.score = { gold: 3, crimson: 1 };
    state.clock = 74;
    resetKickoff(state, 'crimson');
    const fw = state.players.find((p) => p.team === 'gold' && p.role === 'FW');
    fw.x = PITCH.x + PITCH.w - 90; fw.y = CENTER.y - 20;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w + 16;
    state.ball.y = CENTER.y - 30;
    setBanner(state, 'GOAL!', 'Golden Boot FC score! 3–1', 99);
    say(state, 'GOAL! The crowd goes wild!');
    const colors = ['#ffd23f', '#51cf66', '#4cc9f0', '#ff8fa3', '#ffffff'];
    for (let i = 0; i < 110; i++) {
      state.confetti.push({
        x: 180 + ((i * 97) % 920), y: 60 + ((i * 61) % 380),
        vx: 0, vy: 0, rot: i * 0.7, vr: 0, color: colors[i % colors.length],
      });
    }
    return;
  }
  if (shot === 'trophy') {
    state.phase = 'end';
    state.winner = 'gold';
    state.score = { gold: 3, crimson: 2 };
    state.clock = 90;
    state.stats = { shots: { gold: 9, crimson: 7 }, saves: { gold: 4, crimson: 5 }, tackles: 6 };
    resetKickoff(state, 'gold');
    const colors = ['#ffd23f', '#51cf66', '#4cc9f0', '#ff8fa3', '#ffffff'];
    for (let i = 0; i < 130; i++) {
      state.confetti.push({
        x: 120 + ((i * 89) % 1040), y: 40 + ((i * 53) % 520),
        vx: 0, vy: 0, rot: i * 0.9, vr: 0, color: colors[i % colors.length],
      });
    }
    say(state, 'Full time! Golden Boot are champions!');
  }
}
