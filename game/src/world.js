// The match itself: the world state and the one fixed step that advances it — players move,
// the carrier dribbles, kicks fly, tackles land, goals count and the clock runs down. Pure
// logic with no DOM, so the tests play whole matches headlessly and the screenshot scenes
// stage real states of this same world.
import { BALL, FIELD, FORMATION, MATCH, PASS, PLAYER, SHOT, STAMINA } from './config.js';
import { goalScored, kickVelocity, pitchCentre, stepBall } from './physics.js';
import { attackGoal, brainIntent, pickPassTarget } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

/** One player of a team, standing on their formation spot. */
function makePlayer(team, spot, slot) {
  const fx = team === 'you' ? spot.x : 1 - spot.x;
  const fy = team === 'you' ? spot.y : 1 - spot.y;
  return {
    team,
    role: spot.role,
    slot,
    x: FIELD.x + fx * FIELD.width,
    y: FIELD.y + fy * FIELD.height,
    vx: 0,
    vy: 0,
    faceX: team === 'you' ? 1 : -1,
    faceY: 0,
    stamina: 100,
    cooldown: 0,
    passCooldown: 0,
    charge: 0,
  };
}

/** A fresh match: two teams of five, ball on the centre spot, two minutes on the clock. */
export function createWorld() {
  const players = [];
  for (const team of ['you', 'cpu']) {
    const counts = {};
    for (const spot of FORMATION) {
      counts[spot.role] = (counts[spot.role] || 0) + 1;
      players.push(makePlayer(team, spot, counts[spot.role]));
    }
  }
  const centre = pitchCentre();
  return {
    phase: PHASE_TITLE,
    time: 0,
    clockLeft: MATCH.seconds,
    score: { you: 0, cpu: 0 },
    ball: { x: centre.x, y: centre.y, vx: 0, vy: 0, owner: null },
    players,
    controlled: null,
    passTarget: null,
    goal: null,
    goalTimer: 0,
    lastScorer: null,
  };
}

/** Put everyone back on their formation spots and the ball on the centre spot for a kick-off. */
export function kickoff(state, team) {
  const fresh = createWorld();
  state.players = fresh.players;
  const centre = pitchCentre();
  state.ball.x = centre.x;
  state.ball.y = centre.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.passTarget = null;
  const taker = state.players.find((player) => player.team === team && player.role === 'mid');
  taker.x = centre.x + (team === 'you' ? -16 : 16);
  taker.y = centre.y;
  state.ball.owner = taker;
  state.controlled = null;
}

/** Start (or restart) a match: score wiped, clock full, the player kicks off. */
export function startMatch(state) {
  state.score.you = 0;
  state.score.cpu = 0;
  state.clockLeft = MATCH.seconds;
  state.time = 0;
  state.goal = null;
  state.phase = PHASE_PLAY;
  kickoff(state, 'you');
}

/** The human's player: the nearest outfielder to the ball, with a little hysteresis. */
function pickControlled(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== 'you' || player.role === 'gk') continue;
    const distance = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  if (state.controlled && state.controlled.team === 'you' && state.controlled.role !== 'gk') {
    const current = Math.hypot(state.controlled.x - state.ball.x, state.controlled.y - state.ball.y);
    if (current <= bestDistance + 14) return state.controlled;
  }
  return best;
}

/** Move one player by an intent for one step: pace, sprint and stamina, facing, then position. */
function movePlayer(state, player, intent, dt) {
  const sprinting = intent.sprint && player.stamina > 1 && (intent.mx !== 0 || intent.my !== 0);
  if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.drain * dt);
  else if (intent.mx !== 0 || intent.my !== 0) player.stamina = Math.min(100, player.stamina + STAMINA.walkRegen * dt);
  else player.stamina = Math.min(100, player.stamina + STAMINA.regen * dt);

  const speed = player.role === 'gk' ? PLAYER.goalieSpeed : sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  player.vx = intent.mx * speed;
  player.vy = intent.my * speed;
  if (intent.mx !== 0 || intent.my !== 0) {
    const length = Math.hypot(intent.mx, intent.my) || 1;
    player.faceX = intent.mx / length;
    player.faceY = intent.my / length;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(FIELD.x + PLAYER.radius, Math.min(FIELD.x + FIELD.width - PLAYER.radius, player.x));
  player.y = Math.max(FIELD.y + PLAYER.radius, Math.min(FIELD.y + FIELD.height - PLAYER.radius, player.y));
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.passCooldown = Math.max(0, player.passCooldown - dt);
}

/** Send the ball on its way from a player and start their cooldowns. */
function strike(state, player, tx, ty, power, events) {
  const velocity = kickVelocity(tx - player.x, ty - player.y, power);
  state.ball.vx = velocity.vx;
  state.ball.vy = velocity.vy;
  state.ball.owner = null;
  player.cooldown = PLAYER.kickCooldown;
  player.passCooldown = 1.1;
  player.charge = 0;
  events.push({ type: 'kick', power });
}

/** Carry out a kick an intent asked for: a shot at the target, a pass, or a goalie's clearance. */
function performKick(state, player, kick, events) {
  if (kick.kind === 'pass') {
    const target = pickPassTarget(state, player);
    strike(state, player, kick.tx, kick.ty, kick.power, events);
    if (target) state.passTarget = { team: player.team, mate: target.mate, x: kick.tx, y: kick.ty, timer: 1.4 };
  } else {
    strike(state, player, kick.tx, kick.ty, kick.power, events);
  }
}

