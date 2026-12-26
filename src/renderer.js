/**
 * Canvas renderer. Static art is rasterised once per canvas size, so a frame
 * is only a handful of drawImage calls.
 */
import { BIRD_SIZE, GROUND_Y, HEIGHT, PIPE_GAP, PIPE_WIDTH, WIDTH } from './game.js';

const MAX_DPR = 3;
const OUTLINE = '#24424f';

const LIP_OVERHANG = 3;
const LIP_HEIGHT = 20;
const PIPE_SPRITE_WIDTH = PIPE_WIDTH + LIP_OVERHANG * 2;

const STRIPE = 20;
const GROUND_HEIGHT = HEIGHT - GROUND_Y;

const BIRD_SPRITE = 44;
const WING_ANGLES = [-0.5, 0, 0.5];

/** Rounded rectangle path; ctx.roundRect is missing in older Safari. */
function roundedRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Rasterise `paint` (in game units) to an offscreen canvas. */
function sprite(w, h, scale, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  paint(ctx);
  return { canvas, w, h };
}

function paintBackground(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#4fb4ea');
  sky.addColorStop(0.7, '#a9e0f7');
  sky.addColorStop(1, '#e4f7f3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (const [x, y, s] of [[58, 92, 1], [238, 62, 0.8], [188, 178, 0.6]]) {
    ctx.beginPath();
    roundedRect(ctx, x - 32 * s, y, 64 * s, 16 * s, 8 * s);
    ctx.moveTo(x - 10 * s, y + 2 * s);
    ctx.arc(x - 10 * s, y + 2 * s, 13 * s, 0, Math.PI * 2);
    ctx.moveTo(x + 10 * s, y + 4 * s);
    ctx.arc(x + 10 * s, y + 4 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  const hills = (color, baseY, radius, gap, offset) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let x = offset; x < WIDTH + radius; x += gap) {
      ctx.moveTo(x + radius, baseY);
      ctx.arc(x, baseY, radius, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  hills('#b5e2d0', GROUND_Y + 24, 86, 118, 24);
  hills('#93d3ac', GROUND_Y + 22, 52, 74, -8);
}

/** Pipe opening upwards; the top pipe uses a flipped copy. */
function paintPipe(ctx) {
  const body = ctx.createLinearGradient(LIP_OVERHANG, 0, LIP_OVERHANG + PIPE_WIDTH, 0);
  body.addColorStop(0, '#5fbf4a');
  body.addColorStop(0.25, '#a8e878');
  body.addColorStop(0.55, '#62c04c');
  body.addColorStop(1, '#36873a');
  ctx.fillStyle = body;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  ctx.fillRect(LIP_OVERHANG + 1, 0, PIPE_WIDTH - 2, GROUND_Y);
  ctx.strokeRect(LIP_OVERHANG + 1, -2, PIPE_WIDTH - 2, GROUND_Y + 4);
  ctx.fillStyle = 'rgba(20, 60, 40, 0.25)';
  ctx.fillRect(LIP_OVERHANG + 2, LIP_HEIGHT, PIPE_WIDTH - 4, 5);

  ctx.fillStyle = body;
  ctx.beginPath();
  roundedRect(ctx, 1, 1, PIPE_SPRITE_WIDTH - 2, LIP_HEIGHT - 2, 3);
  ctx.fill();
  ctx.stroke();
}

/** One stripe wider than the screen so it can scroll and wrap. */
function paintGround(ctx) {
  const w = WIDTH + STRIPE;
  ctx.fillStyle = '#e6d9a0';
  ctx.fillRect(0, 0, w, GROUND_HEIGHT);
  ctx.fillStyle = '#8ed154';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillStyle = '#6fb53d';
  for (let x = -STRIPE; x < w; x += STRIPE) {
    ctx.beginPath();
    ctx.moveTo(x + 8, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + 10, 14);
    ctx.lineTo(x, 14);
    ctx.fill();
  }
  ctx.fillStyle = '#cdbb7b';
  ctx.fillRect(0, 14, w, 4);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(0, 0, w, 2);
}

function paintBird(ctx, wingAngle) {
  const r = BIRD_SIZE / 2;
  ctx.translate(BIRD_SPRITE / 2, BIRD_SPRITE / 2);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  const shape = (fill, trace) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    trace();
    ctx.fill();
    ctx.stroke();
  };

  shape('#f58a2c', () => roundedRect(ctx, 7, 0, 10, 6, 3));
  shape('#ffd23f', () => ctx.ellipse(0, 0, r, r * 0.9, 0, 0, Math.PI * 2));
  ctx.fillStyle = '#fff1b8';
  ctx.beginPath();
  ctx.ellipse(1, 5.5, 6.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  shape('#ffffff', () => ctx.arc(5.5, -4, 4.2, 0, Math.PI * 2));
  ctx.fillStyle = '#1d2b33';
  ctx.beginPath();
  ctx.arc(7, -4, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(-3, 1);
  ctx.rotate(wingAngle);
  shape('#ffe88a', () => ctx.ellipse(-4, 0, 6.5, 4, 0, 0, Math.PI * 2));
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {() => void} onRestore called when lost art was rebuilt and needs a redraw
 */
export function createRenderer(canvas, onRestore) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let scale = 0;
  let art;

  /** Match the backing store to physical pixels. Cheap when nothing changed. */
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.max(1, Math.round((canvas.clientWidth || WIDTH) * dpr));
    if (art && width === canvas.width) return;

    canvas.width = width;
    canvas.height = Math.round((width * HEIGHT) / WIDTH);
    scale = width / WIDTH;

    const bottomPipe = sprite(PIPE_SPRITE_WIDTH, GROUND_Y, scale, paintPipe);
    art = {
      background: sprite(WIDTH, HEIGHT, scale, paintBackground),
      ground: sprite(WIDTH + STRIPE, GROUND_HEIGHT, scale, paintGround),
      bottomPipe,
      topPipe: sprite(PIPE_SPRITE_WIDTH, GROUND_Y, scale, (c) => {
        c.translate(0, GROUND_Y);
        c.scale(1, -1);
        c.drawImage(bottomPipe.canvas, 0, 0, bottomPipe.w, bottomPipe.h);
      }),
      birds: WING_ANGLES.map((angle) =>
        sprite(BIRD_SPRITE, BIRD_SPRITE, scale, (c) => paintBird(c, angle)),
      ),
    };
    for (const s of [art.background, art.ground, art.topPipe, art.bottomPipe, ...art.birds]) {
      s.canvas.addEventListener('contextrestored', restore);
    }
  }

  /** Browsers may drop canvas contents (GPU reset, sleep); repaint everything. */
  function restore() {
    art = undefined;
    resize();
    onRestore();
  }
  canvas.addEventListener('contextrestored', restore);

  /** Snap to a physical pixel so pipe and ground edges stay crisp. */
  const snap = (v) => Math.round(v * scale) / scale;
  const blit = (s, x, y) => ctx.drawImage(s.canvas, x, y, s.w, s.h);

  /**
   * @param {{
   *   pipes: { x: number, gapY: number }[],
   *   pipeOffset: number,
   *   birdX: number,
   *   birdY: number,
   *   tilt: number,
   *   wing: number,
   *   scroll: number,
   * }} view
   */
  function draw(view) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    blit(art.background, 0, 0);

    for (const pipe of view.pipes) {
      const x = snap(pipe.x + view.pipeOffset - LIP_OVERHANG);
      blit(art.topPipe, x, snap(pipe.gapY - PIPE_GAP / 2 - GROUND_Y));
      blit(art.bottomPipe, x, snap(pipe.gapY + PIPE_GAP / 2));
    }

    blit(art.ground, -snap(view.scroll % STRIPE), GROUND_Y);

    ctx.translate(view.birdX + BIRD_SIZE / 2, view.birdY + BIRD_SIZE / 2);
    ctx.rotate(view.tilt);
    blit(art.birds[view.wing], -BIRD_SPRITE / 2, -BIRD_SPRITE / 2);
  }

  return { resize, draw };
}
