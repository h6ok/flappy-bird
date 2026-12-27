/** The pictures of stage 4, in the terms of pictures.js. */
import { lighthouse, town } from './buildings.js';
import { cloud, craft, glow, gradient, grain, rock, sea, shape, skyline, stars } from './paint.js';
import { arm, bank, bell, eel, lantern, lightning, ray, shrike, tower } from './storm.js';

const TAU = Math.PI * 2;

/** The window of flight control: `[left, top, right, bottom]`. */
const pane = ({ w, h, tall }) => (tall ? [w * 0.07, h * 0.1, w * 0.93, h * 0.47] : [w * 0.1, h * 0.06, w * 0.9, h * 0.6]);

const beyond = { depth: 0.12, paint(ctx, rng, view) {
  const { w, h, u, tall } = view;
  const [x0, y0, x1, y1] = pane(view);
  const line = y0 + (y1 - y0) * 0.7;
  ctx.fillStyle = gradient(ctx, 0, y0, 0, line, [[0, '#0d1024'], [0.45, '#2a2c4e'], [0.8, '#6d6480'], [1, '#e0b98c']]);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.24, line, u * 0.6, '255 196 130', 0.5, 0.35);
  // The storm lies over the bay like a lid, and turns.
  for (let i = 0; i < (tall ? 9 : 15); i++) cloud(ctx, rng, rng() * w, y0 + (0.18 + 0.36 * (i / 14)) * (line - y0), u * (0.42 + rng() * 0.4), { light: i % 3 ? '92 90 134' : '142 122 150', shade: '26 26 52', alpha: 0.95, sun: -1 });
  const heart = [w * (tall ? 0.62 : 0.63), y0 + (line - y0) * 0.26];
  glow(ctx, ...heart, u * 0.34, '176 156 255', 0.8, 0.6);
  lightning(ctx, rng, heart, [heart[0] + u * 0.05, line - u * 0.01], u * 0.0032, { forks: 5 });
  // Rain far out.
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 40; i++) {
    const x = w * (0.4 + rng() * 0.6);
    shape(ctx, [[x, y0 + (line - y0) * 0.4], [x + u * 0.02, y0 + (line - y0) * 0.4], [x - u * 0.03, line], [x - u * 0.05, line]], '#54557c');
  }
  ctx.globalAlpha = 1;
  sea(ctx, rng, w, line, h, u, { stops: [[0, '#8d7c86'], [0.12, '#3a3c5c'], [1, '#0c1126']], crest: '#767a9e', glint: '#ffd6a0', sunX: w * 0.24, spread: 0.06, strength: 0.6 });
  // The harbour, lamps lit at noon.
  const quay = line + (y1 - line) * 0.42;
  town(ctx, rng, x0 - u * 0.02, w * (tall ? 0.42 : 0.36), quay, u * 0.03, { walls: [['#6d6480', '#2c2a4c'], ['#806a78', '#37304f']], roofs: ['#3f2c4a', '#2b2142'], windows: { lit: 0.85, on: '#ffd98a', off: '#1b1938' }, rows: 3 });
  shape(ctx, [[0, quay], [w * 0.4, quay], [w * 0.42, quay + u * 0.012], [0, quay + u * 0.02]], '#1b1c38');
} };

/** The field in front of the window, and her craft: waiting, or in the air. */
const field = (flying) => ({ depth: 0.22, paint(ctx, rng, view) {
  const { w, h, u, tall } = view;
  const [, y0, , y1] = pane(view);
  const deck = y1 - u * 0.075;
  shape(ctx, [[w * 0.36, deck], [w * 1.02, deck - u * 0.012], [w * 1.02, h], [w * 0.3, h]], gradient(ctx, 0, deck, 0, y1, [[0, '#555578'], [1, '#232543']]));
  for (let i = 0; i < 7; i++) glow(ctx, w * (0.42 + i * 0.085), deck + u * (0.012 + i * 0.002), u * 0.022, i % 2 ? '255 190 110' : '110 230 255', 0.9, 0.5);
  const [x, y] = [w * (tall ? 0.46 : 0.5), deck - u * 0.022];
  if (!flying) {
    shape(ctx, [[x - u * 0.09, deck + u * 0.014], [x + u * 0.09, deck + u * 0.014], [x + u * 0.06, deck + u * 0.03], [x - u * 0.06, deck + u * 0.03]], 'rgb(10 12 32 / 0.6)');
    craft(ctx, x, y, u * 0.17, 0, { light: '#dfe6f4', mid: '#8089ae', dark: '#3a4068' });
    return;
  }
  const [fx, fy] = [w * (tall ? 0.56 : 0.5), y0 + (y1 - y0) * 0.4];
  // The trail bends up from the field.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [wide, tone] of [[0.016, 'rgb(95 200 255 / 0.18)'], [0.006, 'rgb(170 236 255 / 0.5)']]) {
    ctx.strokeStyle = tone;
    ctx.lineWidth = u * wide;
    ctx.beginPath();
    ctx.moveTo(w * 1.0, deck - u * 0.01);
    ctx.quadraticCurveTo(w * (tall ? 0.72 : 0.6), deck - u * 0.02, fx + u * 0.012, fy + u * 0.03);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, fx, fy, u * 0.2, '130 220 255', 0.5);
  craft(ctx, fx, fy, u * 0.17, -0.34, { light: '#f8fbff', mid: '#a9b6d6', dark: '#4a5682' });
} });

