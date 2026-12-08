// Meadow Cup Soccer — keyboard and mouse input. Movement keys drive the
// highlighted Meadow player; the mouse aims shots, and holding the mouse
// button or K charges power. One-shot actions (pass, tackle) latch until
// the match layer consumes them, so a tap between frames is never lost.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    pass: false,
    tackle: false,
    shootHeld: false,
    aimX: VIEW.width - 120,
    aimY: VIEW.height / 2,
    mouseDown: false,
    paused: false,
    muted: false,
    restart: false,
  };
  let passLatched = false;
  let tackleLatched = false;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    keys.add(key);
    if (key === ' ' || key === 'j') passLatched = true;
    if (key === 'e' || key === 'x') tackleLatched = true;
    if (key === 'p') input.paused = !input.paused;
    if (key === 'm') input.muted = !input.muted;
    if (key === 'r') input.restart = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = toGameCoords(event);
    input.aimX = point.x;
    input.aimY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toGameCoords(event);
    input.aimX = point.x;
    input.aimY = point.y;
    input.mouseDown = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  input.poll = () => {
    let moveX = 0;
    let moveY = 0;
    if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
    if (keys.has('d') || keys.has('arrowright')) moveX += 1;
    if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
    if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
    input.moveX = moveX;
    input.moveY = moveY;
    input.sprint = keys.has('shift');
    input.shootHeld = input.mouseDown || keys.has('k') || keys.has('l');
    input.pass = passLatched;
    input.tackle = tackleLatched;
    passLatched = false;
    tackleLatched = false;
    return input;
  };

  input.consumeRestart = () => {
    const wanted = input.restart;
    input.restart = false;
    return wanted;
  };

  return input;
}

export function scriptedInput(overrides = {}) {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    pass: false,
    tackle: false,
    shootHeld: false,
    aimX: VIEW.width - 90,
    aimY: VIEW.height / 2,
    ...overrides,
  };
}
