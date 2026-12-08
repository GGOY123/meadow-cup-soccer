// Meadow Cup Soccer — the two squads: kits, formation spots and player
// records. Meadow attacks right, Ember attacks left; spots are stored in
// pitch-normalized coordinates (0..1 across the pitch) per team.

import { PITCH, PLAYER, PALETTE } from './config.js';

export const TEAM_MEADOW = 0;
export const TEAM_EMBER = 1;

export const TEAM_INFO = [
  {
    id: TEAM_MEADOW,
    name: 'MEADOW',
    short: 'MEA',
    attackDirection: 1,
    shirt: PALETTE.meadowShirt,
    trim: PALETTE.meadowTrim,
    shorts: PALETTE.meadowShorts,
    pattern: 'sash',
  },
  {
    id: TEAM_EMBER,
    name: 'EMBER',
    short: 'EMB',
    attackDirection: -1,
    shirt: PALETTE.emberShirt,
    trim: PALETTE.emberTrim,
    shorts: PALETTE.emberShorts,
    pattern: 'band',
  },
];

// Formation spots for a 5-a-side side: keeper, two backs, a pivot, a striker.
// x runs from own goal (0) to the far goal (1); y runs top (0) to bottom (1).
const FORMATION = [
  { role: 'keeper', x: 0.035, y: 0.50, number: 1 },
  { role: 'back', x: 0.22, y: 0.24, number: 4 },
  { role: 'back', x: 0.22, y: 0.76, number: 5 },
  { role: 'pivot', x: 0.42, y: 0.50, number: 8 },
  { role: 'striker', x: 0.62, y: 0.50, number: 9 },
];

const NAMES = [
  ['Wren', 'Basil', 'Clover', 'Juniper', 'Rowan'],
  ['Flint', 'Emberly', 'Coal', 'Sable', 'Ash'],
];

export function spotToPitch(teamId, spot) {
  const info = TEAM_INFO[teamId];
  const xNorm = info.attackDirection === 1 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.left + xNorm * PITCH.width,
    y: PITCH.top + spot.y * PITCH.height,
  };
}

export function createPlayers() {
  const players = [];
  for (const info of TEAM_INFO) {
    FORMATION.forEach((spot, index) => {
      const home = spotToPitch(info.id, spot);
      players.push({
        id: info.id * 10 + index,
        team: info.id,
        role: spot.role,
        number: spot.number,
        name: NAMES[info.id][index],
        skin: PALETTE.skinTones[(index + info.id * 2) % PALETTE.skinTones.length],
        x: home.x,
        y: home.y,
        vx: 0,
        vy: 0,
        homeX: home.x,
        homeY: home.y,
        targetX: home.x,
        targetY: home.y,
        facing: info.attackDirection,
        stamina: 1,
        tackleCooldown: 0,
        kickCooldown: 0,
        sprinting: false,
        hasBall: false,
      });
    });
  }
  return players;
}

export function resetToKickoff(players, kickoffTeam) {
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.targetX = player.homeX;
    player.targetY = player.homeY;
    player.hasBall = false;
    player.kickCooldown = 0;
    player.tackleCooldown = 0;
  }
  // The kickoff striker stands on the center spot with the ball.
  const striker = players.find(
    (player) => player.team === kickoffTeam && player.role === 'striker',
  );
  striker.x = PITCH.centerX - TEAM_INFO[kickoffTeam].attackDirection * 14;
  striker.y = PITCH.centerY;
  striker.hasBall = true;
  return striker;
}

export function nearestPlayer(players, x, y, teamId = null, excludeKeeper = false) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (teamId !== null && player.team !== teamId) continue;
    if (excludeKeeper && player.role === 'keeper') continue;
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function teamPlayers(players, teamId) {
  return players.filter((player) => player.team === teamId);
}

export function playerSpeed(player, sprinting) {
  const tired = player.stamina < 0.25 ? PLAYER.tiredSpeedScale : 1;
  const base = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  return base * tired;
}