/** A round screen on which there is only snow. */
function screen(ctx, rng, x, y, s, hue) {
  shape(ctx, [[-60, 50], [-54, -44], [-40, -56], [40, -56], [54, -44], [60, 50]].map(([a, b]) => [x + a * s, y + b * s]), gradient(ctx, x - 60 * s, 0, x + 60 * s, 0, [[0, '#5b5d84'], [0.4, '#34365a'], [1, '#17182f']]));
  shape(ctx, [[-54, -44], [-40, -56], [40, -56], [54, -44]].map(([a, b]) => [x + a * s, y + b * s]), '#7d7f9f');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y - 6 * s, 37 * s, 0, TAU);
  ctx.fillStyle = '#071420';
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 900; i++) {
    ctx.globalAlpha = 0.15 + rng() * 0.7;
    ctx.fillStyle = `rgb(${hue})`;
    ctx.fillRect(x + (rng() * 2 - 1) * 37 * s, y + (-43 + rng() * 74) * s, (0.8 + rng() * 2.4) * s, 0.9 * s);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgb(4 12 22 / 0.5)';
  for (let i = -2; i < 3; i++) ctx.fillRect(x - 38 * s, y + (-8 + i * 15) * s, 76 * s, 5 * s);
  ctx.restore();
  glow(ctx, x, y - 6 * s, 74 * s, hue, 0.35);
  ctx.strokeStyle = '#a7a9c4';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(x, y - 6 * s, 38 * s, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  for (const a of [-36, -24, 24, 36]) shape(ctx, [[a - 4, 38], [a + 4, 38], [a + 4, 44], [a - 4, 44]].map(([p, q]) => [x + p * s, y + q * s]), a > 30 ? '#ff8a5c' : '#8c8eb0');
}

/** Her headset, laid down in the light of the lamp. */
function headset(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgb(20 10 24 / 0.45)';
  ctx.beginPath();
  ctx.ellipse(4 * s, 2 * s, 42 * s, 6 * s, 0, 0, TAU);
  ctx.fill();
  for (const [wide, tone] of [[7, '#7f8cac'], [3.4, '#f6fbff']]) {
    ctx.strokeStyle = tone;
    ctx.lineWidth = wide * s;
    ctx.beginPath();
    ctx.moveTo(-29 * s, -12 * s);
    ctx.bezierCurveTo(-32 * s, -62 * s, 30 * s, -66 * s, 29 * s, -12 * s);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    shape(ctx, [[side * 22, -26], [side * 36, -24], [side * 38, -2], [side * 24, 2]].map(([a, b]) => [a * s, b * s]), side < 0 ? '#f2f8fc' : '#a4b0cc');
    shape(ctx, [[side * 26, -20], [side * 33, -19], [side * 34, -7], [side * 27, -5]].map(([a, b]) => [a * s, b * s]), '#4fd8f4');
  }
  ctx.strokeStyle = '#e4eef6';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-30 * s, -4 * s);
  ctx.quadraticCurveTo(-26 * s, 8 * s, -4 * s, 4 * s);
  ctx.stroke();
  shape(ctx, [[-6, 0], [6, -1], [6, 7], [-6, 8]].map(([a, b]) => [a * s, b * s]), '#4fd8f4');
  // Its cord runs over the edge of the desk.
  ctx.strokeStyle = '#8a94b4';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(32 * s, 0);
  ctx.bezierCurveTo(60 * s, 8 * s, 52 * s, 20 * s, 74 * s, 30 * s);
  ctx.stroke();
  ctx.restore();
}

