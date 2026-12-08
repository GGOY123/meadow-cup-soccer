// Meadow Cup Soccer — match state and rules: clock, possession, goals,
// restarts and the golden-goal finish. Pure logic with no DOM access so the
// Node simulation test can play whole matches headlessly.

import { BALL, MATCH, PITCH, PLAYER, clamp, distance } from './config.js';
import { TEAM_EMBER, TEAM_INFO, TEAM_MEADOW, createPlayers, nearestPlayer, resetToKickoff } from './teams.js';
import { createBall, kickBall, movePlayerToward, separatePlayers, stepBall } from './physics.js';
import { bestPassTarget, decideAi, passTo, shootAt, staminaStep } from './ai.js';

export const PHASE = {
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  RESTART: 'restart',
  FULLTIME: 'fulltime',
};

export function createMatch() {
  const players = createPlayers();
  const ball = createBall();
  const state = {
    players,
    ball,
    phase: PHASE.KICKOFF,
    phaseTimer: MATCH.kickoffPauseSeconds,
    clock: 0,
    goldenGoal: false,
    score: [0, 0],
    controlledId: null,
    charge: 0,
    charging: false,
    commentary: 'Welcome to the Meadow Cup final. Meadow in teal, Ember in coral.',
    banner: null,
    bannerTimer: 0,
    events: [],
    stats: {
      shots: [0, 0],
      passes: [0, 0],
      passesCompleted: [0, 0],
      possessionTicks: [0, 0],
      tackles: [0, 0],
    },
    lastScorer: null,
    restartKind: null,
    winner: null,
  };
  const striker = resetToKickoff(players, TEAM_MEADOW);
  ball.owner = striker;
  ball.x = striker.x + 16;
  ball.y = striker.y;
  state.controlledId = striker.id;
  return state;
}

export function controlledPlayer(state) {
  return state.players.find((player) => player.id === state.controlledId) || null;
}

function setCommentary(state, line) {
  state.commentary = line;
  state.events.push({ type: 'commentary', line });
}

function setBanner(state, text, seconds = 1.6) {
  state.banner = text;
  state.bannerTimer = seconds;
}

export function stepMatch(state, input, dt) {
  state.events.length = 0;
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
  }
  if (state.phase === PHASE.FULLTIME) return state;

  if (state.phase !== PHASE.PLAY) {
    state.phaseTimer -= dt;
    idlePlayers(state, dt);
    if (state.phaseTimer <= 0) {
      state.phase = PHASE.PLAY;
      setCommentary(state, state.phase === PHASE.PLAY && state.clock === 0
        ? 'And we are under way in the Meadow Cup final.'
        : 'Play resumes.');
      state.events.push({ type: 'whistle', kind: 'play' });
    }
    return state;
  }

  state.clock += dt;
  const limit = MATCH.durationSeconds + (state.goldenGoal ? MATCH.goldenGoalSeconds : 0);
  if (state.clock >= limit) {
    if (!state.goldenGoal && state.score[0] === state.score[1]) {
      state.goldenGoal = true;
      setBanner(state, 'GOLDEN GOAL — next goal wins', 2.4);
      setCommentary(state, 'Level at full time. Golden goal: the next goal lifts the cup.');
      state.events.push({ type: 'whistle', kind: 'golden' });
    } else {
      finishMatch(state);
      return state;
    }
  }

  updateControlled(state);
  applyPlayerInput(state, input, dt);
  applyAi(state, dt);
  separatePlayers(state.players);

  const ballResult = stepBall(state.ball, dt);
  collectLooseBall(state);
  keeperSave(state);
  if (ballResult === 'goal-left' || ballResult === 'goal-right') {
    onGoal(state, ballResult === 'goal-right' ? TEAM_MEADOW : TEAM_EMBER);
  } else if (ballResult === 'out') {
    onOutOfBounds(state);
  }

  if (state.ball.owner) state.stats.possessionTicks[state.ball.owner.team] += 1;
  for (const player of state.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.holdTimer = Math.max(0, (player.holdTimer || 0) - dt);
  }
  return state;
}

function idlePlayers(state, dt) {
  for (const player of state.players) {
    movePlayerToward(player, player.targetX, player.targetY, 60, dt);
    staminaStep(player, false, dt);
  }
  if (state.ball.owner) {
    state.ball.x = state.ball.owner.x + state.ball.owner.facing * 16;
    state.ball.y = state.ball.owner.y + 4;
  }
}

function updateControlled(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === TEAM_MEADOW) {
    state.controlledId = ball.owner.id;
    return;
  }
  const nearest = nearestPlayer(state.players, ball.x, ball.y, TEAM_MEADOW, true);
  if (nearest) state.controlledId = nearest.id;
}

