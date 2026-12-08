// Meadow Cup Soccer — ball flight and body contact. The ball carries a
// height (z) so a charged shot visibly rises: height shrinks the keeper's
// save window and the ball's shadow separates from the ball on screen.

import { BALL, GOAL, PITCH, PLAYER, clamp } from './config.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    owner: null,
    lastTouchTeam: null,
    trail: [],
  };
}

export function kickBall(ball, player, dirX, dirY, speed, lift = 0) {
  const length = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / length) * speed;
  ball.vy = (dirY / length) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.lastTouchTeam = player.team;
  player.hasBall = false;
  player.kickCooldown = 0.35;
}

// One physics step. Returns 'goal-left' | 'goal-right' | 'out' | null so the
// match layer can run restarts; posts bounce the ball back into play.
export function stepBall(ball, dt) {
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.facing * (PLAYER.radius + BALL.radius - 2);
    ball.y = owner.y + 4;
    ball.z = 0;
    ball.vz = 0;
    ball.trail.length = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 260 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = ball.vz < -60 ? -ball.vz * 0.35 : 0;
  }
  const keep = Math.pow(BALL.frictionPerSecond, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();

  const mouthTop = PITCH.centerY - GOAL.halfHeight;
  const mouthBottom = PITCH.centerY + GOAL.halfHeight;

  // Goal posts: small circles the ball rebounds from.
  for (const postX of [PITCH.left, PITCH.right]) {
    for (const postY of [mouthTop, mouthBottom]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      const min = GOAL.postRadius + BALL.radius;
      if (d > 0.001 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = postX + nx * min;
        ball.y = postY + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * BALL.bounceKeep;
        ball.vy = (ball.vy - 2 * dot * ny) * BALL.bounceKeep;
      }
    }
  }

  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  if (ball.x - BALL.radius > PITCH.right && inMouth) return 'goal-right';
  if (ball.x + BALL.radius < PITCH.left && inMouth) return 'goal-left';
  if (
    ball.x < PITCH.left - 26 || ball.x > PITCH.right + 26 ||
    ball.y < PITCH.top - 18 || ball.y > PITCH.bottom + 18
  ) {
    return 'out';
  }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 3;
      if (d > 0.001 && d < min) {
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  const step = Math.min(d, speed * dt);
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  if (Math.abs(dx) > 4) player.facing = dx > 0 ? 1 : -1;
  player.x = clamp(player.x, PITCH.left - 8, PITCH.right + 8);
  player.y = clamp(player.y, PITCH.top - 4, PITCH.bottom + 4);
  return d - step < 3;
}