/** The room around the window. `left`: she has gone, and her headset is still there. */
const room = (left) => ({ depth: 0.45, paint(ctx, rng, view) {
  const { w, h, u, tall } = view;
  const [x0, y0, x1, y1] = pane(view);
  // Walls around the window.
  const wall = gradient(ctx, 0, 0, w, h, [[0, '#2b2340'], [0.5, '#191a34'], [1, '#0b0d20']]);
  for (const [a, b, c, d] of [[0, 0, w, y0], [0, y1, w, h], [0, 0, x0, h], [x1, 0, w, h]]) {
    ctx.fillStyle = wall;
    ctx.fillRect(a, b, c - a, d - b);
  }
  for (const [x, wide] of [[x0, 0.016], [x0 + (x1 - x0) * 0.31, 0.009], [x0 + (x1 - x0) * 0.76, 0.009], [x1, 0.016]]) {
    shape(ctx, [[x - u * wide, y0], [x + u * wide, y0], [x + u * wide, y1], [x - u * wide, y1]], gradient(ctx, x - u * wide, 0, x + u * wide, 0, [[0, '#b08a72'], [0.3, '#5a4660'], [1, '#1a1731']]));
  }
  for (const [y, wide] of [[y0, 0.012], [y1, 0.018]]) shape(ctx, [[x0 - u * 0.02, y - u * wide], [x1 + u * 0.02, y - u * wide], [x1 + u * 0.02, y + u * wide], [x0 - u * 0.02, y + u * wide]], gradient(ctx, 0, y - u * wide, 0, y + u * wide, [[0, '#a98370'], [0.25, '#4f3f58'], [1, '#141329']]));
  // Rain runs down the glass.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  for (let i = 0; i < 120; i++) {
    const [x, y, long] = [x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), u * (0.01 + rng() ** 2 * 0.09)];
    ctx.globalAlpha = 0.18 + rng() * 0.4;
    ctx.strokeStyle = '#c4d2f4';
    ctx.lineWidth = Math.max(0.6, u * 0.0013);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * u * 0.008, y + long * 0.5, x - u * 0.002, y + long);
    ctx.stroke();
    ctx.fillStyle = '#e6eeff';
    ctx.beginPath();
    ctx.arc(x - u * 0.002, y + long, u * 0.0019, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Orders and charts pinned to the wall.
  for (const [a, b, turn] of tall ? [[0.2, 0.05, -0.05], [0.7, 0.045, 0.04]] : [[0.045, 0.2, -0.06], [0.05, 0.38, 0.05], [0.955, 0.24, 0.05]]) {
    ctx.save();
    ctx.translate(w * a, h * b);
    ctx.rotate(turn);
    shape(ctx, [[-u * 0.036, -u * 0.026], [u * 0.036, -u * 0.026], [u * 0.036, u * 0.026], [-u * 0.036, u * 0.026]], '#8f7f86');
    ctx.fillStyle = '#4c4460';
    for (let i = 0; i < 4; i++) ctx.fillRect(-u * 0.028, u * (-0.018 + i * 0.011), u * (0.03 + rng() * 0.026), u * 0.003);
    ctx.restore();
  }
  // The desk.
  const top = y1 + u * (tall ? 0.16 : 0.07);
  const s = u * (tall ? 0.0016 : 0.0014);
  for (const [a, hue] of tall ? [[0.16, '120 230 220'], [0.86, '150 170 255']] : [[0.17, '120 230 220'], [0.31, '150 170 255'], [0.84, '120 230 220']]) screen(ctx, rng, w * a, top - 48 * s, s, hue);
  shape(ctx, [[-4, top], [w + 4, top], [w + 4, top + u * 0.035], [-4, top + u * 0.035]], gradient(ctx, 0, 0, w, 0, [[0, '#4a3a52'], [0.52, '#d09a72'], [0.7, '#8a6464'], [1, '#2c2744']]));
  shape(ctx, [[-4, top + u * 0.035], [w + 4, top + u * 0.035], [w + 4, h + 4], [-4, h + 4]], gradient(ctx, 0, top, 0, h, [[0, '#2e2543'], [1, '#0b0b1e']]));
  // A lamp on a bent neck, and what it shines on.
  const [lx, ly] = [w * (tall ? 0.66 : 0.63), top - u * 0.19];
  const foot = lx + u * 0.075;
  ctx.strokeStyle = '#c59a7a';
  ctx.lineWidth = u * 0.006;
  ctx.beginPath();
  ctx.moveTo(foot, top);
  ctx.quadraticCurveTo(foot + u * 0.05, ly - u * 0.02, lx + u * 0.012, ly - u * 0.012);
  ctx.stroke();
  shape(ctx, [[foot - u * 0.03, top], [foot + u * 0.03, top], [foot + u * 0.02, top - u * 0.01], [foot - u * 0.02, top - u * 0.01]], '#8a6a62');
  shape(ctx, [[lx + u * 0.012, ly - u * 0.028], [lx + u * 0.03, ly], [lx - u * 0.05, ly + u * 0.034], [lx - u * 0.036, ly - u * 0.01]], gradient(ctx, lx - u * 0.05, 0, lx + u * 0.03, 0, [[0, '#ffcf8a'], [1, '#a8543e']]));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  shape(ctx, [[lx - u * 0.045, ly + u * 0.03], [lx + u * 0.024, ly + u * 0.004], [lx + u * 0.05, top + u * 0.004], [lx - u * 0.24, top + u * 0.004]], gradient(ctx, 0, ly, 0, top, [[0, 'rgb(255 214 140 / 0.55)'], [1, 'rgb(255 190 110 / 0.14)']]));
  ctx.restore();
  glow(ctx, lx - u * 0.012, ly + u * 0.014, u * 0.12, '255 214 140', 0.9);
  glow(ctx, lx - u * 0.1, top + u * 0.004, u * 0.2, '255 190 110', 0.55, 0.22);
  // A mug, gone cold, and a stack of log books.
  const mug = lx - u * (tall ? 0.23 : 0.235);
  shape(ctx, [[mug - u * 0.018, top - u * 0.04], [mug + u * 0.018, top - u * 0.04], [mug + u * 0.016, top], [mug - u * 0.016, top]], gradient(ctx, mug - u * 0.018, 0, mug + u * 0.018, 0, [[0, '#2b6f86'], [1, '#c6e8ee']]));
  ctx.strokeStyle = '#7fb8c6';
  ctx.lineWidth = u * 0.004;
  ctx.beginPath();
  ctx.arc(mug - u * 0.02, top - u * 0.02, u * 0.01, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  if (left) headset(ctx, lx - u * 0.095, top - u * 0.002, u * 0.00145);
  grain(ctx, rng, w, h, 0.045);
} });

