import { createStepper } from '../../src/stepper.js';
import { createAudio } from './audio.js';
import { STEP } from './config.js';
import { createInput } from './input.js';
import { createGame, drainEvents, startGame, step } from './sim/game.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { settings } from './ui/settings.js';
import { createRenderer } from './view/renderer.js';

/** Seconds a result screen ignores input, so held fire doesn't skip it. */
const RESULT_DELAY = 1.2;

// `?debug` lets tests and tools drive the game deterministically.
const debug = new URLSearchParams(location.search).has('debug');

const root = document.querySelector('#game');
const state = createGame();
const audio = createAudio({ settings });
const input = createInput(root, settings);
const view = createRenderer(document.querySelector('#view'));
const hud = createHud(document.querySelector('#hud'), {
  instant: debug,
  onPause: () => setPaused(true),
  onSpeak: audio.voice,
  onSound: audio.ui,
});
const menu = createMenu(document.querySelector('#menu'), { instant: debug, onAction: act, onSound: audio.ui });
const stepper = createStepper(() => step(state, input.read(), STEP));

let paused = false;
let lastTime = null;
let time = 0;
let endedAt = -Infinity;

const showsResult = () => state.status === 'over' || state.status === 'clear';
const acceptsConfirm = () => !showsResult() || time - endedAt > RESULT_DELAY;

function setPaused(value) {
  if (state.status !== 'playing' || paused === value) return;
  paused = value;
  audio.setPaused(value);
  if (debug) present(0);
}

/** Menu choices that change the game. */
function act(name) {
  if (name === 'resume') {
    setPaused(false);
    return;
  }
  if (paused) {
    paused = false;
    audio.setPaused(false);
  }
  if (name === 'title') {
    Object.assign(state, createGame());
  } else startGame(state, { difficulty: settings.difficulty, seed: Math.floor(Math.random() * 2 ** 31) });
  if (debug) present(0);
}

input.on('gesture', audio.unlock);
input.on('nav', menu.nav);
input.on('back', menu.back);
input.on('confirm', () => {
  if (acceptsConfirm()) menu.confirm();
});
input.on('pause', (force) => setPaused(force || !paused));
input.on('device', showDevice);
function showDevice() {
  hud.setDevice(input.device);
  menu.setDevice(input.device);
}
showDevice();

window.addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => {
  lastTime = null;
  if (document.hidden) setPaused(true);
  audio.setHidden(document.hidden);
});

const listeners = [view, hud, menu, audio, input];
function dispatch() {
  for (const event of drainEvents(state)) {
    if (event.type === 'over' || event.type === 'clear') endedAt = time;
    for (const listener of listeners) listener.onEvent(event, state);
  }
}

function present(dt) {
  dispatch();
  const status = paused ? 'paused' : state.status;
  if (root.dataset.status !== status) root.dataset.status = status;
  root.classList.toggle('calm', settings.reducedMotion);
  root.classList.toggle('lefty', settings.touchSide === 'right');
  input.setMode(status === 'playing' ? 'play' : 'menu');
  view.render(state, dt, time);
  input.setShip(view.project(state.player));
  hud.update(state, dt, view.project);
  menu.update(state, status, dt);
  audio.update(state, dt);
}

function frame(now) {
  const elapsed = lastTime === null ? 0 : now - lastTime;
  lastTime = now;
  const real = Math.min(elapsed / 1000, 0.1);
  input.update(real);
  if (!paused) {
    stepper.advance(elapsed);
    time += real;
    hud.tick(real);
  }
  present(paused ? 0 : real);
  requestAnimationFrame(frame);
}

if (debug) {
  root.classList.add('instant');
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
        hud.tick(STEP);
      }
      present(STEP);
    },
  };
} else requestAnimationFrame(frame);
present(0);
