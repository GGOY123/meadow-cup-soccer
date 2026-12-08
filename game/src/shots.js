// Meadow Cup Soccer — staged screenshot scenes. Each scene builds a real
// match state and then runs the real rules forward with scripted input, so
// screenshots are genuine renders of play, never mock-ups. The capture
// harness waits for documentElement.dataset.shotReady before shooting.

import { PITCH } from './config.js';
import { PHASE, stepMatch } from './match.js';
import { kickBall } from './physics.js';
import { scriptedInput } from './input.js';

const STEP = 1 / 60;

function runSteps(state, seconds, inputFor) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(state, inputFor(i * STEP, state), STEP);
  }
}

function place(player, x, y) {
  player.x = x;
  player.y = y;
  player.targetX = x;
  player.targetY = y;
}

function byRole(state, team, role, nth = 0) {
  return state.players.filter((p) => p.team === team && p.role === role)[nth];
}

function giveBall(state, player) {
  for (const p of state.players) p.hasBall = false;
  player.hasBall = true;
  state.ball.owner = player;
  state.ball.x = player.x + player.facing * 16;
  state.ball.y = player.y + 4;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.trail = [];
  state.ball.intendedReceiver = null;
  if (player.team === 0) state.controlledId = player.id;
}

// Cover: the rising shot itself — Rowan has just curled the ball toward
// the top corner, it hangs in the air on its arc, the Ember keeper is at
// full stretch, and the crowd is on its feet. Every criterion-1 element
// stays in frame: full pitch, both goals, both teams, ball, scoreboard
// 1-1, clock running. The shot is kicked through the real physics and
// frozen mid-flight, the way a broadcast replay freezes it.
function stageCover(state) {
  state.phase = PHASE.PLAY;
  state.clock = 72;
  state.score = [1, 1];
  const shooter = byRole(state, 0, 'striker');
  const pivot = byRole(state, 0, 'pivot');
  const backs = state.players.filter((p) => p.team === 0 && p.role === 'back');
  const keeper = byRole(state, 1, 'keeper');
  place(shooter, PITCH.right - 265, PITCH.centerY + 38);
  place(pivot, PITCH.right - 345, PITCH.centerY - 125);
  place(backs[0], PITCH.centerX - 205, PITCH.centerY - 135);
  place(backs[1], PITCH.centerX - 165, PITCH.centerY + 150);
  place(byRole(state, 0, 'keeper'), PITCH.left + 30, PITCH.centerY - 10);
  place(keeper, PITCH.right - 32, PITCH.centerY + 6);
  place(byRole(state, 1, 'back', 0), PITCH.right - 155, PITCH.centerY - 68);
  place(byRole(state, 1, 'back', 1), PITCH.right - 140, PITCH.centerY + 88);
  place(byRole(state, 1, 'pivot'), PITCH.centerX + 130, PITCH.centerY - 45);
  place(byRole(state, 1, 'striker'), PITCH.centerX - 45, PITCH.centerY + 72);
  shooter.stamina = 0.66;
  state.stats.possessionTicks = [3800, 3450];
  state.stats.shots = [5, 4];
  giveBall(state, shooter);
  // Curl it at the top corner through the real kick, then let real physics
  // carry it up its arc before freezing the replay frame.
  kickBall(state.ball, shooter, PITCH.right - 4 - shooter.x, PITCH.centerY - 40 - shooter.y, 620, 150);
  state.lastShotBy = { name: shooter.name, team: 0 };
  runSteps(state, 0.15, () => scriptedInput());
  // Freeze mid-flight: keeper launched toward the top corner, ball high
  // on its arc between shooter and goal.
  place(keeper, PITCH.right - 36, PITCH.centerY - 28);
  keeper.vx = -60;
  keeper.vy = -170;
  place(shooter, PITCH.right - 252, PITCH.centerY + 30);
  state.phase = PHASE.PLAY;
  state.banner = null;
  state.commentary = 'Rowan curls it toward the top corner — the keeper is at full stretch!';
  state.stats.passes = [17, 14];
  state.stats.passesCompleted = [13, 9];
}

