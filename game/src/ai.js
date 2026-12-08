// The brains: one intent per player per step — a move direction, whether to sprint, and a kick
// to make. The human's controlled player gets its intent from the keyboard instead, but every
// other player on both teams is decided here: goalkeepers guard their line, the nearest man
// presses the ball, team-mates hold a formation that leans toward the ball, and a carrier
// dribbles at the goal, passes under pressure and shoots in range.
import { FIELD, FORMATION, GOAL, PASS, PLAYER, SHOT } from './config.js';

/** The centre of the goal a team attacks: 'you' attacks right, 'cpu' attacks left. */
export function attackGoal(team) {
  const centreY = FIELD.y + FIELD.height / 2;
  return team === 'you'
    ? { x: FIELD.x + FIELD.width, y: centreY }
    : { x: FIELD.x, y: centreY };
}

/** The centre of the goal a team defends. */
export function ownGoal(team) {
  const centreY = FIELD.y + FIELD.height / 2;
  return team === 'you'
    ? { x: FIELD.x, y: centreY }
    : { x: FIELD.x + FIELD.width, y: centreY };
}

/** A player's formation spot, mirrored for the cpu team and leaned toward the ball. */
export function formationSpot(state, player) {
  const spot = FORMATION.find((entry) => entry.role === player.role && entry.slot === player.slot) || FORMATION[0];
  const fx = player.team === 'you' ? spot.x : 1 - spot.x;
  const fy = player.team === 'you' ? spot.y : 1 - spot.y;
  const baseX = FIELD.x + fx * FIELD.width;
  const baseY = FIELD.y + fy * FIELD.height;
  const centreX = FIELD.x + FIELD.width / 2;
  const centreY = FIELD.y + FIELD.height / 2;
  return {
    x: baseX + (state.ball.x - centreX) * 0.22,
    y: baseY + (state.ball.y - centreY) * 0.22,
  };
}

/** The nearest player of a team to a point, optionally leaving out the ball's owner. */
export function nearestOfTeam(state, team, x, y, skipOwner) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== team) continue;
    if (skipOwner && state.ball.owner === player) continue;
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

/** A unit move toward a point, stopping inside the dead zone so players settle instead of jittering. */
function moveToward(player, x, y, deadZone) {
  const dx = x - player.x;
  const dy = y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= deadZone) return { mx: 0, my: 0 };
  return { mx: dx / distance, my: dy / distance };
}

/**
 * The team-mate a pass should go to: the most advanced one with a clear lane, led a little so
 * the pass arrives where they are running to. Falls back to the nearest team-mate.
 */
export function pickPassTarget(state, passer) {
  const goal = attackGoal(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'gk') continue;
    const progress = -Math.hypot(mate.x - goal.x, mate.y - goal.y);
    let blocked = 0;
    for (const foe of state.players) {
      if (foe.team === passer.team) continue;
      if (Math.hypot(foe.x - mate.x, foe.y - mate.y) < 60) blocked += 1;
    }
    const score = progress - blocked * 160 + mate.stamina * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return null;
  return { x: best.x + best.vx * PASS.lead, y: best.y + best.vy * PASS.lead, mate: best };
}

/** What the goalkeeper does: guard the line, track the ball, rush a loose ball in the box, clear a caught one. */
function goalieIntent(state, player) {
  const goal = ownGoal(player.team);
  const lineX = goal.x + (player.team === 'you' ? 26 : -26);
  const centreY = FIELD.y + FIELD.height / 2;
  const targetY = Math.max(centreY - GOAL.mouth / 2 - 26, Math.min(centreY + GOAL.mouth / 2 + 26, state.ball.y));
  if (state.ball.owner === player) {
    const wingY = state.ball.y < centreY ? FIELD.y + FIELD.height * 0.78 : FIELD.y + FIELD.height * 0.22;
    return { mx: 0, my: 0, sprint: false, kick: { kind: 'clear', tx: goal.x + (player.team === 'you' ? FIELD.width * 0.55 : -FIELD.width * 0.55), ty: wingY, power: 760 } };
  }
  const ballComing = Math.hypot(state.ball.x - goal.x, state.ball.y - goal.y) < 210 && !state.ball.owner;
  if (ballComing) return { ...moveToward(player, state.ball.x, state.ball.y, 4), sprint: true, kick: null };
  return { ...moveToward(player, lineX, targetY, 3), sprint: false, kick: null };
}

