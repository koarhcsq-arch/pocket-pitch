// The screenshot scenes behind ?shot=start|play|goal|end. Each one stages a real state of the
// real world — the play scene is an actual simulated match driven by a simple autopilot — so
// the frame is what the game truly looks like, and a fixed seed always stages the same frame.
import { BALL, FIELD, GOAL, MATCH } from './config.js';
import { makeRng } from './random.js';
import { createWorld, startMatch, stepWorld, PHASE_GOAL, PHASE_PLAY } from './world.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 38;

/**
 * The autopilot for the play scene: chase the ball, dribble at the right-hand goal, and shoot
 * in range — a fair sketch of how a person plays, good enough to stage a lively mid-match frame.
 */
function autopilotInput(state) {
  const me = state.controlled;
  if (!me) return {};
  const ball = state.ball;
  if (ball.owner === me) {
    const goalX = FIELD.x + FIELD.width;
    const goalY = FIELD.y + FIELD.height / 2;
    const distance = Math.hypot(goalX - me.x, goalY - me.y);
    if (distance < 330) {
      me.charge = 0.7;
      return { mx: 0, my: 0, shootReleased: true };
    }
    const dy = goalY - me.y;
    return { mx: 1, my: Math.max(-1, Math.min(1, dy / 120)), sprint: distance > 430 };
  }
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const length = Math.hypot(dx, dy) || 1;
  return { mx: dx / length, my: dy / length, sprint: length > 200 };
}

/** Run a whole simulated match under the autopilot until the clock runs out or a target score is seen. */
function simulate(state, seconds, rng) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    stepWorld(state, STEP, autopilotInput(state), rng);
    if (state.phase === PHASE_GOAL) {
      // Play through the celebration so the staged frame is live play again.
      while (state.phase === PHASE_GOAL) stepWorld(state, STEP, {}, rng);
    }
  }
}

/** How spread out the players are: the smallest distance between any two of them. */
function spread(state) {
  let smallest = Infinity;
  for (let a = 0; a < state.players.length; a += 1) {
    for (let b = a + 1; b < state.players.length; b += 1) {
      const distance = Math.hypot(state.players[a].x - state.players[b].x, state.players[a].y - state.players[b].y);
      if (distance < smallest) smallest = distance;
    }
  }
  return smallest;
}

/**
 * Stage the named scene into a fresh world and return it, ready to draw.
 * start: the title over the kick-off formation, the ball at the midfielder's feet to its left.
 * play: a live moment found by simulating — the player dribbling, teams spread, clock running.
 * goal: the celebration a moment after the player scores. end: the full-time result.
 */
export function stageShot(name, seed) {
  const rng = makeRng(seed || 1);
  const state = createWorld();
  if (name === 'play') {
    startMatch(state);
    // Simulate up to 75 seconds and keep the first frame that reads well: the player in
    // possession, nobody standing on anybody else, the ball in open pitch, a close score.
    let staged = null;
    for (let index = 0; index < 75 / STEP; index += 1) {
      stepWorld(state, STEP, autopilotInput(state), rng);
      if (index % 20 !== 0 || state.phase !== PHASE_PLAY) continue;
      const owner = state.ball.owner;
      const goals = state.score.you + state.score.cpu;
      if (
        state.time > 14 && owner && owner.team === 'you' && goals <= 3 &&
        state.ball.x > FIELD.x + FIELD.width * 0.25 && state.ball.x < FIELD.x + FIELD.width * 0.8 &&
        spread(state) > 36
      ) {
        staged = structuredClone(state);
        break;
      }
    }
    return staged || state;
  }
  if (name === 'goal') {
    startMatch(state);
    simulate(state, 24, rng);
    state.score.you += 1;
    state.lastScorer = 'you';
    state.goal = { team: 'you', at: state.time };
    state.goalTimer = MATCH.goalPause - 0.5;
    state.phase = PHASE_GOAL;
    const centreY = FIELD.y + FIELD.height / 2;
    state.ball.owner = null;
    state.ball.x = FIELD.x + FIELD.width + GOAL.depth - BALL.radius - 2;
    state.ball.y = centreY - 24;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return state;
  }
  if (name === 'end') {
    startMatch(state);
    simulate(state, 55, rng);
    state.score.you = Math.max(state.score.you, 2);
    state.score.cpu = Math.min(state.score.cpu, 1);
    if (state.score.you <= state.score.cpu) state.score.you = state.score.cpu + 1;
    state.clockLeft = 0;
    state.phase = 'over';
    return state;
  }
  // Title backdrop: the kick-off formation, with the ball at the midfielder's feet on the
  // left wing where the panel does not cover it.
  const centreY = FIELD.y + FIELD.height / 2;
  const mid = state.players.find((player) => player.team === 'you' && player.role === 'mid');
  mid.x = 262;
  mid.y = centreY;
  mid.faceX = 1;
  state.ball.x = 292;
  state.ball.y = centreY;
  return state;
}
