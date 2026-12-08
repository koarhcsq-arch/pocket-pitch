// Pocket Pitch — boot and the game loop. With a ?shot= scene in the address this stages one
// deterministic frame for the screenshots and stops; otherwise it runs the match: fixed-step
// world updates, the human's input, pause, restarts, and the sounds each event earns.
import { VIEW } from './config.js';
import { makeRng } from './random.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, startMatch, stepWorld, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';

const STEP = 1 / 60;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

if (shotName) {
  const staged = stageShot(shotName, seed);
  drawGame(ctx, staged, false);
  window.__shotReady = true;
} else {
  const rng = makeRng((Date.now() % 2147483647) || 1);
  const sound = createSound();
  const input = createInput(canvas);
  const state = createWorld();
  let paused = false;
  let accumulator = 0;
  let lastTime = performance.now();

  window.addEventListener('keydown', () => sound.unlock());
  canvas.addEventListener('mousedown', () => sound.unlock());

  function playEvents(events) {
    for (const event of events) {
      if (event.type === 'kick') sound.kick(event.power);
      else if (event.type === 'goal') {
        sound.cheer();
        sound.whistle(1);
      } else if (event.type === 'fulltime') sound.whistle(3);
      else if (event.type === 'block') sound.kick(180);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (dt > 0.25) dt = 0.25;
    accumulator += dt;

    if (input.takePause() && state.phase === PHASE_PLAY) {
      paused = !paused;
      sound.click();
    }
    if ((state.phase === PHASE_TITLE || state.phase === PHASE_OVER) && input.takeStart()) {
      startMatch(state);
      paused = false;
      sound.whistle(1);
    }

    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (paused) continue;
      const hasBall = state.ball.owner !== null && state.ball.owner === state.controlled;
      const raw = state.phase === PHASE_PLAY ? input.read(hasBall) : {};
      playEvents(stepWorld(state, STEP, raw, rng));
    }
    drawGame(ctx, state, paused);
  }
  requestAnimationFrame(frame);
}