/** What the ball's carrier does: drive at the goal, shoot in range, pass when pressed. */
function carrierIntent(state, player, rng) {
  const goal = attackGoal(player.team);
  const distanceToGoal = Math.hypot(goal.x - player.x, goal.y - player.y);
  if (distanceToGoal < 330) {
    const corner = goal.y + (player.y < goal.y ? GOAL.mouth / 2 - 22 : -GOAL.mouth / 2 + 22);
    const spread = (rng() - 0.5) * 30;
    return { mx: 0, my: 0, sprint: false, kick: { kind: 'shoot', tx: goal.x, ty: corner + spread, power: SHOT.maxPower * 0.92 } };
  }
  const presser = nearestOfTeam(state, player.team === 'you' ? 'cpu' : 'you', player.x, player.y, false);
  if (presser && Math.hypot(presser.x - player.x, presser.y - player.y) < 52 && player.passCooldown <= 0) {
    const target = pickPassTarget(state, player);
    if (target) return { mx: 0, my: 0, sprint: false, kick: { kind: 'pass', tx: target.x, ty: target.y, power: PASS.speed } };
  }
  // Dribble at the goal, bending away from the nearest defender so runs are not straight lines.
  let tx = goal.x;
  let ty = goal.y + (player.y < goal.y ? 60 : -60);
  if (presser) {
    const away = Math.hypot(player.x - presser.x, player.y - presser.y) || 1;
    tx += ((player.x - presser.x) / away) * 60;
    ty += ((player.y - presser.y) / away) * 130;
  }
  return { ...moveToward(player, tx, ty, 2), sprint: distanceToGoal > 420, kick: null };
}

/** The intent for any player the human is not controlling. */
export function brainIntent(state, player, rng) {
  if (player.role === 'gk') return goalieIntent(state, player);
  const owner = state.ball.owner;
  if (owner === player) return carrierIntent(state, player, rng);

  if (owner && owner.team === player.team) {
    // A team-mate has it: the closest support runs ahead of the ball, the rest hold shape.
    const support = nearestOfTeam(state, player.team, state.ball.x, state.ball.y, true);
    if (player === support) {
      const goal = attackGoal(player.team);
      return { ...moveToward(player, (owner.x + goal.x) / 2, owner.y + (player.y < owner.y ? -90 : 90), 12), sprint: false, kick: null };
    }
    const spot = formationSpot(state, player);
    return { ...moveToward(player, spot.x, spot.y, 8), sprint: false, kick: null };
  }

  if (owner) {
    // The other team has it: nearest presses the carrier, the next man guards the goal side.
    const presser = nearestOfTeam(state, player.team, owner.x, owner.y, false);
    if (player === presser) return { ...moveToward(player, owner.x, owner.y, 2), sprint: true, kick: null };
    const goal = ownGoal(player.team);
    const guardX = owner.x + (goal.x - owner.x) * 0.35;
    const guardY = owner.y + (goal.y - owner.y) * 0.35;
    const second = nearestOfTeam(state, player.team, guardX, guardY, false);
    if (player === second && player !== presser) return { ...moveToward(player, guardX, guardY, 8), sprint: false, kick: null };
    const spot = formationSpot(state, player);
    return { ...moveToward(player, spot.x, spot.y, 8), sprint: false, kick: null };
  }

  // Loose ball: the nearest man on each team races for it; a pass in flight sends its
  // intended receiver to meet it instead.
  if (state.passTarget && state.passTarget.team === player.team && state.passTarget.mate === player) {
    return { ...moveToward(player, state.passTarget.x, state.passTarget.y, 4), sprint: true, kick: null };
  }
  const chaser = nearestOfTeam(state, player.team, state.ball.x, state.ball.y, false);
  if (player === chaser) return { ...moveToward(player, state.ball.x, state.ball.y, 2), sprint: true, kick: null };
  const spot = formationSpot(state, player);
  return { ...moveToward(player, spot.x, spot.y, 8), sprint: false, kick: null };
}
