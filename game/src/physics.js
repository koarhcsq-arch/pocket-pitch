// Ball physics: rolling friction, wall bounces and goal detection, plus the kick that sends
// the ball on its way. Pure functions of the ball and the field — no canvas, no DOM — so the
// Node tests exercise exactly the code the game plays with.
import { BALL, FIELD, GOAL } from './config.js';

/** The middle of the pitch, where kick-offs are taken. */
export function pitchCentre() {
  return { x: FIELD.x + FIELD.width / 2, y: FIELD.y + FIELD.height / 2 };
}

/** Slow the ball for one step of grass friction and clamp it to its top speed. */
export function applyFriction(ball, dt) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  const slowed = speed * Math.exp(-BALL.friction * dt);
  if (slowed < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  } else if (speed > 0) {
    ball.vx = (ball.vx / speed) * slowed;
    ball.vy = (ball.vy / speed) * slowed;
  }
}

/**
 * Which goal the ball has crossed into, if any: 'you' when it crosses the right line inside
 * the mouth (the player scores), 'cpu' for the left line, and null anywhere else.
 */
export function goalScored(ball) {
  const centreY = FIELD.y + FIELD.height / 2;
  const inMouth = Math.abs(ball.y - centreY) <= GOAL.mouth / 2;
  if (!inMouth) return null;
  if (ball.x - BALL.radius <= FIELD.x) return 'cpu';
  if (ball.x + BALL.radius >= FIELD.x + FIELD.width) return 'you';
  return null;
}

/**
 * Bounce the ball off the pitch walls for one step. The top and bottom walls always bounce;
 * the end walls bounce everywhere except the goal mouth, where the ball runs into the net
 * and is stopped (the goal itself is reported by goalScored before this is called).
 */
export function bounceWalls(ball) {
  const top = FIELD.y + BALL.radius;
  const bottom = FIELD.y + FIELD.height - BALL.radius;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  const centreY = FIELD.y + FIELD.height / 2;
  const inMouth = Math.abs(ball.y - centreY) <= GOAL.mouth / 2;
  const left = FIELD.x + BALL.radius;
  const right = FIELD.x + FIELD.width - BALL.radius;
  if (ball.x < left) {
    if (inMouth) {
      ball.x = FIELD.x - GOAL.depth + BALL.radius;
      ball.vx = 0;
      ball.vy = 0;
    } else {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  } else if (ball.x > right) {
    if (inMouth) {
      ball.x = FIELD.x + FIELD.width + GOAL.depth - BALL.radius;
      ball.vx = 0;
      ball.vy = 0;
    } else {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
}

/** Move the ball for one step: friction first, then travel, then the walls. */
export function stepBall(ball, dt) {
  applyFriction(ball, dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  bounceWalls(ball);
}

/**
 * Kick the ball from a player: direction (a unit vector) and power (pixels per second).
 * Returns the velocity the ball leaves with, so callers and tests can check it.
 */
export function kickVelocity(directionX, directionY, power) {
  const length = Math.hypot(directionX, directionY) || 1;
  return { vx: (directionX / length) * power, vy: (directionY / length) * power };
}
