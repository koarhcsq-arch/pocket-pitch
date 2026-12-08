// Pocket Pitch — shared constants: the view, the pitch, the players, the ball and the match.
// Everything is in canvas pixels and seconds, so the render and the physics agree with each other.

/** The whole canvas the game draws on (the screenshots are taken at this size). */
export const VIEW = { width: 1280, height: 800 };

/** The scoreboard strip across the top; the pitch sits below it. */
export const BAR = { height: 64 };

/** The pitch rectangle: grass, lines and the walls the ball bounces off. */
export const FIELD = { x: 40, y: 92, width: 1200, height: 668 };

/** The goal mouth in the middle of each short side, and how deep the net is drawn. */
export const GOAL = { mouth: 190, depth: 30, post: 5 };

/** The ball: radius, how fast grass slows it, and the speed under which it counts as stopped. */
export const BALL = { radius: 9, friction: 1.15, stopSpeed: 6, maxSpeed: 980 };

/** A player: radius, walk and sprint pace, and how quickly they turn a loose ball into a dribble. */
export const PLAYER = {
  radius: 15,
  speed: 246,
  sprintSpeed: 348,
  goalieSpeed: 300,
  reach: 26,
  kickCooldown: 0.28,
};

/** Stamina: sprinting drains the bar, standing and walking refill it, an empty bar means no sprint. */
export const STAMINA = { drain: 34, regen: 20, walkRegen: 12 };

/** A match lasts two minutes of playing time; a goal pauses play briefly for the celebration. */
export const MATCH = { seconds: 120, goalPause: 2.4, kickoffPause: 0.6 };

/** Shooting: hold to charge; power runs from a tap to a full-blooded shot. */
export const SHOT = { minPower: 320, maxPower: 940, chargeSeconds: 0.75 };

/** Passing: a firm pass along the ground to a team-mate or toward a point. */
export const PASS = { speed: 560, lead: 0.28 };

/** The two kits. The player defends the left goal and attacks the right one. */
export const TEAMS = {
  you: { name: 'YOU', shirt: '#2470e0', trim: '#ffffff', shorts: '#173a6e' },
  cpu: { name: 'CPU', shirt: '#e0483e', trim: '#ffffff', shorts: '#6e1f1a' },
};

/** Formation spots as fractions of the pitch (x from own goal, y down the pitch), per role. */
export const FORMATION = [
  { role: 'gk', slot: 1, x: 0.045, y: 0.5 },
  { role: 'def', slot: 1, x: 0.24, y: 0.3 },
  { role: 'def', slot: 2, x: 0.24, y: 0.7 },
  { role: 'mid', slot: 1, x: 0.44, y: 0.5 },
  { role: 'fwd', slot: 1, x: 0.62, y: 0.5 },
];