function applyPlayerInput(state, input, dt) {
  const player = controlledPlayer(state);
  if (!player) return;
  const ball = state.ball;
  const hasBall = ball.owner === player;

  const moveLength = Math.hypot(input.moveX || 0, input.moveY || 0);
  const wantsSprint = Boolean(input.sprint) && moveLength > 0.1;
  const sprinting = staminaStep(player, wantsSprint, dt);
  if (moveLength > 0.1) {
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const tired = player.stamina < 0.25 ? PLAYER.tiredSpeedScale : 1;
    movePlayerToward(
      player,
      player.x + (input.moveX / moveLength) * 60,
      player.y + (input.moveY / moveLength) * 60,
      speed * tired,
      dt,
    );
  }

  if (hasBall && input.pass) {
    const pass = bestPassTarget(player, state.players, ball);
    if (pass) {
      passTo(ball, player, pass.player);
      state.stats.passes[TEAM_MEADOW] += 1;
      setCommentary(state, `${player.name} slides it to ${pass.player.name}. Meadow shape the move.`);
      state.events.push({ type: 'kick', kind: 'pass' });
    }
  }

  if (hasBall && input.shootHeld) {
    state.charging = true;
    state.charge = clamp(state.charge + dt / BALL.shotChargeSeconds, 0, 1);
  } else if (state.charging) {
    if (hasBall) {
      const aimX = input.aimX ?? PITCH.right;
      const aimY = input.aimY ?? PITCH.centerY;
      shootAt(ball, player, aimX, aimY, Math.max(state.charge, 0.25));
      state.stats.shots[TEAM_MEADOW] += 1;
      state.lastShotBy = { name: player.name, team: player.team };
      setCommentary(state, `${player.name} lets fly toward the far corner.`);
      state.events.push({ type: 'kick', kind: 'shot' });
    }
    state.charging = false;
    state.charge = 0;
  }

  if (!hasBall && input.tackle && player.tackleCooldown <= 0) {
    player.tackleCooldown = PLAYER.tackleCooldownSeconds;
    const carrier = ball.owner;
    if (carrier && carrier.team === TEAM_EMBER && distance(player.x, player.y, carrier.x, carrier.y) < PLAYER.tackleRange + 18) {
      ball.owner = player;
      carrier.hasBall = false;
      player.hasBall = true;
      state.stats.tackles[TEAM_MEADOW] += 1;
      setCommentary(state, `${player.name} nips in and wins it back. Meadow press pays off.`);
      state.events.push({ type: 'kick', kind: 'tackle' });
    }
  }
}

function applyAi(state, dt) {
  for (const player of state.players) {
    if (player.id === state.controlledId && player.team === TEAM_MEADOW) continue;
    const intent = decideAi(player, state);
    if (intent.kind === 'pass' && state.ball.owner === player) {
      passTo(state.ball, player, intent.receiver);
      state.stats.passes[player.team] += 1;
      setCommentary(state, `${player.name} finds ${intent.receiver.name} in space.`);
      state.events.push({ type: 'kick', kind: 'pass' });
      continue;
    }
    if (intent.kind === 'shoot' && state.ball.owner === player) {
      shootAt(state.ball, player, intent.x, intent.y, intent.charge);
      state.stats.shots[player.team] += 1;
      state.lastShotBy = { name: player.name, team: player.team };
      setCommentary(state, `${player.name} shoots for ${TEAM_INFO[player.team].name}.`);
      state.events.push({ type: 'kick', kind: 'shot' });
      continue;
    }
    if (intent.kind === 'press') {
      const carrier = state.ball.owner;
      const sprinting = staminaStep(player, intent.sprint, dt);
      movePlayerToward(player, intent.x, intent.y, (sprinting ? PLAYER.aiSprintSpeed : PLAYER.aiSpeed), dt);
      if (
        carrier && carrier.team !== player.team && player.tackleCooldown <= 0 &&
        distance(player.x, player.y, carrier.x, carrier.y) < PLAYER.tackleRange
      ) {
        player.tackleCooldown = PLAYER.tackleCooldownSeconds;
        // Pressing wins the ball only sometimes; a beaten press leaves space.
        if (Math.random() < 0.45) {
          state.ball.owner = player;
          carrier.hasBall = false;
          player.hasBall = true;
          state.stats.tackles[player.team] += 1;
          setCommentary(state, `${player.name} presses and steals it for ${TEAM_INFO[player.team].name}.`);
          state.events.push({ type: 'kick', kind: 'tackle' });
        }
      }
      continue;
    }
    const sprinting = staminaStep(player, Boolean(intent.sprint), dt);
    const speed = player.role === 'keeper'
      ? PLAYER.keeperSpeed
      : sprinting ? PLAYER.aiSprintSpeed : PLAYER.aiSpeed;
    movePlayerToward(player, intent.x, intent.y, speed, dt);
  }
}

// The intended receiver gets extra reach and a higher control speed:
// passes must complete, or the passing game reads broken and every lane
// the tactics frame promises would be a lie.
function collectLooseBall(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of state.players) {
    if (player.kickCooldown > 0) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    const isReceiver = ball.intendedReceiver === player;
    const reach = (ball.z > 22 ? PLAYER.controlRadius - 6 : PLAYER.controlRadius) + (isReceiver ? 9 : 0);
    if (d < reach && speed < (isReceiver ? 540 : 430)) {
      const intended = ball.intendedReceiver;
      ball.owner = player;
      player.hasBall = true;
      player.holdTimer = 0.5;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      if (intended && intended.team === player.team) {
        state.stats.passesCompleted[player.team] += 1;
      }
      if (intended && intended.team !== player.team) {
        setCommentary(state, `${player.name} cuts out the pass.`);
      }
      ball.intendedReceiver = null;
      return;
    }
  }
}

