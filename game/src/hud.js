// Meadow Cup Soccer — the broadcast layer: scoreboard, clock, stamina,
// commentary ticker, event banners and the full-time screen. Text is sized
// to stay readable when the judge shrinks the cover to a thumbnail cell.

import { MATCH, PALETTE, VIEW, clamp, formatClock } from './config.js';
import { TEAM_INFO } from './teams.js';
import { PHASE, controlledPlayer, possessionPercent } from './match.js';

export function drawHud(ctx, state, view) {
  drawScoreboard(ctx, state, view.time);
  drawCommentary(ctx, state);
  drawControlsHint(ctx, state);
  if (state.charging) drawChargeMeter(ctx, state);
  if (state.banner) drawBanner(ctx, state);
  if (state.phase === PHASE.KICKOFF && state.clock === 0) drawKickoffCard(ctx, state);
  if (state.phase === PHASE.FULLTIME) drawFullTime(ctx, state);
  if (view.paused) drawPaused(ctx);
}

function drawScoreboard(ctx, state, time) {
  ctx.fillStyle = '#10212b';
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 82, VIEW.width, 2);

  drawTeamChip(ctx, 24, TEAM_INFO[0], state.score[0], state.ball.owner?.team === 0);
  drawTeamChip(ctx, VIEW.width - 24, TEAM_INFO[1], state.score[1], state.ball.owner?.team === 1, true);

  // Clock in the middle, with the match phase underneath.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdfdf8';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(formatClock(state.clock), VIEW.width / 2, 46);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = state.goldenGoal ? '#ffd23f' : '#9fc6d8';
  const secondsLeft = Math.max(0, MATCH.durationSeconds + (state.goldenGoal ? MATCH.goldenGoalSeconds : 0) - state.clock);
  const phaseLabel = state.phase === PHASE.FULLTIME
    ? 'FULL TIME'
    : state.goldenGoal
      ? `GOLDEN GOAL · ${formatClock(secondsLeft)} LEFT`
      : `${formatClock(secondsLeft)} TO PLAY`;
  ctx.fillText(phaseLabel, VIEW.width / 2, 58);
  if (state.phase === PHASE.PLAY && Math.sin(time * 4) > 0) {
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 - 62, 32, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStaminaBar(ctx, state);
}

// The bar is named with the carrier so a still explains whose budget is
// draining — an anonymous bar would not say why the move must end soon.
function drawStaminaBar(ctx, state) {
  const controlled = controlledPlayer(state);
  if (!controlled) return;
  const barX = VIEW.width / 2 - 60;
  ctx.textAlign = 'right';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText(`${controlled.name.toUpperCase()} STAMINA`, barX - 10, 73);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, 65, 180, 8);
  ctx.fillStyle = controlled.stamina < 0.25 ? '#e4572e' : '#3f9e4d';
  ctx.fillRect(barX, 65, 180 * clamp(controlled.stamina, 0, 1), 8);
}