/** Turn the human's raw input into the same intent shape the brains produce. */
function humanIntent(state, player, input) {
  const intent = { mx: input.mx || 0, my: input.my || 0, sprint: !!input.sprint, kick: null };
  if (state.ball.owner !== player) {
    player.charge = 0;
    return intent;
  }
  if (input.passTo) {
    intent.kick = { kind: 'pass', tx: input.passTo.x, ty: input.passTo.y, power: PASS.speed };
    return intent;
  }
  if (input.pass) {
    const target = pickPassTarget(state, player);
    if (target) intent.kick = { kind: 'pass', tx: target.x, ty: target.y, power: PASS.speed };
    return intent;
  }
  if (input.shootHeld) player.charge = Math.min(1, player.charge + dt0(state) / SHOT.chargeSeconds);
  if (input.shootReleased) {
    const goal = attackGoal('you');
    const moving = intent.mx !== 0 || intent.my !== 0;
    const dirX = moving ? intent.mx : player.faceX;
    const dirY = moving ? intent.my : player.faceY;
    // Aim mostly where the player points, drawn a little toward the goal's far corner.
    const tx = player.x + dirX * 300 + (goal.x - player.x) * 0.22;
    const ty = player.y + dirY * 300 + (goal.y - player.y) * 0.22;
    const power = SHOT.minPower + (SHOT.maxPower - SHOT.minPower) * Math.max(0.25, player.charge);
    intent.kick = { kind: 'shoot', tx, ty, power };
  }
  return intent;
}

// The human intent needs the step length for charging; stepWorld stores it here each step.
let lastDt = 1 / 60;
function dt0() {
  return lastDt;
}

/**
 * Advance the match one fixed step. `input` is the human's raw input for the controlled
 * player; `rng` drives the brains and tackles. Returns the events that happened this step
 * (kicks, goals, the full-time whistle) for the sound and the banners.
 */
export function stepWorld(state, dt, input, rng) {
  const events = [];
  lastDt = dt;
  state.time += dt;

  if (state.phase === PHASE_GOAL) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      state.phase = PHASE_PLAY;
      kickoff(state, state.lastScorer === 'you' ? 'cpu' : 'you');
    }
    return events;
  }
  if (state.phase !== PHASE_PLAY) return events;

  state.clockLeft = Math.max(0, state.clockLeft - dt);
  if (state.clockLeft <= 0) {
    state.phase = PHASE_OVER;
    events.push({ type: 'fulltime' });
    return events;
  }

  state.controlled = pickControlled(state);
  for (const player of state.players) {
    const intent = player === state.controlled ? humanIntent(state, player, input || {}) : brainIntent(state, player, rng);
    movePlayer(state, player, intent, dt);
    if (intent.kick && state.ball.owner === player && player.cooldown <= 0) performKick(state, player, intent.kick, events);
  }

  const ball = state.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just in front of its owner; a close defender can nick it.
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * (PLAYER.radius + BALL.radius + 3);
    ball.y = owner.y + owner.faceY * (PLAYER.radius + BALL.radius + 3);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    for (const foe of state.players) {
      if (foe.team === owner.team || foe.cooldown > 0) continue;
      if (Math.hypot(foe.x - ball.x, foe.y - ball.y) < PLAYER.reach - 5 && rng() < dt * 1.5) {
        ball.owner = foe;
        foe.cooldown = PLAYER.kickCooldown;
        events.push({ type: 'tackle' });
        break;
      }
    }
  } else {
    stepBall(ball, dt);
    const scorer = goalScored(ball);
    if (scorer) {
      state.score[scorer] += 1;
      state.lastScorer = scorer;
      state.goal = { team: scorer, at: state.time };
      state.goalTimer = MATCH.goalPause;
      state.phase = PHASE_GOAL;
      events.push({ type: 'goal', team: scorer });
      return events;
    }
    // Pick-ups: a player arriving at a ball they can control takes it; a faster ball
    // bounces off them (the goalkeeper may still catch a stronger one).
    for (const player of state.players) {
      if (player.cooldown > 0) continue;
      const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (distance >= PLAYER.reach) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      const catchable = player.role === 'gk' ? 830 : 540;
      if (speed <= catchable) {
        ball.owner = player;
        state.passTarget = null;
        break;
      }
      ball.vx = -ball.vx * 0.35 + player.vx * 0.4;
      ball.vy = -ball.vy * 0.35 + player.vy * 0.4;
      player.cooldown = 0.2;
      events.push({ type: 'block' });
      break;
    }
  }

  if (state.passTarget) {
    state.passTarget.timer -= dt;
    if (state.passTarget.timer <= 0 || ball.owner) state.passTarget = null;
  }
  return events;
}

/** The match clock as it is shown on the scoreboard: minutes and two-digit seconds. */
export function clockText(state) {
  const total = Math.ceil(state.clockLeft);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** The full-time verdict for the result screen. */
export function resultText(state) {
  if (state.score.you > state.score.cpu) return 'YOU WIN!';
  if (state.score.you < state.score.cpu) return 'CPU WINS';
  return 'A DRAW';
}
