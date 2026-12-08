// Meadow Cup Soccer — team shape and decisions. Teammates hold formation
// spots shifted toward the ball so the side keeps its shape; the defending
// side presses with its nearest player and screens the pass lane with the
// second. The keeper tracks the ball's line and comes out for loose balls.

import { AI, BALL, PITCH, PLAYER, clamp, distance } from './config.js';
import { TEAM_INFO, nearestPlayer } from './teams.js';
import { kickBall } from './physics.js';

export function formationTarget(player, ball) {
  const shiftX = (ball.x - PITCH.centerX) * AI.supportShiftX;
  const shiftY = (ball.y - PITCH.centerY) * AI.supportShiftY;
  return {
    x: clamp(player.homeX + shiftX, PITCH.left + 16, PITCH.right - 16),
    y: clamp(player.homeY + shiftY, PITCH.top + 16, PITCH.bottom - 16),
  };
}

export function keeperTarget(keeper, ball) {
  const info = TEAM_INFO[keeper.team];
  const goalX = info.attackDirection === 1 ? PITCH.left : PITCH.right;
  const lineX = goalX + info.attackDirection * 26;
  const trackedY = PITCH.centerY + (ball.y - PITCH.centerY) * AI.keeperTrackY;
  // Come out only for slow loose balls; a shot in flight is met on the line.
  const ballSpeedNow = Math.hypot(ball.vx, ball.vy);
  const loose = !ball.owner && ballSpeedNow < 190 && distance(keeper.x, keeper.y, ball.x, ball.y) < AI.keeperComeOutDistance;
  if (loose) return { x: ball.x, y: ball.y, comeOut: true };
  return {
    x: lineX,
    y: clamp(trackedY, PITCH.centerY - 86, PITCH.centerY + 86),
    comeOut: false,
  };
}

// Score every teammate as a pass option: open lanes and forward progress
// win; a lane screened by an opponent is heavily discounted.
export function bestPassTarget(passer, players, ball) {
  let best = null;
  let bestScore = -Infinity;
  const attack = TEAM_INFO[passer.team].attackDirection;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'keeper') continue;
    const laneLength = distance(passer.x, passer.y, mate.x, mate.y);
    if (laneLength < 40) continue;
    let clearance = Infinity;
    for (const foe of players) {
      if (foe.team === passer.team) continue;
      clearance = Math.min(clearance, pointToSegment(foe.x, foe.y, passer.x, passer.y, mate.x, mate.y));
    }
    const forward = (mate.x - passer.x) * attack;
    const openness = Math.min(clearance, 90);
    const score = openness * 1.8 + forward * 0.95 - laneLength * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = { player: mate, score, clearance };
    }
  }
  return best;
}

export function pointToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby || 1;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lengthSq, 0, 1);
  return distance(px, py, ax + abx * t, ay + aby * t);
}

export function passTo(ball, passer, receiver, lead = 0.32) {
  const aimX = receiver.x + receiver.vx * lead;
  const aimY = receiver.y + receiver.vy * lead;
  const d = distance(passer.x, passer.y, aimX, aimY);
  const speed = clamp(d * 2.1, 240, BALL.passSpeed + 90);
  kickBall(ball, passer, aimX - passer.x, aimY - passer.y, speed, 0);
  ball.intendedReceiver = receiver;
}

export function shootAt(ball, shooter, aimX, aimY, charge) {
  const power = clamp(charge, 0, 1);
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
  const lift = 40 + power * 130;
  kickBall(ball, shooter, aimX - shooter.x, aimY - shooter.y, speed, lift);
  ball.intendedReceiver = null;
}