/** Flight control in the storm. Afterwards the headset lies on the desk, and Lancer Four is in the air. */
const DESK = { rim: '#ffcf94', tone: 'brightness(0.9) saturate(0.9)', air: 'motes', layers: [beyond, field(false), room(false)] };
const TAKEOFF = { ...DESK, layers: [beyond, field(true), room(true)] };

/** Above the rain: towers of cloud, light from the only gap, and all that has wings on the way to it. */
const FLIGHT = {
  rim: '#ffe2ad',
  tone: 'brightness(0.94) saturate(0.9)',
  air: 'rain',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, tall }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, [[0, '#ffe7b4'], [0.16, '#f0b58a'], [0.4, '#8a6f98'], [0.7, '#3d3a68'], [1, '#181a38']]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, w * (tall ? 0.6 : 0.56), -u * 0.02, u * 0.85, '255 236 180', 0.9, 0.85);
      const far = { light: '#f6cda6', mid: '#b48ba0', shade: '#786a94', sun: [0.2, -0.85] };
      for (const [x, wide, tallness] of tall ? [[0.1, 0.42, 0.62], [0.94, 0.4, 0.7]] : [[0.22, 0.34, 0.6], [0.4, 0.2, 0.3], [0.76, 0.3, 0.52]]) tower(ctx, rng, w * x, h * (tall ? 0.6 : 0.86), u * wide, u * tallness, far);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.18, paint(ctx, rng, { w, h, u, tall }) {
      const x = w * (tall ? 0.6 : 0.56);
      // Shafts from the gap.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const at = (i / 7 - 0.5) * 2;
        const foot = x + at * u * 0.62;
        shape(ctx, [[x + at * u * 0.14, -4], [x + at * u * 0.14 + u * 0.03, -4], [foot + u * 0.09, h * 0.8], [foot - u * 0.03, h * 0.8]], gradient(ctx, 0, 0, 0, h * 0.8, [[0, `rgb(255 232 180 / ${0.2 + rng() * 0.14})`], [1, 'rgb(255 220 170 / 0)']]));
      }
      ctx.restore();
      // Far flocks, in long ribbons towards the light.
      for (let i = 0; i < 150; i++) {
        const t = rng();
        const side = i % 3 ? 1 : -1;
        const px = x + side * (0.02 + (1 - t) ** 1.5 * 0.42) * u + (rng() - 0.5) * u * 0.07;
        const py = h * (tall ? 0.03 : 0.05) + (1 - t) * h * (tall ? 0.42 : 0.62) + (rng() - 0.5) * u * 0.04;
        shrike(ctx, px, py, u * (0.005 + (1 - t) * 0.011), side * -0.5 * (1 - t), rng() * 1.4 - 0.5, '#4a3b62');
      }
    } },
    { depth: 0.34, paint(ctx, rng, { w, h, u, tall }) {
      const near = { light: '#e9b79c', mid: '#7a6590', shade: '#36345f', sun: [0.45, -0.75] };
      tower(ctx, rng, w * (tall ? 0.02 : 0.05), h * 1.02, u * (tall ? 0.42 : 0.42), h * (tall ? 0.6 : 0.96), near, 0.02);
      tower(ctx, rng, w * (tall ? 1.02 : 0.96), h * 1.02, u * (tall ? 0.4 : 0.4), h * (tall ? 0.7 : 0.84), { ...near, sun: [-0.45, -0.75] }, -0.03);
      const [bx, by] = [w * (tall ? 0.9 : 0.9), h * (tall ? 0.42 : 0.36)];
      glow(ctx, bx, by, u * 0.22, '190 170 255', 0.6);
      lightning(ctx, rng, [bx - u * 0.02, by - u * 0.05], [bx - u * 0.09, by + u * 0.27], u * 0.003, { forks: 4 });
      grain(ctx, rng, w, h, 0.035);
    } },
    { depth: 0.5, paint(ctx, rng, { w, h, u, tall }) {
      const at = (x, y) => [w * x, h * y];
      // Rays, one behind the other, all along the same way up.
      for (const [x, y, s, angle, flat, flap] of tall
        ? [[0.62, 0.1, 0.0007, 0.1, 0.7, 0.4], [0.42, 0.18, 0.0011, 0.28, 0.75, -0.3], [0.66, 0.31, 0.0021, 0.16, 0.72, 0.7]]
        : [[0.53, 0.09, 0.0006, 0.1, 0.7, 0.3], [0.43, 0.17, 0.001, 0.24, 0.75, -0.4], [0.62, 0.27, 0.0019, -0.14, 0.74, 0.8]]) ray(ctx, rng, ...at(x, y), u * s, { angle, flat, flap, rim: '#ffe9c4', tones: ['#b0a0bc', '#4c4474', '#1d1c3e'] });
      const e = tall ? [[0.24, 0.27, 0.017], [0.16, 0.33, 0.019], [0.26, 0.385, 0.018], [0.13, 0.44, 0.014], [0.2, 0.5, 0.008], [0.12, 0.54, 0.001]] : [[0.33, 0.27, 0.0155], [0.275, 0.35, 0.0175], [0.335, 0.44, 0.0165], [0.27, 0.52, 0.013], [0.31, 0.6, 0.008], [0.27, 0.66, 0.001]];
      eel(ctx, rng, e.map(([x, y, r]) => [...at(x, y), u * r]));
      for (const [x, y, s] of tall ? [[0.8, 0.2, 0.02], [0.36, 0.09, 0.012], [0.88, 0.27, 0.014]] : [[0.72, 0.13, 0.017], [0.77, 0.3, 0.022], [0.4, 0.34, 0.013]]) lantern(ctx, rng, ...at(x, y), u * s);
      for (let i = 0; i < 26; i++) {
        const t = i / 26;
        const [x, y] = tall ? [0.98 - t * 0.3 + Math.sin(i * 2.4) * 0.05, 0.5 - t * 0.36 + Math.cos(i * 1.7) * 0.02] : [0.84 - t * 0.2 + Math.sin(i * 2.4) * 0.03, 0.66 - t * 0.54 + Math.cos(i * 1.7) * 0.03];
        shrike(ctx, ...at(x, y), u * (0.034 - t * 0.02), -0.35 + Math.sin(i) * 0.15, Math.sin(i * 1.9), '#191a36', '#ffd9b0');
      }
    } },
    { depth: 0.66, paint(ctx, rng, { w, h, u, tall }) {
      // Four now.
      for (const [x, y, size, tilt] of tall ? [[0.5, 0.47, 0.13, 0.08], [0.32, 0.435, 0.085, 0.14], [0.68, 0.43, 0.085, -0.02], [0.52, 0.4, 0.07, 0.05]] : [[0.5, 0.53, 0.105, 0.06], [0.42, 0.475, 0.07, 0.12], [0.58, 0.47, 0.07, -0.04], [0.505, 0.425, 0.055, 0.04]]) craft(ctx, w * x, h * y, u * size, tilt, { light: '#fff6e4', mid: '#a7a4c4', dark: '#454676', trail: u * size * 0.55 });
    } },
    { depth: 0.95, paint(ctx, rng, { w, h, u, tall }) {
      bank(ctx, rng, w, h, (x) => h * (tall ? 0.66 : 0.8) + Math.abs(x - 0.5) * -u * 0.2 + Math.sin(x * 11) * u * 0.012, u * 0.075, { light: '#665880', mid: '#322f5a', shade: '#151732', sun: [0, -0.9] });
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};

/** An island that floats: grass above, roots and stone below. */
function island(ctx, rng, x, y, wide, u) {
  const deep = wide * 0.62;
  const under = skyline(rng, [[x - wide * 0.5, y], [x - wide * 0.4, y + deep * 0.3], [x - wide * 0.24, y + deep * 0.42], [x - wide * 0.1, y + deep * 0.86], [x + wide * 0.02, y + deep], [x + wide * 0.12, y + deep * 0.6], [x + wide * 0.28, y + deep * 0.5], [x + wide * 0.41, y + deep * 0.2], [x + wide * 0.5, y]], wide * 0.03);
  shape(ctx, under, gradient(ctx, x - wide * 0.4, y, x + wide * 0.3, y + deep, [[0, '#8d86a8'], [0.4, '#474670'], [1, '#141631']]));
  ctx.save();
  ctx.beginPath();
  under.forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.clip();
  for (let i = 0; i < 44; i++) {
    const a = x + (rng() - 0.5) * wide;
    const b = y + rng() * deep * 0.7;
    const size = wide * (0.03 + rng() * 0.06);
    ctx.globalAlpha = 0.18 + rng() * 0.3;
    shape(ctx, [[a, b], [a + size, b - size * 0.3], [a + size * 0.8, b + size * 1.7], [a + size * 0.1, b + size * 1.3]], a < x ? '#a9a0be' : '#0c0e26');
  }
  ctx.restore();
  rock(ctx, rng, skyline(rng, [[x - wide * 0.51, y], [x - wide * 0.38, y - wide * 0.05], [x - wide * 0.15, y - wide * 0.085], [x + wide * 0.16, y - wide * 0.08], [x + wide * 0.36, y - wide * 0.045], [x + wide * 0.51, y]], wide * 0.012), y + wide * 0.02, u, { light: '#8c9a92', mid: '#53647a', dark: '#262c52', grass: '#5e7f72', rim: 'rgb(226 224 255 / 0.7)' });
}

/** The storm is over: Nimbus above the third lamp, its arms still around it, and the first soft rain. */
const LAMP = {
  rim: '#ddd0ff',
  tone: 'brightness(0.92) saturate(0.92)',
  air: 'rain',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, tall }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, [[0, '#141636'], [0.32, '#3c3a70'], [0.62, '#8c76a4'], [0.8, '#d3a9a6'], [1, '#5b4d7c']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, h * 0.4, 130, u);
      glow(ctx, w * 0.5, h * (tall ? 0.44 : 0.6), u * 0.9, '255 206 178', 0.5, 0.5);
      const far = { light: '#d9b6c2', mid: '#8a78a8', shade: '#514b84', sun: [0.1, -0.8] };
      for (const [x, wide, high] of tall ? [[0.02, 0.4, 0.5], [0.98, 0.36, 0.42]] : [[0.06, 0.36, 0.5], [0.23, 0.22, 0.26], [0.8, 0.24, 0.3], [0.95, 0.36, 0.56]]) tower(ctx, rng, w * x, h * (tall ? 0.56 : 0.82), u * wide, u * high, far);
      bank(ctx, rng, w, h, (x) => h * (tall ? 0.5 : 0.68) + Math.sin(x * 9) * u * 0.014, u * 0.055, { light: '#e2bdbd', mid: '#8d78a6', shade: '#4b4678', sun: [0, -0.9] });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.3, paint(ctx, rng, view) {
      const { w, h, u, tall } = view;
      const [x, y, s] = place(view);
      // Threads and arms on the far side, then the island in their midst.
      threads(ctx, rng, x, y, s, 34, 'rgb(160 142 206 / 0.45)', 120);
      const foot = y + 122 * s;
      const tower0 = [x + 6 * s, foot];
      arm(ctx, rng, [[x + 30 * s, y - 2 * s, 7 * s], [x + 44 * s, y + 34 * s, 6 * s], [x + 22 * s, y + 62 * s, 5 * s], [x - 10 * s, y + 68 * s, 4.4 * s], [x - 16 * s, y + 78 * s, 4 * s]], { tones: ['#1e1538', '#3b2d62', '#6e5d9c'] });
      island(ctx, rng, x + 4 * s, foot + 6 * s, 118 * s, u);
      lighthouse(ctx, rng, ...tower0, 92 * s, { lit: 0, warm: false });
      // Its arms, once and again around the tower.
      const at = (list) => list.map(([a, b, r]) => [x + a * s, y + b * s, r * s]);
      arm(ctx, rng, at([[-34, 0, 7.4], [-46, 30, 6.8], [-26, 56, 5.8], [4, 64, 5], [22, 72, 4.4], [16, 82, 3.6], [-4, 86, 3], [-13, 93, 2.2], [-8, 100, 0.8]]));
      arm(ctx, rng, at([[52, 0, 6.6], [66, 40, 6], [52, 78, 5.2], [26, 96, 4.6], [-4, 101, 4], [-15, 109, 3.2], [2, 116, 2.2], [18, 113, 0.8]]));
      arm(ctx, rng, at([[-58, 2, 6], [-76, 44, 5.4], [-70, 84, 4.8], [-46, 104, 4.2], [-22, 110, 3], [-14, 104, 0.8]]));
      // The one that has come loose: a last small light runs down it into the lamp.
      const loose = at([[6, -2, 5.6], [-6, 16, 4.6], [10, 28, 3.6], [8, 38, 2.2], [6, 45, 0.9]]);
      arm(ctx, rng, loose, { tones: ['#3d2c60', '#7a64a8', '#d6c6f2'] });
      const spark = [x + 6 * s, foot - 76 * s];
      glow(ctx, ...spark, 40 * s, '255 214 150', 0.95);
      glow(ctx, ...spark, 9 * s, '255 252 236', 1);
      for (const [a, b] of [[-2, 14], [9, 30]]) glow(ctx, x + a * s, y + b * s, 8 * s, '214 196 255', 0.9);
      grain(ctx, rng, w, h, tall ? 0.04 : 0.035);
    } },
    { depth: 0.38, paint(ctx, rng, view) {
      const [x, y, s] = place(view);
      bell(ctx, rng, x, y, s);
      threads(ctx, rng, x, y, s, 30, 'rgb(214 200 246 / 0.6)', 96, 0.42);
      grain(ctx, rng, view.w, view.h, 0.035);
    } },
    { depth: 0.62, paint(ctx, rng, { w, h, u, tall }) {
      for (const [x, y, size, tilt] of tall ? [[0.2, 0.44, 0.09, 0.2], [0.82, 0.43, 0.08, -0.2], [0.9, 0.38, 0.06, -0.24]] : [[0.24, 0.44, 0.07, 0.22], [0.75, 0.47, 0.075, -0.18], [0.81, 0.39, 0.055, -0.24]]) craft(ctx, w * x, h * y, u * size, tilt, { light: '#f3efff', mid: '#9c99c2', dark: '#454676' });
    } },
    { depth: 0.95, paint(ctx, rng, { w, h, u, tall }) {
      bank(ctx, rng, w, h, (x) => h * (tall ? 0.64 : 0.86) - Math.abs(x - 0.5) * u * 0.24 + Math.sin(x * 13) * u * 0.01, u * 0.07, { light: '#6f6494', mid: '#3a3666', shade: '#1a1a40', sun: [0, -0.9] });
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};
/** Middle of the rim of Nimbus, and a hundredth of half its width. */
const place = ({ w, h, u, tall }) => (tall ? [w * 0.5, h * 0.265, u * 0.0029] : [w * 0.5, h * 0.305, u * 0.00232]);

/** Fine threads from the rim. */
function threads(ctx, rng, x, y, s, count, tone, long, edge = 0) {
  ctx.strokeStyle = tone;
  for (let i = 0; i < count; i++) {
    let a = rng() * 2 - 1;
    if (Math.abs(a) < edge) a = Math.sign(a || 1) * (edge + rng() * (1 - edge));
    const [px, py] = [x + a * 98 * s, y + (8 + Math.cos(a * 1.4) * 8) * s];
    const reach = long * (0.5 + rng() * 0.6) * s;
    ctx.lineWidth = Math.max(0.6, (0.4 + rng() * 0.8) * s);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.bezierCurveTo(px + (rng() - 0.5) * 12 * s, py + reach * 0.4, px + (rng() - 0.5) * 26 * s, py + reach * 0.7, px + (rng() - 0.3) * 20 * s, py + reach);
    ctx.stroke();
  }
}

/** The sea from very high above, and what has opened in it. */
const abyss = (awake) => ({ depth: 0.03, paint(ctx, rng, { w, h, u, tall }) {
  const [x, y, r] = [w * (tall ? 0.5 : 0.5), h * (tall ? 0.36 : 0.5), u * (tall ? 0.29 : 0.3)];
  const flat = 0.5;
  ctx.fillStyle = gradient(ctx, 0, h * 0.12, 0, h, [[0, '#7d93b4'], [0.2, '#3f6d8f'], [0.6, '#1f4f74'], [1, '#133453']]);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, flat);
  // Water drawn in from far around, in long curved streaks.
  for (let i = 0; i < 700; i++) {
    const a = rng() * TAU;
    const from = r * (1.02 + rng() ** 1.6 * 2.6);
    const sweep = 0.05 + rng() * 0.2;
    ctx.globalAlpha = 0.1 + rng() * 0.4 * (r / from);
    ctx.strokeStyle = rng() < 0.55 ? '#a9d8e8' : '#0f3a5c';
    ctx.lineWidth = u * (0.001 + rng() * 0.0026) * (1 + r / from);
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) ctx.lineTo(Math.cos(a + (sweep * k) / 6) * (from - (from - r) * 0.16 * (k / 6)), Math.sin(a + (sweep * k) / 6) * (from - (from - r) * 0.16 * (k / 6)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const edge = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * TAU;
    const d = r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7) + (rng() - 0.5) * 0.02);
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  const deep = ctx.createRadialGradient(0, r * 0.3, 0, 0, r * 0.12, r * 1.02);
  for (const [at, tone] of [[0, '#01030c'], [0.5, '#030a1d'], [0.8, '#0a2a47'], [1, '#2f7390']]) deep.addColorStop(at, tone);
  shape(ctx, edge, deep);
  // Falls: from the far edge we see them whole, on the near one only their lip.
  ctx.save();
  ctx.beginPath();
  edge.forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.clip();
  for (let i = 0; i < 620; i++) {
    const a = rng() * TAU;
    const far = Math.max(0, -Math.sin(a));
    const long = r * (0.1 + far * 0.62) * (0.35 + rng() * 0.75);
    const [px, py] = [Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01];
    const [qx, qy] = [px * (0.94 - far * 0.04), py + long * (0.5 + far)];
    ctx.strokeStyle = gradient(ctx, px, py, qx, qy, [[0, `rgb(236 252 255 / ${0.35 + rng() * 0.5})`], [0.4, 'rgb(130 206 226 / 0.3)'], [1, 'rgb(60 130 170 / 0)']]);
    ctx.lineWidth = u * (0.0012 + rng() * 0.0034);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px * 0.97, py + long * 0.15, qx, qy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgb(240 253 255 / 0.85)';
  ctx.lineWidth = u * 0.0042;
  ctx.beginPath();
  edge.forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 26; i++) { // spray stands over the rim
    const a = rng() * TAU;
    glow(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * flat - u * 0.006, u * (0.03 + rng() * 0.05), '196 236 246', 0.22, 0.6);
  }
  if (awake) {
    const [ex, ey] = [x + r * 0.04, y + r * 0.17];
    glow(ctx, ex, ey, r * 0.62, '60 220 200', 0.42, 0.42);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, r * 0.02);
    ctx.quadraticCurveTo(-r * 0.02, -r * 0.07, r * 0.3, -r * 0.02);
    ctx.quadraticCurveTo(r * 0.04, r * 0.15, -r * 0.3, r * 0.02);
    ctx.clip();
    const iris = ctx.createRadialGradient(0, 0, r * 0.02, 0, 0, r * 0.2);
    for (const [at, tone] of [[0, '#01060c'], [0.26, '#02101a'], [0.3, '#9af0e0'], [0.52, '#23978f'], [1, '#03141f']]) iris.addColorStop(at, tone);
    ctx.fillStyle = iris;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(-r * 0.3, -r * 0.2, r * 0.6, r * 0.4);
    ctx.restore();
  }
  // The stump of the Warden on the very edge, no bigger than a thorn.
  const [tx, ty] = [x + Math.cos(-0.42) * r * 1.03, y + Math.sin(-0.42) * r * flat * 1.03];
  const t = u * 0.00052;
  glow(ctx, tx, ty, u * 0.035, '255 255 255', 0.4, 0.5);
  rock(ctx, rng, [[-34, 0], [-22, -14], [-6, -20], [12, -17], [28, -7], [38, 0]].map(([a, b]) => [tx + a * t, ty + b * t]), ty + 9 * t, u, { light: '#c0b4ae', mid: '#6d6a80', dark: '#2a2c4a' });
  shape(ctx, [[-13, -14], [-10, -74], [-3, -84], [2, -72], [8, -78], [11, -14]].map(([a, b]) => [tx + a * t, ty + b * t]), gradient(ctx, tx - 13 * t, 0, tx + 11 * t, 0, [[0, '#f0dccb'], [0.45, '#8a7488'], [1, '#2c2a48']]));
  for (const b of [-34, -58]) shape(ctx, [[-12, b], [10, b], [10, b + 9], [-12, b + 9]].map(([a, c]) => [tx + a * t, ty + c * t]), '#8c4048');
  grain(ctx, rng, w, h, 0.03);
} });

