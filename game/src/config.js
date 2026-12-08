// Meadow Cup Soccer — shared geometry, pacing and palette constants.
// The canvas is fixed at 1280x720 so screenshots frame identically on any
// desktop; CSS scales it to the window without changing game coordinates.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 76,
  right: 1204,
  top: 124,
  bottom: 596,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get centerX() { return (this.left + this.right) / 2; },
  get centerY() { return (this.top + this.bottom) / 2; },
};

export const GOAL = { halfHeight: 56, depth: 30, postRadius: 5 };
export const BOX = { width: 150, halfHeight: 132, spotDistance: 104, sixWidth: 58, sixHalfHeight: 74 };

export const MATCH = {
  durationSeconds: 120,
  goldenGoalSeconds: 30,
  kickoffPauseSeconds: 1.1,
  goalPauseSeconds: 2.2,
  restartPauseSeconds: 0.9,
};

export const PLAYER = {
  radius: 11,
  walkSpeed: 152,
  sprintSpeed: 238,
  aiSpeed: 146,
  aiSprintSpeed: 224,
  keeperSpeed: 175,
  staminaDrainPerSecond: 0.34,
  staminaRefillPerSecond: 0.16,
  tiredSpeedScale: 0.72,
  tackleRange: 30,
  tackleCooldownSeconds: 0.9,
  controlRadius: 17,
};

export const BALL = {
  radius: 7,
  frictionPerSecond: 0.62,
  passSpeed: 330,
  shotMinSpeed: 380,
  shotMaxSpeed: 640,
  shotChargeSeconds: 0.65,
  maxHeight: 46,
  bounceKeep: 0.55,
};

export const PALETTE = {
  grassLight: '#3f9e4d',
  grassDark: '#358a41',
  line: 'rgba(255,255,255,0.92)',
  meadowShirt: '#0e7c86',
  meadowTrim: '#f4fbff',
  meadowShorts: '#0b3d5c',
  emberShirt: '#e4572e',
  emberTrim: '#2b2b2e',
  emberShorts: '#2b2b2e',
  keeperShirt: '#f2c14e',
  skinTones: ['#f2c9a0', '#c98a5e', '#8a5a3b', '#f7d7b5', '#6e452a'],
  hudInk: '#10212b',
  hudPaper: '#fdfdf8',
  accent: '#ffd23f',
};

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function normalize(dx, dy) {
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return { x: 0, y: 0, length: 0 };
  return { x: dx / length, y: dy / length, length };
}

export const AI = {
  pressDistance: 240,
  supportShiftX: 0.34,
  supportShiftY: 0.22,
  keeperTrackY: 0.5,
  keeperComeOutDistance: 130,
  passLaneClearance: 46,
  shootRange: 305,
  decisionSeconds: 0.22,
};

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
