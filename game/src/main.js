// Meadow Cup Soccer — boot and the game loop. A fixed-step accumulator
// keeps physics identical on any refresh rate; ?shot=<name> stages a real
// match scene for screenshots and flags readiness for the capture harness.

import { VIEW } from './config.js';
import { createMatch, stepMatch } from './match.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

let state = createMatch();
const input = createInput(canvas);
const audio = createAudio();
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

const view = { time: 0, aimX: VIEW.width - 120, aimY: VIEW.height / 2, paused: false };

if (shotName && stageShot(state, shotName)) {
  view.aimX = VIEW.width - 90;
  view.aimY = VIEW.height / 2 - 26;
  view.time = 3.2;
  drawScene(ctx, state, view);
  drawHud(ctx, state, view);
  document.documentElement.dataset.shotReady = 'true';
} else {
  const STEP = 1 / 60;
  let accumulator = 0;
  let lastTimestamp = performance.now();
  document.addEventListener('visibilitychange', () => {
    lastTimestamp = performance.now();
    accumulator = 0;
  });

  function frame(now) {
    const elapsed = Math.min((now - lastTimestamp) / 1000, 0.1);
    lastTimestamp = now;
    const polled = input.poll();
    view.paused = polled.paused;
    view.aimX = polled.aimX;
    view.aimY = polled.aimY;
    audio.setMuted(polled.muted);
    if (input.consumeRestart()) {
      state = createMatch();
    }
    if (!view.paused) {
      accumulator += elapsed;
      view.time += elapsed;
      while (accumulator >= STEP) {
        stepMatch(state, polled, STEP);
        for (const event of state.events) audio.onEvent(event);
        accumulator -= STEP;
      }
    }
    drawScene(ctx, state, view);
    drawHud(ctx, state, view);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