/** Clouds around the hole that Nimbus left in them, its star, and the four over the edge. */
const above = [
  { depth: 0.34, paint(ctx, rng, { w, h, u, tall }) {
    // Night above the far rim, and one star more than before.
    const rim = (x) => h * (tall ? 0.17 : 0.2) - ((x - 0.5) / 0.5) ** 2 * -u * 0.05 + Math.sin(x * 14) * u * 0.008;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(w + 4, -4);
    for (let i = 20; i >= 0; i--) ctx.lineTo((i / 20) * w, rim(i / 20) + u * 0.03);
    ctx.lineTo(-4, rim(0) + u * 0.03);
    ctx.clip();
    ctx.fillStyle = gradient(ctx, 0, 0, 0, h * 0.24, [[0, '#0a0d2a'], [0.6, '#262a5c'], [1, '#6c6b9c']]);
    ctx.fillRect(0, 0, w, h);
    stars(ctx, rng, w, h * 0.3, 150, u);
    ctx.restore();
    const star = [w * (tall ? 0.27 : 0.4), h * (tall ? 0.08 : 0.085)];
    glow(ctx, ...star, u * 0.1, '214 190 255', 0.9);
    glow(ctx, ...star, u * 0.016, '255 250 255', 1);
    ctx.strokeStyle = 'rgb(236 224 255 / 0.6)';
    ctx.lineWidth = Math.max(0.7, u * 0.0011);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(star[0] + i * u * 0.003, star[1]);
      ctx.quadraticCurveTo(star[0] + i * u * 0.004, star[1] + u * 0.02, star[0] + i * u * 0.005 - u * 0.004, star[1] + u * 0.038);
      ctx.stroke();
    }
    // The far rim of the clouds, and its haze over the water.
    ctx.fillStyle = gradient(ctx, 0, rim(0.5), 0, rim(0.5) + u * 0.24, [[0, 'rgb(74 82 136 / 0.95)'], [0.35, 'rgb(96 116 166 / 0.6)'], [1, 'rgb(120 160 196 / 0)']]);
    ctx.fillRect(0, rim(0.5) + u * 0.02, w, u * 0.24);
    const tones = { light: '#e6e4f6', mid: '#8f93c0', shade: '#4a5288', sun: [0.2, -0.8] };
    bank(ctx, rng, w, h, rim, u * 0.045, tones, { deep: 2, solid: false });
    grain(ctx, rng, w, h, 0.03);
  } },
  { depth: 0.5, paint(ctx, rng, { w, h, u, tall }) {
    // The hole narrows towards us on both sides.
    const tones = { light: '#c4c6e6', mid: '#6b70a4', shade: '#2b3162', sun: [0, -0.85] };
    for (const side of [-1, 1]) {
      const list = [];
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const reach = (tall ? 0.1 : 0.2) + Math.sin(t * Math.PI) * (tall ? -0.09 : -0.08) + t * 0.05;
        list.push([w * (side < 0 ? reach : 1 - reach) + side * u * 0.08, h * (0.2 + t * (tall ? 0.42 : 0.66)), u * (0.15 + t * 0.07)]);
      }
      for (const [x, y, wide] of list) tower(ctx, rng, x + side * wide * 0.35, y + wide * 0.35, wide * 1.7, wide * 0.7, tones);
    }
    grain(ctx, rng, w, h, 0.035);
  } },
  { depth: 0.7, paint(ctx, rng, { w, h, u, tall }) {
    for (const [x, y, size, tilt] of tall ? [[0.4, 0.5, 0.11, 0.1], [0.62, 0.52, 0.09, -0.08], [0.24, 0.47, 0.07, 0.16], [0.76, 0.475, 0.07, -0.16]] : [[0.455, 0.735, 0.08, 0.08], [0.555, 0.745, 0.07, -0.06], [0.375, 0.71, 0.055, 0.14], [0.64, 0.715, 0.055, -0.14]]) craft(ctx, w * x, h * y, u * size, tilt, { light: '#f6fbff', mid: '#93a0c6', dark: '#38426e' });
  } },
  { depth: 0.95, paint(ctx, rng, { w, h, u, tall }) {
    bank(ctx, rng, w, h, (x) => h * (tall ? 0.68 : 0.88) - Math.abs(x - 0.5) ** 1.5 * u * 0.5 + Math.sin(x * 12) * u * 0.01, u * 0.075, { light: '#6a70a4', mid: '#343a70', shade: '#131840', sun: [0, -0.9] });
    grain(ctx, rng, w, h, 0.04);
  } },
];

const OPENING = { rim: '#bfe8ff', tone: 'brightness(0.86) saturate(0.9)', air: 'motes', layers: [abyss(false), ...above] };
const AWAKE = { ...OPENING, layers: [abyss(true), ...above] };

export const CANOPY = { desk: DESK, takeoff: TAKEOFF, flight: FLIGHT, thirdlamp: LAMP, opening: OPENING, awake: AWAKE };