function keeperSave(state) {
  const ball = state.ball;
  if (ball.owner) return;
  for (const keeper of state.players) {
    if (keeper.role !== 'keeper') continue;
    const d = distance(keeper.x, keeper.y, ball.x, ball.y);
    // Faster and higher shots shrink the save window; placement beats power.
    const shotSpeed = Math.hypot(ball.vx, ball.vy);
    const reach = clamp(25 - (shotSpeed - 300) * 0.028, 12, 25) - (ball.z > 26 ? 5 : 0);
    if (d < reach && shotSpeed > 120) {
      const attack = TEAM_INFO[keeper.team].attackDirection;
      kickBall(ball, keeper, attack, (ball.y < keeper.y ? -0.5 : 0.5), 330, 60);
      setCommentary(state, `${keeper.name} gets strong hands to it. Saved.`);
      state.events.push({ type: 'kick', kind: 'save' });
      setBanner(state, 'SAVED', 0.9);
      return;
    }
  }
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.lastScorer = scoringTeam;
  const scorerName = TEAM_INFO[scoringTeam].name;
  setBanner(state, `GOAL — ${scorerName}`, 2.2);
  const scorerLine = state.lastShotBy && state.lastShotBy.team === scoringTeam
    ? `${state.lastShotBy.name} scores for ${scorerName}. It crosses the line and the crowd surges.`
    : `It crosses the line. ${scorerName} score, and the crowd surges.`;
  setCommentary(state, scorerLine);
  state.events.push({ type: 'goal', team: scoringTeam });
  state.events.push({ type: 'whistle', kind: 'goal' });

  if (state.goldenGoal) {
    finishMatch(state);
    return;
  }
  const kickoffTeam = 1 - scoringTeam;
  const striker = resetToKickoff(state.players, kickoffTeam);
  state.ball.owner = striker;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.x = striker.x + TEAM_INFO[kickoffTeam].attackDirection * 16;
  state.ball.y = striker.y;
  state.phase = PHASE.GOAL;
  state.phaseTimer = MATCH.goalPauseSeconds;
}

function onOutOfBounds(state) {
  const ball = state.ball;
  const lastTeam = ball.lastTouchTeam ?? TEAM_MEADOW;
  const other = 1 - lastTeam;
  let kind = 'throw-in';
  let placeX = clamp(ball.x, PITCH.left + 20, PITCH.right - 20);
  let placeY = ball.y < PITCH.centerY ? PITCH.top + 14 : PITCH.bottom - 14;
  if (ball.x <= PITCH.left || ball.x >= PITCH.right) {
    const attackingTeam = ball.x >= PITCH.right ? TEAM_MEADOW : TEAM_EMBER;
    if (lastTeam === attackingTeam) {
      kind = 'goal-kick';
      placeX = ball.x >= PITCH.right ? PITCH.right - 60 : PITCH.left + 60;
      placeY = PITCH.centerY;
    } else {
      kind = 'corner';
      placeX = ball.x >= PITCH.right ? PITCH.right - 14 : PITCH.left + 14;
      placeY = ball.y < PITCH.centerY ? PITCH.top + 14 : PITCH.bottom - 14;
    }
  }
  const receiver = nearestPlayer(state.players, placeX, placeY, other, true);
  receiver.x = placeX;
  receiver.y = placeY;
  ball.owner = receiver;
  receiver.hasBall = true;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.x = placeX;
  ball.y = placeY;
  state.restartKind = kind;
  setBanner(state, kind.toUpperCase(), 1.0);
  setCommentary(state, `${kind === 'corner' ? 'Corner' : kind === 'goal-kick' ? 'Goal kick' : 'Throw-in'} to ${TEAM_INFO[other].name}.`);
  state.phase = PHASE.RESTART;
  state.phaseTimer = MATCH.restartPauseSeconds;
}

function finishMatch(state) {
  state.phase = PHASE.FULLTIME;
  state.winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? TEAM_MEADOW : TEAM_EMBER;
  setBanner(state, 'FULL TIME', 3);
  setCommentary(state, state.winner === null
    ? 'Full time, and the cup is shared after a draw.'
    : `Full time. ${TEAM_INFO[state.winner].name} lift the Meadow Cup.`);
  state.events.push({ type: 'whistle', kind: 'fulltime' });
  state.events.push({ type: 'fulltime', winner: state.winner });
}

export function possessionPercent(state) {
  const total = state.stats.possessionTicks[0] + state.stats.possessionTicks[1];
  if (total === 0) return [50, 50];
  const meadow = Math.round((state.stats.possessionTicks[0] / total) * 100);
  return [meadow, 100 - meadow];
}

export function passLaneFor(state) {
  const carrier = state.ball.owner;
  if (!carrier) return null;
  const pass = bestPassTarget(carrier, state.players, state.ball);
  if (!pass) return null;
  return { from: carrier, to: pass.player, clearance: pass.clearance };
}