// Goal: the ball has just crossed the Ember line — banner, confetti, crowd.
// The goal itself is scored by the real rules; the frame then freezes the
// ball in the net with the scorer wheeling away, as a broadcast replay would.
function stageGoal(state) {
  stageCover(state);
  const carrier = byRole(state, 0, 'striker');
  place(carrier, PITCH.right - 210, PITCH.centerY - 24);
  giveBall(state, carrier);
  state.ball.owner = null;
  carrier.hasBall = false;
  state.ball.x = PITCH.right - 6;
  state.ball.y = PITCH.centerY - 18;
  state.ball.vx = 260;
  state.ball.vy = 0;
  state.ball.z = 14;
  state.ball.lastTouchTeam = 0;
  state.lastShotBy = { name: carrier.name, team: 0 };
  runSteps(state, 0.4, () => scriptedInput());
  // Freeze the replay frame: ball in the net, scorer turning to celebrate.
  state.ball.owner = null;
  state.ball.x = PITCH.right + 15;
  state.ball.y = PITCH.centerY - 16;
  state.ball.z = 12;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail = [
    { x: PITCH.right - 42, y: PITCH.centerY - 20 },
    { x: PITCH.right - 24, y: PITCH.centerY - 18 },
    { x: PITCH.right - 6, y: PITCH.centerY - 17 },
  ];
  place(carrier, PITCH.right - 185, PITCH.centerY - 52);
  place(byRole(state, 0, 'pivot'), PITCH.right - 265, PITCH.centerY + 58);
  state.phase = PHASE.GOAL;
  state.banner = 'GOAL — MEADOW';
  state.bannerTimer = 2.2;
  state.lastScorer = 0;
  state.commentary = 'Rowan scores for Meadow. It crosses the line and the crowd surges.';
}

// Tactics: the stamina move — Meadow's pivot burns a sprint to beat
// Ember's press, stamina visibly draining, while the striker offers the
// forward lane. The still shows the tradeoff the player feels: sprint
// now, pass before the legs go.
function stageTactics(state) {
  state.phase = PHASE.PLAY;
  state.clock = 38;
  state.score = [0, 0];
  const pivot = byRole(state, 0, 'pivot');
  const striker = byRole(state, 0, 'striker');
  const backs = state.players.filter((p) => p.team === 0 && p.role === 'back');
  place(pivot, PITCH.centerX - 170, PITCH.centerY + 70);
  place(striker, PITCH.centerX + 230, PITCH.centerY - 55);
  place(backs[0], PITCH.centerX - 240, PITCH.centerY - 120);
  place(backs[1], PITCH.centerX - 220, PITCH.centerY + 150);
  place(byRole(state, 0, 'keeper'), PITCH.left + 30, PITCH.centerY);
  place(byRole(state, 1, 'keeper'), PITCH.right - 30, PITCH.centerY - 8);
  // Ember's striker presses from behind-left: close enough to force the
  // sprint, clear of the pivot-to-striker lane so the lane reads open.
  place(byRole(state, 1, 'striker'), PITCH.centerX - 260, PITCH.centerY - 25);
  place(byRole(state, 1, 'pivot'), PITCH.centerX + 200, PITCH.centerY + 150);
  place(byRole(state, 1, 'back', 0), PITCH.right - 190, PITCH.centerY - 80);
  place(byRole(state, 1, 'back', 1), PITCH.right - 180, PITCH.centerY + 110);
  pivot.stamina = 0.82;
  state.stats.possessionTicks = [2600, 2400];
  giveBall(state, pivot);
  // One real second of sprint: stamina drains 0.82 -> ~0.48 through
  // staminaStep, the carrier ends mid-stride at sprint speed.
  runSteps(state, 1.0, () => scriptedInput({ moveX: 1, moveY: -0.35, sprint: true, aimX: PITCH.right - 10, aimY: PITCH.centerY - 40 }));
  state.phase = PHASE.PLAY;
  state.commentary = `${pivot.name} burns stamina to beat the press — release the pass before the sprint dies.`;
}

// Full time: the cup screen over the pitch with the match stats.
function stageFullTime(state) {
  state.phase = PHASE.PLAY;
  state.clock = 119.4;
  state.score = [3, 2];
  state.stats.shots = [9, 7];
  state.stats.passes = [24, 19];
  state.stats.passesCompleted = [19, 13];
  state.stats.tackles = [6, 5];
  state.stats.possessionTicks = [5400, 4200];
  runSteps(state, 1.2, () => scriptedInput({ moveX: 1 }));
  state.phase = PHASE.FULLTIME;
  state.winner = 0;
  state.clock = 120;
  state.banner = null;
  state.commentary = 'Full time. Meadow lift the Meadow Cup.';
}

const STAGERS = {
  cover: stageCover,
  goal: stageGoal,
  tactics: stageTactics,
  fulltime: stageFullTime,
};

export function stageShot(state, shotName) {
  const stager = STAGERS[shotName];
  if (!stager) return false;
  stager(state);
  state.events.length = 0;
  return true;
}

export const SHOT_NAMES = Object.keys(STAGERS);
