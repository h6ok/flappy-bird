import { createStepper } from '../../src/stepper.js';
import { createAudio } from './audio.js';
import { STEP } from './config.js';
import { createInput } from './input.js';
import { createGame, drainEvents, startGame, step } from './sim/game.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { settings } from './ui/settings.js';
import { showUnsupported } from './ui/unsupported.js';
import { createRenderer } from './view/renderer.js';

/** Seconds the fly-off and the crash play before the result screen covers them. */
const RESULT_AFTER = { clear: 6, over: 1.5 };
/** From this many seconds on, confirm skips the rest of the wait. */
const SKIP_AFTER = 1.5;
/** Seconds a fresh result screen ignores confirm, so firing on doesn't close it. */
const RESULT_GUARD = 0.8;

// `?debug` lets tests and tools drive the game deterministically.
const debug = new URLSearchParams(location.search).has('debug');

const root = document.querySelector('#game');
document.documentElement.lang = settings.language;

function openView() {
  try {
    return createRenderer(document.querySelector('#view'));
  } catch (error) {
    showUnsupported(root, document.querySelector('#menu'));
    // Nothing below can run without a view: stop here, with the cause in the console.
    throw error;
  }
}
const view = openView();

const state = createGame();
const audio = createAudio({ settings });
const input = createInput(root, settings);
const hud = createHud(document.querySelector('#hud'), {
  instant: debug,
  onPause: () => setPaused(true),
  onSpeak: audio.voice,
  onSound: audio.ui,
});
const menu = createMenu(document.querySelector('#menu'), {
  instant: debug, onAction: act, onLoad: load, onSpeak: audio.voice, onSound: audio.ui, onMusic: audio.setScene, onLanguage: showLanguage,
});
const stepper = createStepper(() => step(state, input.read(), STEP));

let paused = false;
let lastTime = null;
let time = 0;
/** When the mission ended and when its result showed, in `time`; null before that. */
let endedAt = null;
let resultAt = null;
/** Whether the view still needs frames to get a stage ready. */
let loading = false;

/** Get a stage ready for `startGame`; the briefing shows how far it is. */
async function load(stage, onProgress) {
  if (!view.prepare) return;
  loading = true;
  try {
    await view.prepare(stage, onProgress);
  } finally {
    loading = false;
  }
}

function skipToResult() {
  if (endedAt !== null && resultAt === null && time - endedAt >= SKIP_AFTER) resultAt = time;
}

function setPaused(value) {
  if (state.status !== 'playing' || paused === value) return;
  paused = value;
  audio.setPaused(value);
  if (debug) present(0);
}

/** Menu choices that change the game. A start may name the stage; without one the same stage starts again. */
function act(name, { stage = state.stage.id } = {}) {
  if (name === 'resume') {
    setPaused(false);
    return;
  }
  if (paused) {
    paused = false;
    audio.setPaused(false);
  }
  endedAt = resultAt = null;
  if (name === 'title') Object.assign(state, createGame({ stage })); // the place stays in view behind the menu
  else startGame(state, { stage, difficulty: settings.difficulty, seed: Math.floor(Math.random() * 2 ** 31) });
  if (debug) present(0);
}

input.on('gesture', audio.unlock);
input.on('nav', menu.nav);
input.on('back', menu.back);
input.on('confirm', () => {
  if (endedAt === null) menu.confirm();
  else if (resultAt === null) skipToResult();
  else if (time - resultAt >= RESULT_GUARD) menu.confirm();
});
input.on('tap', skipToResult);
input.on('pause', (force) => setPaused(force || !paused));
input.on('device', showDevice);
function showDevice() {
  hud.setDevice(input.device);
  menu.setDevice(input.device);
}
showDevice();
function showLanguage() {
  document.documentElement.lang = settings.language;
  hud.translate();
  input.translate();
  if (debug) present(0);
}

window.addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => {
  lastTime = null;
  if (document.hidden) setPaused(true);
  audio.setHidden(document.hidden);
});

const listeners = [view, hud, menu, audio, input];
function dispatch() {
  for (const event of drainEvents(state)) {
    if (event.type === 'start') endedAt = resultAt = null;
    else if (event.type === 'over' || event.type === 'clear') endedAt = time;
    for (const listener of listeners) listener.onEvent(event, state);
  }
}

function present(dt, draw = true) {
  dispatch();
  if (endedAt !== null && resultAt === null && time - endedAt >= RESULT_AFTER[state.status]) resultAt = time;
  const status = paused ? 'paused' : state.status;
  // The menu, and with it the result, stays away until the ending has played.
  const screen = endedAt !== null && resultAt === null ? 'ending' : status;
  if (root.dataset.status !== status) root.dataset.status = status;
  root.classList.toggle('ending', screen === 'ending');
  root.classList.toggle('calm', settings.reducedMotion);
  root.classList.toggle('lefty', settings.touchSide === 'right');
  input.setMode(status === 'playing' ? 'play' : 'menu');
  // A picture of the story hides the world, which can rest once it is ready.
  const hidden = menu.covers && !loading && Boolean(view.prepare);
  if (draw && !hidden) view.render(state, dt, time);
  else view.follow(state, dt, time);
  input.setShip(view.project(state.player));
  hud.update(state, dt, view.project);
  menu.update(state, screen, dt);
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
    view,
    start: (options) => startGame(state, options),
    /** Where a point of the world shows, in CSS pixels. */
    project: view.project,
    /** Simulate `seconds` with a fixed input, then draw one frame (or, without `draw`, only move the camera and the interface). */
    advance(seconds, controls = {}, { draw = true } = {}) {
      const held = { ...input.read(), ...controls };
      let simulated = 0;
      for (; simulated < seconds; simulated += STEP) {
        step(state, held, STEP);
        time += STEP;
        dispatch();
        hud.tick(STEP);
      }
      present(Math.min(simulated, 0.1), draw);
    },
  };
} else requestAnimationFrame(frame);
present(0);
