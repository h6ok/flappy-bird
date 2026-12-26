import {
  BIRD_SIZE,
  GROUND_Y,
  HEIGHT,
  PIPE_GAP,
  PIPE_WIDTH,
  WIDTH,
  createGame,
  flap,
  pipeRects,
  reset,
  tick,
} from './game.js';
import './style.css';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
canvas.width = WIDTH;
canvas.height = HEIGHT;

const scoreEl = document.querySelector('#score');
const overlay = document.querySelector('#overlay');
const overlayTitle = document.querySelector('#overlay-title');
const overlayHint = document.querySelector('#overlay-hint');

const state = createGame();

function setOverlay(title, hint, visible) {
  overlay.hidden = !visible;
  overlayTitle.textContent = title;
  overlayHint.textContent = hint;
}

function syncUi() {
  scoreEl.textContent = String(state.score);
  if (state.status === 'ready') {
    setOverlay('Flappy Bird', 'Click / Space / ↑ to flap', true);
  } else if (state.status === 'over') {
    setOverlay('Game Over', `Score ${state.score} — press to retry`, true);
  } else {
    setOverlay('', '', false);
  }
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  g.addColorStop(0, '#6ec6ff');
  g.addColorStop(1, '#c8ecff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawGround() {
  ctx.fillStyle = '#ded895';
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = '#73bf2e';
  ctx.fillRect(0, GROUND_Y, WIDTH, 12);
}

function drawBird() {
  const { x, y, vy } = state.bird;
  const tilt = Math.max(-0.6, Math.min(0.9, vy / 10));
  ctx.save();
  ctx.translate(x + BIRD_SIZE / 2, y + BIRD_SIZE / 2);
  ctx.rotate(tilt);
  ctx.fillStyle = '#f5d76e';
  ctx.beginPath();
  ctx.ellipse(0, 0, BIRD_SIZE / 2, BIRD_SIZE / 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(6, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(7.5, -4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f39c12';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(18, 3);
  ctx.lineTo(10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPipes() {
  for (const pipe of state.pipes) {
    const [top, bottom] = pipeRects(pipe);
    ctx.fillStyle = '#2ecc71';
    ctx.strokeStyle = '#1e8449';
    ctx.lineWidth = 2;
    for (const r of [top, bottom]) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
    // Lip caps
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(pipe.x - 3, pipe.gapY - PIPE_GAP / 2 - 14, PIPE_WIDTH + 6, 14);
    ctx.fillRect(pipe.x - 3, pipe.gapY + PIPE_GAP / 2, PIPE_WIDTH + 6, 14);
  }
}

function draw() {
  drawSky();
  drawPipes();
  drawGround();
  drawBird();
}

function onInput(event) {
  if (event.type === 'keydown') {
    if (event.code !== 'Space' && event.code !== 'ArrowUp') return;
    event.preventDefault();
  }
  if (state.status === 'over') {
    reset(state);
  }
  flap(state);
  syncUi();
}

window.addEventListener('keydown', onInput);
canvas.addEventListener('pointerdown', onInput);
overlay.addEventListener('pointerdown', onInput);

function loop() {
  tick(state);
  draw();
  syncUi();
  requestAnimationFrame(loop);
}

syncUi();
draw();
requestAnimationFrame(loop);
