// Meadow Cup Soccer — canvas painting: striped pitch with every marking,
// kit-readable players, a ball that reads at speed, crowd stands and goal
// confetti. Everything is procedural; there are no image assets to load.

import { BALL, BOX, GOAL, PALETTE, PITCH, PLAYER, VIEW, clamp } from './config.js';
import { TEAM_INFO } from './teams.js';
import { passLaneFor } from './match.js';

// A shot in flight: loose ball, airborne, travelling fast. The crowd and
// the keeper both react to it, so a still frame carries the shot's story.
export function shotInFlight(state) {
  const ball = state.ball;
  return !ball.owner && ball.z > 6 && Math.hypot(ball.vx, ball.vy) > 120;
}

export function drawScene(ctx, state, view) {
  drawStands(ctx, state, view.time);
  drawPitch(ctx);
  drawGoals(ctx, state);
  drawPassLane(ctx, state);
  drawPlayers(ctx, state, view);
  drawBall(ctx, state);
  drawAim(ctx, state, view);
  drawGoalConfettiBurst(ctx, state, view);
}

// The stands react to shots in flight, not only to goals: a still frame
// must carry the shot's stakes, and a silent crowd would say the moment
// does not matter.
function drawStands(ctx, state, time) {
  ctx.fillStyle = '#17324a';
  ctx.fillRect(0, 84, VIEW.width, 40);
  ctx.fillRect(0, 596, VIEW.width, 40);
  const celebrating = state.banner && state.banner.startsWith('GOAL');
  // The crowd surges while a shot is in the air too, not only after a goal.
  const reacting = celebrating || shotInFlight(state);
  drawCrowdBand(ctx, 84, 40, time, reacting, 0);
  drawCrowdBand(ctx, 596, 40, time, reacting, 7);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M E A D O W   C U P   F I N A L', VIEW.width / 2, 110);
}

