// Everything the player sees, drawn on one canvas from the world state: the crowd, the striped
// pitch with its markings and goals, both teams, the ball, and the scoreboard with the score,
// the clock, stamina and shot power. Overlays carry the title and how-to-play panel, the GOAL
// banner and the full-time result, so a screenshot of any moment explains the game by itself.
import { BALL, BAR, FIELD, GOAL, PLAYER, TEAMS, VIEW } from './config.js';
import { makeRng } from './random.js';
import { clockText, resultText, PHASE_GOAL, PHASE_OVER, PHASE_TITLE } from './world.js';

const CROWD_COLORS = ['#d9d4c5', '#b84a44', '#4a6fb8', '#d8b13c', '#7a7f8c', '#e8e6df', '#3f7d4e'];

// The crowd is fixed confetti in the stands around the pitch, seeded once so it never flickers.
const crowd = [];
{
  const rng = makeRng(20261207);
  for (let index = 0; index < 900; index += 1) {
    const side = rng();
    let x;
    let y;
    if (side < 0.3) {
      x = rng() * VIEW.width;
      y = BAR.height + 2 + rng() * (FIELD.y - BAR.height - 4);
    } else if (side < 0.65) {
      x = rng() * VIEW.width;
      y = FIELD.y + FIELD.height + 3 + rng() * (VIEW.height - FIELD.y - FIELD.height - 6);
    } else if (side < 0.82) {
      x = 3 + rng() * (FIELD.x - 6);
      y = BAR.height + rng() * (VIEW.height - BAR.height);
    } else {
      x = FIELD.x + FIELD.width + 3 + rng() * (VIEW.width - FIELD.x - FIELD.width - 6);
      y = BAR.height + rng() * (VIEW.height - BAR.height);
    }
    crowd.push({ x, y, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], r: 1.6 + rng() * 1.8 });
  }
}

/** Confetti for a goal: pieces in the scorer's colours, falling for as long as the banner is up. */
function drawConfetti(ctx, state) {
  const elapsed = 2.4 - state.goalTimer;
  const rng = makeRng(99);
  const colors = [TEAMS[state.goal.team].shirt, '#ffffff', '#f5c542'];
  for (let index = 0; index < 90; index += 1) {
    const x = FIELD.x + rng() * FIELD.width;
    const speed = 120 + rng() * 200;
    const y = FIELD.y + ((rng() * FIELD.height + elapsed * speed) % FIELD.height);
    ctx.fillStyle = colors[index % colors.length];
    ctx.fillRect(x, y, 5, 8);
  }
}

