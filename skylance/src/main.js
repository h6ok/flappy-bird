import { createStepper } from '../../src/stepper.js';
import { createAudio } from './audio.js';
import { STEP } from './config.js';
import { createInput } from './input.js';
import { createGame, drainEvents, startGame, step } from './sim/game.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createRenderer } from './view/renderer.js';

/** Ignore "confirm" briefly after a mission ends, so held fire doesn't skip the result. */
const RESULT_DELAY = 1.2;

const root = document.querySelector('#game');
const view = createRenderer(document.querySelector('#view'));
const hud = createHud(document.querySelector('#hud'));
const menu = createMenu(document.querySelector('#menu'));
const input = createInput(root);
const audio = createAudio();
const state = createGame();
const stepper = createStepper(() => step(state, input.read(), STEP));

let paused = false;
let lastTime = null;
let time = 0;
let endedAt = 0;

function setPaused(value) {
  if (state.status !== 'playing') return;
  paused = value;
  audio.setPaused(value);
}

input.on('confirm', () => {
  audio.unlock();
  if (paused) setPaused(false);
  else if (state.status !== 'playing' && time - endedAt > RESULT_DELAY * (state.status !== 'title')) startGame(state);
});
input.on('pause', () => setPaused(!paused));
document.addEventListener('visibilitychange', () => {
  lastTime = null;
  if (document.hidden) setPaused(true);
});

function dispatch() {
  for (const event of drainEvents(state)) {
    if (event.type === 'over' || event.type === 'clear') endedAt = time;
    for (const listener of [view, hud, menu, audio]) listener.onEvent(event);
  }
}

function present(dt) {
  time += dt;
  dispatch();
  view.render(state, dt, time);
  hud.update(state, dt, view.project);
  menu.update(state, paused ? 'paused' : state.status);
  audio.update(state, dt);
  root.dataset.status = paused ? 'paused' : state.status;
}

function frame(now) {
  const elapsed = lastTime === null ? 0 : now - lastTime;
  lastTime = now;
  if (!paused) stepper.advance(elapsed);
  present(paused ? 0 : Math.min(elapsed / 1000, 0.1));
  requestAnimationFrame(frame);
}

// `?debug` lets tests and tools drive the game deterministically.
if (new URLSearchParams(location.search).has('debug')) {
  window.skylance = {
    state,
    start: (options) => startGame(state, options),
    /** Simulate `seconds` with a fixed input, then draw one frame. */
    advance(seconds, controls = {}) {
      const held = { ...input.read(), ...controls };
      for (let t = 0; t < seconds; t += STEP) {
        step(state, held, STEP);
        time += STEP;
        dispatch();
      }
      present(STEP);
    },
  };
} else requestAnimationFrame(frame);
present(0);