// Ember's brain, and the shape brain for Meadow teammates the player is not
// driving. Returns an intent the match layer executes each tick.
export function decideAi(player, state) {
  const { ball, players } = state;
  if (player.role === 'keeper') {
    const target = keeperTarget(player, ball);
    return { kind: 'move', x: target.x, y: target.y, sprint: target.comeOut };
  }
  if (ball.owner === player) return decideCarrier(player, state);
  if (ball.owner && ball.owner.team === player.team) {
    const spot = formationTarget(player, ball);
    // Offer width: drift away from the carrier so a lane opens.
    const away = player.y < ball.y ? -26 : 26;
    return { kind: 'move', x: spot.x, y: clamp(spot.y + away, PITCH.top + 18, PITCH.bottom - 18), sprint: false };
  }
  if (ball.owner && ball.owner.team !== player.team) {
    // Only the nearest defender presses while the rest screen the lane:
    // two chasers would both leave the passing lane the attack is
    // shaping, and the press would stop meaning anything.
    const presser = nearestPlayer(players, ball.x, ball.y, player.team, true);
    if (presser === player && distance(player.x, player.y, ball.x, ball.y) < AI.pressDistance) {
      return { kind: 'press', x: ball.x, y: ball.y, sprint: player.stamina > 0.3 };
    }
    const spot = formationTarget(player, ball);
    const screenX = (spot.x + ball.x) / 2;
    const screenY = (spot.y + ball.y) / 2;
    return { kind: 'move', x: screenX, y: screenY, sprint: false };
  }
  // Loose ball: the intended receiver runs to meet the pass; otherwise the
  // nearest outfielder of each side chases and the rest hold shape.
  if (ball.intendedReceiver === player) {
    return { kind: 'move', x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, sprint: true };
  }
  const chaser = nearestPlayer(players, ball.x, ball.y, player.team, true);
  if (chaser === player) return { kind: 'move', x: ball.x, y: ball.y, sprint: true };
  const spot = formationTarget(player, ball);
  return { kind: 'move', x: spot.x, y: spot.y, sprint: false };
}

function decideCarrier(player, state) {
  const { ball, players } = state;
  const attack = TEAM_INFO[player.team].attackDirection;
  const goalX = attack === 1 ? PITCH.right : PITCH.left;
  const toGoal = distance(player.x, player.y, goalX, PITCH.centerY);
  const nearestFoe = nearestPlayer(players, player.x, player.y, 1 - player.team, true);
  const pressure = nearestFoe ? distance(player.x, player.y, nearestFoe.x, nearestFoe.y) : 999;

  const settling = (player.holdTimer || 0) > 0 && pressure > 45;
  if (!settling && toGoal < AI.shootRange && pressure > 42) {
    const aimY = PITCH.centerY + (player.y < PITCH.centerY ? 44 : -44);
    return { kind: 'shoot', x: goalX, y: aimY, charge: clamp(1 - toGoal / AI.shootRange, 0.5, 0.95) };
  }
  const pass = bestPassTarget(player, players, ball);
  if (!settling && pass && (pressure < 76 || pass.score > 175)) {
    return { kind: 'pass', receiver: pass.player };
  }
  // Dribble toward goal, veering away from the nearest presser.
  let targetY = PITCH.centerY + (player.homeY - PITCH.centerY) * 0.4;
  if (nearestFoe && pressure < 110) {
    targetY = clamp(player.y + (player.y < nearestFoe.y ? -70 : 70), PITCH.top + 30, PITCH.bottom - 30);
  }
  return { kind: 'move', x: player.x + attack * 150, y: targetY, sprint: pressure > 120 && player.stamina > 0.3 };
}

export function nearestFoeDistance(player, players) {
  const foe = nearestPlayer(players, player.x, player.y, 1 - player.team, true);
  return foe ? distance(player.x, player.y, foe.x, foe.y) : Infinity;
}

// Sprint is a budget, not a speed toggle: draining it forces the pass
// decision, and refilling only off the sprint makes recovery a choice
// the player can feel.
export function staminaStep(player, sprinting, dt) {
  if (sprinting) {
    player.stamina = clamp(player.stamina - PLAYER.staminaDrainPerSecond * dt, 0, 1);
  } else {
    player.stamina = clamp(player.stamina + PLAYER.staminaRefillPerSecond * dt, 0, 1);
  }
  player.sprinting = sprinting && player.stamina > 0.02;
  return player.sprinting;
}