function drawCrowdBand(ctx, top, height, time, celebrating, seedOffset) {
  const rows = 3;
  for (let row = 0; row < rows; row += 1) {
    for (let i = 0; i < 86; i += 1) {
      const x = 14 + i * 14.6 + (row % 2) * 6;
      const bounce = celebrating
        ? Math.abs(Math.sin(time * 6 + i * 0.7 + seedOffset)) * 7
        : Math.sin(time * 1.6 + i * 0.35 + row) * 1.1;
      const y = top + 10 + row * 11 - bounce;
      const hue = (i * 37 + row * 61 + seedOffset * 13) % 360;
      ctx.fillStyle = `hsl(${hue} 55% ${celebrating ? 68 : 55}%)`;
      ctx.beginPath();
      ctx.arc(x, y, celebrating ? 4.6 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (celebrating) {
        ctx.strokeStyle = `hsl(${hue} 55% 68%)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 2);
        ctx.lineTo(x - 8, y - 6);
        ctx.moveTo(x + 4, y + 2);
        ctx.lineTo(x + 8, y - 6);
        ctx.stroke();
      }
    }
  }
}

function drawPitch(ctx) {
  const stripes = 12;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.height);
  }
  // Worn patches in the heavy-traffic areas so the pitch reads as played on.
  ctx.fillStyle = 'rgba(120,90,40,0.10)';
  for (const [wx, wy, wr] of [
    [PITCH.centerX, PITCH.centerY, 90],
    [PITCH.left + 120, PITCH.centerY, 70],
    [PITCH.right - 120, PITCH.centerY, 70],
  ]) {
    ctx.beginPath();
    ctx.ellipse(wx, wy, wr, wr * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and center circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  drawBox(ctx, PITCH.left, 1);
  drawBox(ctx, PITCH.right, -1);
  drawCornerArcs(ctx);
}

function drawBox(ctx, goalLineX, direction) {
  const cy = PITCH.centerY;
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(
    direction === 1 ? goalLineX : goalLineX - BOX.width,
    cy - BOX.halfHeight,
    BOX.width,
    BOX.halfHeight * 2,
  );
  ctx.strokeRect(
    direction === 1 ? goalLineX : goalLineX - BOX.sixWidth,
    cy - BOX.sixHalfHeight,
    BOX.sixWidth,
    BOX.sixHalfHeight * 2,
  );
  const spotX = goalLineX + direction * BOX.spotDistance;
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(spotX, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(spotX, cy, 62, direction === 1 ? -0.95 : Math.PI - 0.95, direction === 1 ? 0.95 : Math.PI + 0.95);
  ctx.stroke();
}

function drawCornerArcs(ctx) {
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  const corners = [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 14, start, start + Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x - 2, y - 12, 4, 12);
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 12);
    ctx.lineTo(x + 11, y - 8);
    ctx.lineTo(x + 2, y - 4);
    ctx.fillStyle = '#e4572e';
    ctx.fill();
  }
}

function drawGoals(ctx, state) {
  drawGoal(ctx, PITCH.left, -1, state);
  drawGoal(ctx, PITCH.right, 1, state);
}

function drawGoal(ctx, lineX, outward, state) {
  const cy = PITCH.centerY;
  const top = cy - GOAL.halfHeight;
  const bottom = cy + GOAL.halfHeight;
  const backX = lineX + outward * GOAL.depth;
  // Net.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  const ripple = state.banner && state.banner.startsWith('GOAL') ? 3 : 0;
  for (let i = 0; i <= 6; i += 1) {
    const y = top + (i / 6) * (bottom - top);
    ctx.beginPath();
    ctx.moveTo(lineX, y);
    ctx.lineTo(backX, y + Math.sin(i * 1.7) * ripple);
    ctx.stroke();
  }
  for (let i = 0; i <= 4; i += 1) {
    const x = lineX + (i / 4) * GOAL.depth * outward;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  // Frame and posts — heavy white so both goals read at thumbnail size.
  ctx.strokeStyle = 'rgba(255,210,63,0.35)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(lineX, top);
  ctx.lineTo(lineX, bottom);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(backX, top);
  ctx.lineTo(lineX, top);
  ctx.lineTo(lineX, bottom);
  ctx.lineTo(backX, bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const y of [top, bottom]) {
    ctx.beginPath();
    ctx.arc(lineX, y, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The lane turns gold only when its clearance beats 40: the color is the
// pass choice taught in the still — gold means release it, white means
// the lane is a trap.
function drawPassLane(ctx, state) {
  const lane = passLaneFor(state);
  if (!lane || state.phase !== 'play') return;
  const open = lane.clearance > 40;
  ctx.save();
  ctx.strokeStyle = open ? 'rgba(255,210,63,0.85)' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(lane.from.x, lane.from.y);
  ctx.lineTo(lane.to.x, lane.to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = open ? '#ffd23f' : 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(lane.to.x, lane.to.y, PLAYER.radius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlayers(ctx, state, view) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player, view);
}

// The stamina ring is the move's budget made visible: gold arc for what
// is left, faint ring for what the sprint already spent.
function drawStaminaRing(ctx, player) {
  ctx.strokeStyle = 'rgba(253,253,248,0.35)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = player.stamina < 0.25 ? '#e4572e' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * player.stamina);
  ctx.stroke();
}

// Speed lines behind a sprinting carrier: motion the still can show.
function drawSprintStreaks(ctx, player) {
  if (!player.sprinting) return;
  const speed = Math.hypot(player.vx, player.vy) || 1;
  const ux = player.vx / speed;
  const uy = player.vy / speed;
  ctx.strokeStyle = 'rgba(255,210,63,0.75)';
  ctx.lineWidth = 2.5;
  for (const offset of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.moveTo(player.x - ux * 16 - uy * offset, player.y - uy * 16 + ux * offset);
    ctx.lineTo(player.x - ux * 30 - uy * offset, player.y - uy * 30 + ux * offset);
    ctx.stroke();
  }
}

function drawPlayer(ctx, state, player, view) {
  const info = TEAM_INFO[player.team];
  const isKeeper = player.role === 'keeper';
  const shirt = isKeeper ? PALETTE.keeperShirt : info.shirt;
  const running = Math.hypot(player.vx, player.vy) > 12;
  const stride = running ? Math.sin(view.time * 11 + player.id * 1.7) * 4 : 0;
  // Keeper dive: a shot flying at this keeper's goal stretches him toward
  // the ball — body elongated, glove reaching — so the save attempt reads
  // in a still frame.
  const ball = state.ball;
  const diving = isKeeper && shotInFlight(state)
    && (player.team === 1 ? ball.vx > 0 : ball.vx < 0)
    && Math.abs(ball.x - player.x) < 340;
  if (diving) {
    const reachY = clamp(ball.y - ball.z * 0.55, player.y - 26, player.y + 26);
    const gloveX = player.x + (player.team === 1 ? -22 : 22);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 13, 20, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(gloveX, reachY);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,33,43,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fdfdf8';
    ctx.beginPath();
    ctx.arc(gloveX, reachY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10212b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 9, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2b2e';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(player.number), player.x, player.y + 4);
    return;
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  drawSprintStreaks(ctx, player);

  // Legs in shorts color, offset by stride.
  ctx.fillStyle = isKeeper ? '#2b2b2e' : info.shorts;
  ctx.fillRect(player.x - 7 + stride * 0.4, player.y + 5, 5, 8);
  ctx.fillRect(player.x + 2 - stride * 0.4, player.y + 5, 5, 8);

  // Body: shirt circle with a readable pattern (sash or chest band),
  // drawn a touch larger than the physics radius so kits stay readable
  // when the frame shrinks to contact-sheet size.
  const drawRadius = PLAYER.radius + 1.5;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, drawRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(player.x, player.y, drawRadius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = isKeeper ? '#2b2b2e' : info.trim;
  if (info.pattern === 'sash' && !isKeeper) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(0.7);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();
  } else {
    ctx.fillRect(player.x - PLAYER.radius, player.y - 3, PLAYER.radius * 2, 6);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(16,33,43,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Head.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 9, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,33,43,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Shirt number.
  ctx.fillStyle = isKeeper ? '#2b2b2e' : info.pattern === 'sash' ? '#0b3d5c' : '#fdfdf8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), player.x, player.y + 4);

  // Controlled marker + stamina ring.
  if (player.id === state.controlledId && state.phase === 'play') {
    drawStaminaRing(ctx, player);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('YOU', player.x, player.y - 22);
    ctx.beginPath();
    ctx.moveTo(player.x - 5, player.y - 19);
    ctx.lineTo(player.x + 5, player.y - 19);
    ctx.lineTo(player.x, player.y - 14);
    ctx.fill();
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = clamp(ball.z, 0, BALL.maxHeight);
  const drawY = ball.y - lift * 0.55;
  const radius = BALL.radius + lift * 0.09;
  // Rising-shot arc: the trail lifted progressively, a height line down to
  // the shadow, and a ring where the ball will land — the shot's curve
  // reads in a single still frame, not only in motion.
  if (shotInFlight(state)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ball.trail.forEach((point, index) => {
      const t = ball.trail.length > 1 ? index / (ball.trail.length - 1) : 1;
      const px = point.x;
      const py = point.y - lift * 0.55 * t * t;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.lineTo(ball.x, drawY);
    ctx.stroke();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(ball.x, drawY + radius);
    ctx.lineTo(ball.x, ball.y + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    const fallTime = (ball.vz + Math.sqrt(ball.vz * ball.vz + 2 * 260 * Math.max(ball.z, 0))) / 260;
    const landX = ball.x + ball.vx * fallTime;
    const landY = ball.y + ball.vy * fallTime;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(landX, landY + 6, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Motion trail so the ball reads at speed.
  ball.trail.forEach((point, index) => {
    ctx.fillStyle = `rgba(255,255,255,${0.08 + index * 0.03})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, BALL.radius - 1, 0, Math.PI * 2);
    ctx.fill();
  });
  // Shadow stays on the grass while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, BALL.radius + lift * 0.04, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#10212b';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#10212b';
  const spin = (ball.x + ball.y) * 0.02;
  for (let i = 0; i < 3; i += 1) {
    const angle = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.45, drawY + Math.sin(angle) * radius * 0.45, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAim(ctx, state, view) {
  if (state.phase !== 'play') return;
  const carrier = state.ball.owner;
  if (!carrier || carrier.id !== state.controlledId) return;
  const { aimX, aimY } = view;
  ctx.strokeStyle = state.charging ? '#ffd23f' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aimX - 13, aimY);
  ctx.lineTo(aimX - 4, aimY);
  ctx.moveTo(aimX + 4, aimY);
  ctx.lineTo(aimX + 13, aimY);
  ctx.moveTo(aimX, aimY - 13);
  ctx.lineTo(aimX, aimY - 4);
  ctx.moveTo(aimX, aimY + 4);
  ctx.lineTo(aimX, aimY + 13);
  ctx.stroke();
  if (state.charging) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,63,0.6)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(carrier.x, carrier.y);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.restore();
  }
}

// Confetti is sized for the contact sheet, not the full frame: at 384px
// a 6px flake vanishes, a 9px flake still reads.
function drawGoalConfettiBurst(ctx, state, view) {
  if (!state.banner || !state.banner.startsWith('GOAL')) return;
  const goalX = state.lastScorer === 0 ? PITCH.right : PITCH.left;
  for (let i = 0; i < 130; i += 1) {
    const seed = i * 73.7;
    const fall = ((view.time * 90 + seed * 3) % 260);
    const x = goalX + Math.sin(seed) * 200 + Math.sin(view.time * 2 + i) * 8;
    const y = PITCH.centerY - 130 + fall;
    ctx.fillStyle = `hsl(${(i * 47) % 360} 85% 62%)`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(view.time * 3 + i);
    ctx.fillRect(-4.5, -3, 9, 6);
    ctx.restore();
  }
}