/** One goal: white posts and a meshed net reaching back from the line. */
function drawGoal(ctx, side) {
  const centreY = FIELD.y + FIELD.height / 2;
  const top = centreY - GOAL.mouth / 2;
  const lineX = side === 'left' ? FIELD.x : FIELD.x + FIELD.width;
  const backX = side === 'left' ? FIELD.x - GOAL.depth : FIELD.x + FIELD.width + GOAL.depth;
  ctx.fillStyle = 'rgba(240,244,248,0.85)';
  ctx.fillRect(Math.min(lineX, backX), top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(120,130,140,0.55)';
  ctx.lineWidth = 1;
  for (let x = Math.min(lineX, backX); x <= Math.max(lineX, backX); x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + GOAL.mouth);
    ctx.stroke();
  }
  for (let y = top; y <= top + GOAL.mouth; y += 7) {
    ctx.beginPath();
    ctx.moveTo(Math.min(lineX, backX), y);
    ctx.lineTo(Math.max(lineX, backX), y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lineX, top, GOAL.post, 0, Math.PI * 2);
  ctx.arc(lineX, top + GOAL.mouth, GOAL.post, 0, Math.PI * 2);
  ctx.fill();
}

/** The pitch: grass stripes, every line a real pitch has, and the two goals. */
function drawPitch(ctx) {
  ctx.fillStyle = '#256b35';
  ctx.fillRect(0, BAR.height, VIEW.width, VIEW.height - BAR.height);
  for (const dot of crowd) {
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const bands = 12;
  const bandWidth = FIELD.width / bands;
  for (let index = 0; index < bands; index += 1) {
    ctx.fillStyle = index % 2 === 0 ? '#3da34f' : '#359547';
    ctx.fillRect(FIELD.x + index * bandWidth, FIELD.y, bandWidth, FIELD.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height);
  const centreX = FIELD.x + FIELD.width / 2;
  const centreY = FIELD.y + FIELD.height / 2;
  ctx.beginPath();
  ctx.moveTo(centreX, FIELD.y);
  ctx.lineTo(centreX, FIELD.y + FIELD.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centreX, centreY, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(centreX, centreY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const edgeX = side === 0 ? FIELD.x : FIELD.x + FIELD.width;
    ctx.strokeRect(
      dir > 0 ? edgeX : edgeX - 132,
      centreY - 170,
      132,
      340,
    );
    ctx.strokeRect(
      dir > 0 ? edgeX : edgeX - 54,
      centreY - 95,
      54,
      190,
    );
    ctx.beginPath();
    ctx.arc(edgeX + dir * 88, centreY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    for (const cornerY of [FIELD.y, FIELD.y + FIELD.height]) {
      ctx.beginPath();
      ctx.arc(edgeX, cornerY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
}

/** One player: shadow, kit, head, a facing tick, and the marker over the human's player. */
function drawPlayer(ctx, state, player) {
  const kit = TEAMS[player.team];
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER.radius * 0.72, PLAYER.radius * 0.95, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player === state.controlled && state.phase !== PHASE_TITLE) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath();
    ctx.moveTo(player.x - 7, player.y - PLAYER.radius - 20);
    ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 20);
    ctx.lineTo(player.x, player.y - PLAYER.radius - 11);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = kit.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.role === 'gk' ? '#20242c' : kit.shorts;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = kit.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.faceX * PLAYER.radius, player.y + player.faceY * PLAYER.radius);
  ctx.stroke();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(player.x, player.y, 6.4, 0, Math.PI * 2);
  ctx.fill();
}

/** The ball: shadow, white leather and black patches; a streak when it is really travelling. */
function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420 && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 0.045, ball.y - ball.vy * 0.045);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2f36';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#2b2f36';
  for (const [dx, dy] of [[0, 0], [-5.4, -3.4], [5.4, -3.4], [-3.4, 5], [3.4, 5]]) {
    ctx.beginPath();
    ctx.arc(ball.x + dx, ball.y + dy, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The scoreboard strip: game name, the score in kit colours, and the match clock. */
function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, VIEW.width, BAR.height);
  ctx.fillStyle = '#f5c542';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚽ POCKET PITCH', 22, BAR.height / 2 + 1);

  const centreX = VIEW.width / 2;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS.you.shirt;
  ctx.fillText('YOU', centreX - 118, BAR.height / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score.you} — ${state.score.cpu}`, centreX, BAR.height / 2 + 1);
  ctx.fillStyle = TEAMS.cpu.shirt;
  ctx.fillText('CPU', centreX + 118, BAR.height / 2 + 1);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(clockText(state), VIEW.width - 24, BAR.height / 2 + 1);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#9aa7ba';
  ctx.fillText('MATCH CLOCK', VIEW.width - 24, 10);
}

/** Stamina and shot-power meters, bottom-left, while the match is live. */
function drawMeters(ctx, state) {
  const player = state.controlled;
  if (!player || state.phase === PHASE_TITLE) return;
  const x = FIELD.x + 10;
  const y = FIELD.y + FIELD.height - 30;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(16,24,40,0.72)';
  ctx.fillRect(x - 6, y - 14, 190, player.charge > 0 ? 52 : 30);
  ctx.fillStyle = '#cfe3d4';
  ctx.fillText('STAMINA', x, y - 4);
  ctx.fillStyle = '#31435c';
  ctx.fillRect(x + 62, y - 9, 112, 9);
  ctx.fillStyle = player.stamina > 30 ? '#57c465' : '#e0483e';
  ctx.fillRect(x + 62, y - 9, (112 * player.stamina) / 100, 9);
  if (player.charge > 0) {
    ctx.fillStyle = '#ffd83d';
    ctx.fillText('POWER', x, y + 14);
    ctx.fillStyle = '#31435c';
    ctx.fillRect(x + 62, y + 9, 112, 9);
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(x + 62, y + 9, 112 * player.charge, 9);
  }
}

/** A centred panel with a translucent backing, for the title and full-time screens. */
function panel(ctx, width, height) {
  const x = (VIEW.width - width) / 2;
  const y = (VIEW.height - height) / 2;
  ctx.fillStyle = 'rgba(10,18,30,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

/** The title screen: the game's name and its how-to-play panel over the kick-off formation. */
function drawTitle(ctx, state) {
  const { x, y } = panel(ctx, 640, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c542';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('POCKET PITCH', VIEW.width / 2, y + 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Five-a-side arcade football — two minutes, most goals wins.', VIEW.width / 2, y + 104);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = '#d7e0ec';
  const lines = [
    'Move: Arrow keys or WASD (the yellow ring is your player)',
    'Sprint: hold Shift — watch your stamina',
    'Shoot: hold Space to charge, release to fire',
    'Pass: J or X, or click where the pass should go',
    'You attack the goal on the right. Pause with P.',
  ];
  lines.forEach((line, index) => ctx.fillText(line, VIEW.width / 2, y + 152 + index * 30));
  ctx.fillStyle = '#57c465';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to kick off', VIEW.width / 2, y + 342);
  ctx.fillStyle = '#9aa7ba';
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText('Plays fully offline. Sound on after your first key press.', VIEW.width / 2, y + 380);
  void x;
  void state;
}

/** The goal celebration: a flash, confetti and the banner over the frozen play. */
function drawGoalBanner(ctx, state) {
  const scorer = state.goal.team;
  ctx.fillStyle = `rgba(255,255,255,${0.16 * Math.max(0, state.goalTimer)})`;
  ctx.fillRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height);
  drawConfetti(ctx, state);
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[scorer].shirt;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  const centreY = FIELD.y + FIELD.height / 2;
  ctx.strokeText('GOAL!', VIEW.width / 2, centreY - 8);
  ctx.fillText('GOAL!', VIEW.width / 2, centreY - 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(
    `${scorer === 'you' ? 'You score!' : 'CPU scores.'}   YOU ${state.score.you} — ${state.score.cpu} CPU`,
    VIEW.width / 2,
    centreY + 52,
  );
}

/** The full-time screen: the whistle has gone, here is the result and the way back in. */
function drawFullTime(ctx, state) {
  panel(ctx, 560, 330);
  const centreY = VIEW.height / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa7ba';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, centreY - 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(resultText(state), VIEW.width / 2, centreY - 36);
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(`YOU ${state.score.you} — ${state.score.cpu} CPU`, VIEW.width / 2, centreY + 30);
  ctx.fillStyle = '#57c465';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, centreY + 92);
}

/** Draw one whole frame from the world state. */
export function drawGame(ctx, state, paused) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawPitch(ctx);
  for (const player of state.players) drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawScoreboard(ctx, state);
  drawMeters(ctx, state);
  if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state);
  if (state.phase === PHASE_TITLE) drawTitle(ctx, state);
  if (state.phase === PHASE_OVER) drawFullTime(ctx, state);
  if (paused && state.phase !== PHASE_OVER && state.phase !== PHASE_TITLE) {
    ctx.fillStyle = 'rgba(10,18,30,0.45)';
    ctx.fillRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, FIELD.y + FIELD.height / 2);
  }
}