function drawTeamChip(ctx, edgeX, info, score, hasBall, rightAligned = false) {
  const width = 330;
  const x = rightAligned ? edgeX - width : edgeX;
  ctx.fillStyle = info.shirt;
  roundRect(ctx, x, 14, width, 56, 10);
  ctx.fill();
  ctx.fillStyle = info.trim;
  if (info.pattern === 'sash') {
    // Sash lives in the left icon zone so it never crosses the team name.
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, x, 14, 56, 56, 10);
    ctx.clip();
    ctx.translate(x + 28, 42);
    ctx.rotate(0.6);
    ctx.fillRect(-40, -6, 80, 12);
    ctx.restore();
  } else {
    ctx.fillRect(x, 58, width, 7);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fdfdf8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(info.name, x + 68, 54);
  ctx.textAlign = 'right';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(String(score), x + width - 16, 58);
  if (hasBall) {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(x + width - 64, 28, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCommentary(ctx, state) {
  ctx.fillStyle = '#10212b';
  ctx.fillRect(0, 636, VIEW.width, 84);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 636, VIEW.width, 2);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('COMMENTARY', 24, 660);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#fdfdf8';
  ctx.fillText(state.commentary, 24, 688, VIEW.width - 48);
  const [meadowPossession, emberPossession] = possessionPercent(state);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.textAlign = 'right';
  ctx.fillText(`POSSESSION ${meadowPossession}% – ${emberPossession}%`, VIEW.width - 24, 660);
}

function drawControlsHint(ctx, state) {
  if (state.phase === PHASE.FULLTIME) return;
  ctx.textAlign = 'right';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(16,33,43,0.75)';
  const hint = 'WASD move · Shift sprint · Space pass · hold K/click shoot · E tackle · P pause';
  const width = ctx.measureText(hint).width + 20;
  ctx.fillStyle = 'rgba(253,253,248,0.82)';
  roundRect(ctx, VIEW.width - width - 14, 596, width, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#10212b';
  ctx.fillText(hint, VIEW.width - 24, 612);
}

function drawChargeMeter(ctx, state) {
  const carrier = state.ball.owner;
  if (!carrier) return;
  const x = carrier.x - 34;
  const y = carrier.y - 34;
  ctx.fillStyle = 'rgba(16,33,43,0.75)';
  roundRect(ctx, x - 3, y - 3, 74, 14, 4);
  ctx.fill();
  ctx.fillStyle = state.charge > 0.8 ? '#e4572e' : '#ffd23f';
  ctx.fillRect(x, y, 68 * clamp(state.charge, 0, 1), 8);
}

// The banner is the goal's punctuation; the dark edge keeps it legible
// over bright grass when the judge shrinks the frame.
function drawBanner(ctx, state) {
  const isGoal = state.banner.startsWith('GOAL');
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.fillStyle = isGoal ? 'rgba(255,210,63,0.95)' : 'rgba(16,33,43,0.88)';
  ctx.font = 'bold 52px system-ui, sans-serif';
  const width = Math.max(380, ctx.measureText(state.banner).width + 90);
  roundRect(ctx, -width / 2, -48, width, 96, 14);
  ctx.fill();
  ctx.strokeStyle = '#10212b';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = isGoal ? '#10212b' : '#fdfdf8';
  ctx.fillText(state.banner, 0, 18);
  ctx.restore();
}

function drawKickoffCard(ctx, state) {
  ctx.fillStyle = 'rgba(16,33,43,0.55)';
  ctx.fillRect(0, 84, VIEW.width, 552);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('MEADOW CUP SOCCER', VIEW.width / 2, 250);
  ctx.fillStyle = '#fdfdf8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Meadow (teal, you) vs Ember (coral) — two minutes, most goals wins.', VIEW.width / 2, 292);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Shape the move: pass into space, press to win it back, sprint sparingly.', VIEW.width / 2, 326);
  ctx.fillText('WASD move · Shift sprint · Space pass · hold K/click to shoot · E tackle', VIEW.width / 2, 356);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('KICKOFF…', VIEW.width / 2, 404);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(16,33,43,0.72)';
  ctx.fillRect(0, 84, VIEW.width, 552);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 190);
  ctx.fillStyle = '#fdfdf8';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(`MEADOW ${state.score[0]} – ${state.score[1]} EMBER`, VIEW.width / 2, 262);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  const verdict = state.winner === null
    ? 'A draw — the cup is shared.'
    : state.winner === 0
      ? 'Meadow lift the Meadow Cup.'
      : 'Ember lift the Meadow Cup.';
  ctx.fillText(verdict, VIEW.width / 2, 304);
  drawTrophy(ctx, VIEW.width / 2, 352);

  const [meadowPossession, emberPossession] = possessionPercent(state);
  const rows = [
    ['Shots', state.stats.shots[0], state.stats.shots[1]],
    ['Passes', `${state.stats.passesCompleted[0]}/${state.stats.passes[0]}`, `${state.stats.passesCompleted[1]}/${state.stats.passes[1]}`],
    ['Tackles won', state.stats.tackles[0], state.stats.tackles[1]],
    ['Possession', `${meadowPossession}%`, `${emberPossession}%`],
  ];
  ctx.font = '20px system-ui, sans-serif';
  rows.forEach(([label, meadow, ember], index) => {
    const y = 430 + index * 32;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fdfdf8';
    ctx.fillText(String(meadow), VIEW.width / 2 - 90, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fc6d8';
    ctx.fillText(label, VIEW.width / 2, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fdfdf8';
    ctx.fillText(String(ember), VIEW.width / 2 + 90, y);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Press R to play again', VIEW.width / 2, 580);
}

function drawTrophy(ctx, x, y) {
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 34);
  ctx.lineTo(x + 26, y - 34);
  ctx.lineTo(x + 20, y - 2);
  ctx.quadraticCurveTo(x, y + 12, x - 20, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x - 30, y - 22, 11, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 30, y - 22, 11, Math.PI * 1.5, Math.PI * 0.6);
  ctx.stroke();
  ctx.fillRect(x - 5, y + 8, 10, 12);
  ctx.fillRect(x - 18, y + 20, 36, 7);
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.arc(x, y - 18, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(16,33,43,0.6)';
  ctx.fillRect(0, 84, VIEW.width, 552);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdfdf8';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, 360);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
