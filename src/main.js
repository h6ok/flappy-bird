import { PIPE_SPEED, createGame, flap, reset, tick } from './game.js';
import { createRenderer } from './renderer.js';
import { createStepper } from './stepper.js';
import './style.css';

/** Ignore input briefly after a crash so a late flap doesn't skip the result. */
const RESTART_DELAY_MS = 350;
const WING_CYCLE = [0, 1, 2, 1];

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#game');
const scoreEl = document.querySelector('#score');
const overlay = document.querySelector('#overlay');
const overlayTitle = document.querySelector('#overlay-title');
const overlayHint = document.querySelector('#overlay-hint');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const state = createGame();
const renderer = createRenderer(canvas, () => draw(1));
const stepper = createStepper(step);

let prevBirdY = state.bird.y;
let steps = 0; // drives cosmetic animation, including while waiting to start
let scroll = 0;
let frameId = 0;
let lastTime = null;
let overAt = 0;
let shownScore = null;
let shownStatus = null;

/** Touch the DOM only when something visible changed. */
function syncUi() {
  if (state.score !== shownScore) {
    shownScore = state.score;
    scoreEl.textContent = String(state.score);
  }
  if (state.status === shownStatus) return;
  shownStatus = state.status;
  stage.dataset.status = state.status;
  overlay.hidden = state.status === 'playing';
  if (state.status === 'ready') {
    overlayTitle.textContent = 'Get Ready';
    overlayHint.textContent = 'Tap, click, Space or ↑ to flap';
  } else if (state.status === 'over') {
    overlayTitle.textContent = 'Game Over';
    overlayHint.textContent = `Score ${state.score} — tap or press Space to retry`;
  }
}

function step() {
  if (state.status === 'over') return;
  prevBirdY = state.bird.y;
  tick(state);
  if (state.status === 'playing' || !reducedMotion.matches) {
    steps += 1;
    scroll += PIPE_SPEED;
  }
  if (state.status === 'over') overAt = performance.now();
}

const idleBob = () => (state.status === 'ready' ? Math.sin(steps / 12) * 4 : 0);

/** @param {number} alpha progress towards the next step */
function draw(alpha) {
  const { bird, status } = state;
  // Trail one step behind and interpolate; motionless states draw as they are.
  const lag = status === 'playing' ? 1 - alpha : 0;
  renderer.draw({
    pipes: state.pipes,
    pipeOffset: PIPE_SPEED * lag,
    birdX: bird.x,
    birdY: bird.y + (prevBirdY - bird.y) * lag + idleBob(),
    tilt: Math.max(-0.45, Math.min(1.1, bird.vy / 9)),
    wing: bird.vy > 4 ? 1 : WING_CYCLE[Math.floor(steps / 5) % WING_CYCLE.length],
    scroll: scroll - PIPE_SPEED * lag,
  });
}

function frame(now) {
  const alpha = stepper.advance(lastTime === null ? 0 : now - lastTime);
  lastTime = now;
  renderer.resize(); // catches devicePixelRatio changes between monitors
  draw(alpha);
  syncUi();
  // Nothing moves after a crash, so stop rendering until the next input.
  frameId = state.status === 'over' ? 0 : requestAnimationFrame(frame);
}

function start() {
  if (frameId) return;
  lastTime = null;
  stepper.reset();
  frameId = requestAnimationFrame(frame);
}

function onInput(event) {
  if (event.type === 'keydown') {
    if (event.code !== 'Space' && event.code !== 'ArrowUp') return;
    event.preventDefault();
    if (event.repeat) return;
  }
  if (state.status === 'over') {
    if (performance.now() - overAt < RESTART_DELAY_MS) return;
    reset(state);
  } else {
    state.bird.y += idleBob(); // take off from where the bird is shown
  }
  if (state.status === 'ready') prevBirdY = state.bird.y;
  flap(state);
  syncUi();
  start();
}

window.addEventListener('keydown', onInput);
stage.addEventListener('pointerdown', onInput);
// Resume exactly where play stopped instead of catching up on hidden time.
document.addEventListener('visibilitychange', () => {
  lastTime = null;
});
new ResizeObserver(() => {
  renderer.resize();
  draw(1);
}).observe(canvas);

renderer.resize();
syncUi();
draw(1);
start();
