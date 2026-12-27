/**
 * The pictures of the story. Each is a list of layers from back to front:
 * `depth` (0..1) is how far a layer moves with the view, `paint` fills it. All
 * are composed for the shape of the screen: `view` holds its size, a unit that
 * grows with it, and where the horizon and the centre of attention should be,
 * clear of the figures and the words. `air` names the particles in front, `rim`
 * the light on the figures and `tone` their shade.
 */
import { REEF } from './reef-pictures.js';
import { VALLEY } from './valley-pictures.js';
import { cloud, craft, glow, gradient, grain, rock, sea, shape, skyline, stars } from './paint.js';

/** @returns {{ w: number, h: number, u: number, tall: boolean, horizon: number, focus: [number, number] }} */
export function viewOf(w, h) {
  const tall = h > w;
  return { w, h, u: tall ? Math.min(w * 1.35, h * 0.75) : Math.min(w * 0.75, h * 1.25), tall, horizon: h * (tall ? 0.4 : 0.52), focus: tall ? [w * 0.6, h * 0.3] : [w * 0.52, h * 0.36] };
}

/** The lighthouse, `height` tall, standing at (x, y). `lit` 0..1; `lean` in radians for the wreck. */
function lighthouse(ctx, rng, x, y, height, { lit = 1, lean = 0, warm = true }) {
  const s = height / 100;
  const [light, mid, dark] = warm ? ['#ffe9c8', '#d9a883', '#6b4a55'] : ['#a8b3d6', '#5d6690', '#232848'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const half = (at) => 13 - at * 0.075; // half width at a height
  shape(ctx, [[-half(0) * s, 0], [-half(74) * s, -74 * s], [half(74) * s, -74 * s], [half(0) * s, 0]], gradient(ctx, -13 * s, 0, 13 * s, 0, [[0, light], [0.35, mid], [1, dark]]));
  // Two painted bands and the joints of the stone.
  for (const [a, b] of [[16, 32], [48, 62]]) shape(ctx, [[-half(a) * s, -a * s], [-half(b) * s, -b * s], [half(b) * s, -b * s], [half(a) * s, -a * s]], gradient(ctx, -13 * s, 0, 13 * s, 0, warm ? [[0, '#f08a63'], [0.4, '#b74a3e'], [1, '#532536']] : [[0, '#7d6f9c'], [0.4, '#4c426e'], [1, '#1d1a38']]));
  ctx.globalAlpha = 0.18;
  for (let at = 4; at < 74; at += 4) shape(ctx, [[-half(at) * s, -at * s], [half(at) * s, -at * s], [half(at) * s, -(at + 0.5) * s], [-half(at) * s, -(at + 0.5) * s]], dark);
  for (let i = 0; i < 40; i++) {
    const at = rng() * 72;
    const px = (rng() * 2 - 1) * half(at) * 0.9;
    shape(ctx, [[px * s, -at * s], [(px + 1.6) * s, -at * s], [(px + 1.6) * s, -(at + 1.6) * s], [px * s, -(at + 1.6) * s]], rng() < 0.5 ? light : dark);
  }
  ctx.globalAlpha = 1;
  for (const at of [12, 38, 66]) shape(ctx, [[-1.6 * s, -at * s], [-1.6 * s, -(at + 4) * s], [0, -(at + 5.4) * s], [1.6 * s, -(at + 4) * s], [1.6 * s, -at * s]], lit ? '#ffd98a' : '#141a36');
  // Gallery, lantern room and dome.
  shape(ctx, [[-13 * s, -74 * s], [-13 * s, -77 * s], [13 * s, -77 * s], [13 * s, -74 * s], [8 * s, -70 * s], [-8 * s, -70 * s]], gradient(ctx, -13 * s, 0, 13 * s, 0, [[0, light], [0.3, mid], [1, dark]]));
  shape(ctx, [[-6.5 * s, -77 * s], [-6.5 * s, -88 * s], [6.5 * s, -88 * s], [6.5 * s, -77 * s]], lit ? '#ffeab4' : '#0e1430');
  ctx.fillStyle = dark;
  for (const px of [-6.5, -3.4, -0.4, 2.6, 5.6]) ctx.fillRect(px * s, -88 * s, 0.9 * s, 11 * s);
  shape(ctx, [[-8.5 * s, -88 * s], [-5 * s, -94 * s], [0, -96.5 * s], [5 * s, -94 * s], [8.5 * s, -88 * s]], gradient(ctx, -8 * s, 0, 8 * s, 0, [[0, light], [0.35, warm ? '#b74a3e' : '#4c426e'], [1, dark]]));
  ctx.fillStyle = dark;
  ctx.fillRect(-0.5 * s, -103 * s, 1 * s, 7 * s);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.7 * s;
  ctx.beginPath();
  for (let px = -13; px <= 13; px += 3.25) {
    ctx.moveTo(px * s, -77 * s);
    ctx.lineTo(px * s, -81 * s);
  }
  ctx.moveTo(-13 * s, -81 * s);
  ctx.lineTo(13 * s, -81 * s);
  ctx.stroke();
  if (lit) {
    glow(ctx, 0, -82.5 * s, 46 * s, '255 196 104', 0.8 * lit);
    glow(ctx, 0, -82.5 * s, 13 * s, '255 244 205', 0.7 * lit);
  }
  ctx.restore();
}

/** A harbour town on a shore: gabled houses in rows, windows lit when it is dark. */
function town(ctx, rng, x0, x1, base, size, { walls, roofs, windows, rows = 3 }) {
  for (let row = rows - 1; row >= 0; row--) {
    let x = x0;
    while (x < x1) {
      const wide = size * (0.8 + rng() * 0.7);
      const mid = 1 - Math.abs((x + wide / 2 - (x0 + x1) / 2) / ((x1 - x0) / 2));
      const y = base - row * size * 0.75 * Math.min(1, mid * 2.4);
      const tall = size * (0.7 + rng() * 0.9);
      const wall = walls[Math.floor(rng() * walls.length)];
      shape(ctx, [[x, y], [x, y - tall], [x + wide, y - tall], [x + wide, y]], gradient(ctx, x, 0, x + wide, 0, [[0, wall[0]], [1, wall[1]]]));
      shape(ctx, [[x - size * 0.06, y - tall], [x + wide / 2, y - tall - size * 0.5], [x + wide * 1.05, y - tall]], roofs[Math.floor(rng() * roofs.length)]);
      const cell = size * 0.3;
      for (let px = x + cell * 0.5; px < x + wide - cell * 0.6; px += cell) {
        for (let py = y - tall + cell * 0.4; py < y - cell * 0.7; py += cell * 1.15) {
          if (rng() < 0.28) continue;
          ctx.fillStyle = rng() < windows.lit ? windows.on : windows.off;
          ctx.fillRect(px, py, cell * 0.42, cell * 0.58);
        }
      }
      x += wide * (0.92 + rng() * 0.2);
    }
  }
}

const LAMPS = {
  rim: '#ffd9a0',
  tone: 'none',
  air: 'gulls',
  /** The beam of the lamp, turned by the player of the scene. */
  beam: ({ w, focus, u, tall }) => ({ x: focus[0] + u * 0.05, y: focus[1] - u * (tall ? 0.18 : 0.13), length: w * 1.2, colour: '255 224 160' }),
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#1d3f7c'], [0.35, '#5d6fa8'], [0.62, '#d98f86'], [0.84, '#ffbf7a'], [1, '#ffe3a6']]);
      ctx.fillRect(0, 0, w, h);
      const sun = [w * 0.2, horizon - u * 0.035];
      glow(ctx, ...sun, u * 0.9, '255 170 90', 0.75, 0.7);
      glow(ctx, ...sun, u * 0.24, '255 236 190', 1);
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(...sun, u * 0.034, 0, 7);
      ctx.fill();
    } },
    { depth: 0.14, paint(ctx, rng, { w, h, u, horizon }) {
      const tones = { light: '255 226 184', shade: '146 104 140', sun: -1 };
      for (const [x, y, size] of [[0.86, 0.42, 0.62], [0.36, 0.3, 0.5], [0.66, 0.16, 0.42], [0.05, 0.52, 0.46], [0.55, 0.7, 0.3], [0.24, 0.8, 0.24], [0.95, 0.8, 0.34]]) cloud(ctx, rng, w * x, horizon * y + u * 0.05, u * size, { ...tones, alpha: 0.82 });
      cloud(ctx, rng, w * 0.45, horizon * 0.94, u * 0.36, { light: '255 236 200', shade: '224 150 128', alpha: 0.6 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.22, paint(ctx, rng, { w, h, u, horizon }) {
      // Far capes in the haze, then the water.
      const cape = (corners, tone) => rock(ctx, rng, skyline(rng, corners, u * 0.012), horizon + 1, u, tone);
      cape([[w * 0.3, horizon], [w * 0.36, horizon - u * 0.03], [w * 0.44, horizon - u * 0.05], [w * 0.52, horizon - u * 0.035], [w * 0.6, horizon]], { light: '#f3b591', mid: '#d99b8f', dark: '#b7859a' });
      sea(ctx, rng, w, horizon, h, u, { stops: [[0, '#f6bf8c'], [0.1, '#9c8fa5'], [0.35, '#2f6b91'], [1, '#0a2a4c']], crest: '#ffd9a8', glint: '#ffdf9c', sunX: w * 0.2, strength: 0.95 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.42, paint(ctx, rng, { w, h, u, horizon, focus: [fx, fy], tall }) {
      const top = fy + u * (tall ? 0.24 : 0.28);
      const foot = Math.max(horizon + u * 0.11, top + u * 0.24);
      const tones = { light: '#ffcf9a', mid: '#b98274', dark: '#4a3a55', grass: '#7d8a55', rim: '#ffe9bd' };
      rock(ctx, rng, skyline(rng, [[fx - u * 0.34, foot], [fx - u * 0.27, foot - u * 0.05], [fx - u * 0.22, top + u * 0.08], [fx - u * 0.12, top + u * 0.02], [fx + u * 0.16, top], [fx + u * 0.3, top + u * 0.06], [w * 1.1, top + u * 0.02]], u * 0.016), foot, u, tones);
      lighthouse(ctx, rng, fx + u * 0.05, top + u * 0.012, u * (tall ? 0.51 : 0.5), { lit: 1 });
      for (const [px, size] of [[0.17, 0.034], [0.215, 0.028]]) town(ctx, rng, fx + u * px, fx + u * (px + 0.05), top + u * 0.02, u * size, { walls: [['#fff0d6', '#a9746c']], roofs: ['#b74a3e'], windows: { lit: 0.7, on: '#ffe08a', off: '#5b4256' }, rows: 1 });
      // Surf, and the dark of the rock on the water.
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = gradient(ctx, 0, foot, 0, foot + u * 0.16, [[0, '#1c2747'], [1, 'rgb(28 39 71 / 0)']]);
      ctx.fillRect(fx - u * 0.33, foot, w, u * 0.16);
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 70; i++) {
        const x = fx - u * 0.36 + rng() * (w - fx + u * 0.4);
        const long = u * (0.01 + rng() * 0.03);
        shape(ctx, [[x, foot + rng() * u * 0.012], [x + long, foot - u * 0.004], [x + long * 2, foot + rng() * u * 0.01], [x + long, foot + u * 0.008]], '#fff1dc');
      }
      ctx.globalAlpha = 1;
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.8, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // What followed the light: the ribs and mast of a wreck.
      const x = w * (tall ? 0.24 : 0.25);
      const y = horizon + (h - horizon) * (tall ? 0.22 : 0.42);
      const s = u * (tall ? 0.0021 : 0.0027);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.13);
      shape(ctx, [[-62 * s, -16 * s], [-40 * s, 6 * s], [40 * s, 10 * s], [66 * s, -26 * s], [44 * s, -14 * s], [8 * s, -9 * s], [-30 * s, -8 * s]], gradient(ctx, -60 * s, 0, 60 * s, 0, [[0, '#a0604f'], [0.4, '#4b2f44'], [1, '#1c1c38']]));
      ctx.strokeStyle = '#2a2140';
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        ctx.lineWidth = 1.7 * s;
        ctx.beginPath();
        ctx.moveTo((-30 + i * 11) * s, -4 * s);
        ctx.quadraticCurveTo((-36 + i * 11) * s, -20 * s, (-26 + i * 11.500) * s, (-32 + (i % 3) * 6) * s);
        ctx.stroke();
      }
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(2 * s, -6 * s);
      ctx.lineTo(-8 * s, -84 * s);
      ctx.moveTo(-24 * s, -58 * s);
      ctx.lineTo(14 * s, -64 * s);
      ctx.stroke();
      ctx.lineWidth = 0.8 * s;
      ctx.beginPath();
      ctx.moveTo(-8 * s, -84 * s);
      ctx.lineTo(60 * s, -24 * s);
      ctx.moveTo(-8 * s, -84 * s);
      ctx.lineTo(-56 * s, -16 * s);
      ctx.stroke();
      shape(ctx, [[-22 * s, -57 * s], [10 * s, -61 * s], [4 * s, -34 * s], [-4 * s, -44 * s], [-10 * s, -30 * s], [-16 * s, -40 * s]], 'rgb(214 142 118 / 0.8)');
      ctx.restore();
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 44; i++) {
        const px = x + (rng() - 0.5) * 150 * s;
        shape(ctx, [[px - 9 * s, y + (4 + rng() * 6) * s], [px, y + (2 + rng() * 5) * s], [px + 10 * s, y + (5 + rng() * 6) * s]], rng() < 0.4 ? '#ffdcb0' : '#3b5f80');
      }
      ctx.globalAlpha = 1;
      // Dark rocks closest to us frame the view.
      const tones = { light: '#6f4b58', mid: '#33294a', dark: '#12132b', rim: 'rgb(255 190 130 / 0.6)' };
      rock(ctx, rng, skyline(rng, [[-u * 0.05, h * 0.7], [w * 0.05, h * 0.74], [w * 0.14, h * 0.83], [w * 0.24, h * 0.88], [w * 0.34, h * 1.02]], u * 0.02), h * 1.05, u, tones);
      rock(ctx, rng, skyline(rng, [[w * 0.72, h * 1.02], [w * 0.82, h * 0.9], [w * 0.92, h * 0.82], [w * 1.08, h * 0.72]], u * 0.02), h * 1.05, u, tones);
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};

/** Inside the hangar: the three craft on their marks, the evening sea in the open gate. */
const HANGAR = {
  rim: '#ffcf94',
  tone: 'brightness(0.94)',
  air: 'motes',
  layers: [
    { depth: 0.06, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#6b86bd'], [0.45, '#e6a08c'], [0.85, '#ffd393'], [1, '#fff0c4']]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, w * 0.5, horizon - u * 0.05, u * 0.8, '255 200 120', 0.8, 0.7);
      glow(ctx, w * 0.5, horizon - u * 0.05, u * 0.16, '255 250 225', 1);
      const tones = { light: '255 236 206', shade: '196 130 134' };
      for (const [x, y, size] of [[0.36, 0.62, 0.34], [0.66, 0.5, 0.4], [0.5, 0.86, 0.24]]) cloud(ctx, rng, w * x, horizon * y, u * size, tones);
      rock(ctx, rng, skyline(rng, [[w * 0.56, horizon], [w * 0.62, horizon - u * 0.05], [w * 0.7, horizon - u * 0.075], [w * 0.84, horizon - u * 0.05]], u * 0.012), horizon + 1, u, { light: '#eab08e', mid: '#c48d8c', dark: '#9b7391' });
      // The lamp they are to put out, small on its cape.
      lighthouse(ctx, rng, w * 0.665, horizon - u * 0.062, u * 0.12, { lit: 1 });
      sea(ctx, rng, w, horizon, horizon + u * 0.3, u, { stops: [[0, '#ffd9a0'], [0.3, '#7f94a8'], [1, '#2d5c80']], crest: '#ffe6bd', glint: '#fff0c0', sunX: w * 0.5, strength: 0.9 });
    } },
    { depth: 0.3, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // The hall around the gate: roof, walls and a floor that mirrors the sky.
      const gate = tall ? w * 0.4 : Math.min(w * 0.3, u * 0.42);
      const top = horizon - u * 0.42;
      const sill = horizon + u * 0.09;
      const [l, r] = [w * 0.5 - gate, w * 0.5 + gate];
      const cut = u * 0.12;
      const wall = gradient(ctx, 0, 0, w, 0, [[0, '#0b1730'], [0.36, '#1d3354'], [0.64, '#1a2d4d'], [1, '#081226']]);
      ctx.fillStyle = wall;
      ctx.beginPath();
      ctx.rect(0, 0, w, sill);
      ctx.moveTo(l, sill);
      ctx.lineTo(l, top + cut);
      ctx.lineTo(l + cut, top);
      ctx.lineTo(r - cut, top);
      ctx.lineTo(r, top + cut);
      ctx.lineTo(r, sill);
      ctx.closePath();
      ctx.fill('evenodd');
      ctx.fillStyle = gradient(ctx, 0, sill, 0, h, [[0, '#8a6f72'], [0.12, '#43506f'], [0.5, '#1a2947'], [1, '#080f22']]);
      ctx.fillRect(0, sill, w, h - sill);
      // Trusses that run towards the gate.
      const vanish = [w * 0.5, horizon - u * 0.05];
      for (const f of [1, 1.35, 1.85, 2.6]) {
        const at = (x, y) => [vanish[0] + (x - vanish[0]) * f, vanish[1] + (y - vanish[1]) * f];
        const t = u * 0.014 * f;
        ctx.strokeStyle = gradient(ctx, 0, top, 0, sill, [[0, '#2b4a74'], [1, '#101f3c']]);
        ctx.lineWidth = t;
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(...at(l - t, sill));
        for (const point of [[l, top + cut], [l + cut, top], [r - cut, top], [r, top + cut]]) ctx.lineTo(...at(...point));
        ctx.lineTo(...at(r + t, sill));
        ctx.stroke();
        ctx.strokeStyle = `rgb(255 214 150 / ${0.75 / f})`;
        ctx.lineWidth = t * 0.22;
        ctx.stroke();
      }
      // Light on the floor, and the guide lines of the runway.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      shape(ctx, [[l, sill], [r, sill], [w * 0.5 + gate * 2.1, h], [w * 0.5 - gate * 2.1, h]], gradient(ctx, 0, sill, 0, h, [[0, 'rgb(255 190 120 / 0.55)'], [0.5, 'rgb(255 150 100 / 0.16)'], [1, 'rgb(255 150 100 / 0)']]));
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const f = 1 + i * i * 0.13;
          const x = w * 0.5 + side * gate * 0.72 * f;
          const y = horizon + (sill - horizon) * (0.9 + f * 0.4);
          glow(ctx, x, y, u * 0.022 * f, '95 227 255', 0.9, 0.5);
        }
      }
      ctx.restore();
      // Lamps under the roof.
      for (const [x, y, size] of [[-0.62, -0.5, 1], [0.62, -0.5, 1], [-1.05, -0.72, 1.6], [1.05, -0.72, 1.6]]) {
        const px = w * 0.5 + x * gate * 1.25;
        const py = horizon + y * u * 0.62;
        ctx.fillStyle = '#0a1428';
        ctx.fillRect(px - u * 0.002 * size, 0, u * 0.004 * size, py);
        shape(ctx, [[px - u * 0.012 * size, py], [px + u * 0.012 * size, py], [px + u * 0.03 * size, py + u * 0.02 * size], [px - u * 0.03 * size, py + u * 0.02 * size]], '#2b4a74');
        glow(ctx, px, py + u * 0.022 * size, u * 0.12 * size, '255 214 150', 0.7);
      }
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.55, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const floor = horizon + u * 0.14;
      const spots = tall ? [[0.5, 0.05, 0.62], [0.12, 0.2, 0.62], [0.9, 0.2, 0.62]] : [[0.5, 0.02, 0.42], [0.17, 0.2, 0.66], [0.83, 0.2, 0.66]];
      for (const [x, y, size] of spots) {
        const px = w * x;
        const py = floor + u * y;
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#050b1c';
        ctx.beginPath();
        ctx.ellipse(px, py + u * size * 0.17, u * size * 0.44, u * size * 0.04, 0, 0, 7);
        ctx.fill();
        ctx.restore();
        for (const side of [-1, 0, 1]) shape(ctx, [[px + side * u * size * 0.15 - u * 0.004, py], [px + side * u * size * 0.15 + u * 0.004, py], [px + side * u * size * 0.15 + u * 0.004, py + u * size * 0.17], [px + side * u * size * 0.15 - u * 0.004, py + u * size * 0.17]], '#0a1428');
        craft(ctx, px, py + u * size * 0.02, u * size, 0, { light: '#ffe3c0', mid: '#8fa2ba', dark: '#3a4d6c' });
      }
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.85, paint(ctx, rng, { w, h, u }) {
      // Crates, a ladder and hoses close by, against the light.
      const crate = (x, y, wide, tallness) => {
        shape(ctx, [[x, y], [x, y - tallness], [x + wide, y - tallness], [x + wide, y]], gradient(ctx, x, 0, x + wide, 0, [[0, '#1b2c4a'], [1, '#0a1328']]));
        ctx.strokeStyle = 'rgb(255 200 140 / 0.5)';
        ctx.lineWidth = u * 0.003;
        ctx.strokeRect(x + u * 0.01, y - tallness + u * 0.01, wide - u * 0.02, tallness - u * 0.02);
        ctx.beginPath();
        ctx.moveTo(x + u * 0.01, y - u * 0.01);
        ctx.lineTo(x + wide - u * 0.01, y - tallness + u * 0.01);
        ctx.stroke();
      };
      crate(-u * 0.04, h, u * 0.24, u * 0.22);
      crate(u * 0.02, h - u * 0.22, u * 0.13, u * 0.12);
      crate(w - u * 0.2, h, u * 0.26, u * 0.17);
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};

/** The Warden sinks and its lamp is out. Dusk, and lights in the harbour. */
const DARK = {
  rim: '#c9b6ff',
  tone: 'brightness(0.84) saturate(0.86) hue-rotate(-6deg)',
  air: 'embers',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#0a1238'], [0.4, '#2c2a66'], [0.72, '#7b4a80'], [0.92, '#d77a72'], [1, '#f3a878']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, horizon * 0.8, 260, u);
      glow(ctx, w * 0.22, horizon, u * 0.7, '255 130 100', 0.5, 0.35);
    } },
    { depth: 0.14, paint(ctx, rng, { w, h, u, horizon }) {
      for (const [x, y, size] of [[0.78, 0.36, 0.6], [0.22, 0.52, 0.5], [0.52, 0.72, 0.34], [0.98, 0.76, 0.36]]) cloud(ctx, rng, w * x, horizon * y, u * size, { light: '214 138 158', shade: '66 52 112', alpha: 0.75 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.24, paint(ctx, rng, { w, h, u, horizon }) {
      const tones = { light: '#8a6a9a', mid: '#54467c', dark: '#2c2a58', rim: '#e59a94' };
      rock(ctx, rng, skyline(rng, [[-u * 0.1, horizon - u * 0.13], [w * 0.1, horizon - u * 0.1], [w * 0.2, horizon - u * 0.06], [w * 0.34, horizon - u * 0.018], [w * 0.4, horizon]], u * 0.012), horizon + 1, u, tones);
      town(ctx, rng, -u * 0.02, w * 0.33, horizon + u * 0.004, u * 0.026, { walls: [['#6a5a8c', '#33305e'], ['#7a5f86', '#3a3364']], roofs: ['#4a2f58', '#35264e'], windows: { lit: 0.86, on: '#ffdf8a', off: '#1d1b40' }, rows: 4 });
      glow(ctx, w * 0.16, horizon - u * 0.02, u * 0.26, '255 190 100', 0.55, 0.4);
      sea(ctx, rng, w, horizon, h, u, { stops: [[0, '#b0708a'], [0.12, '#54497f'], [0.4, '#1f2d62'], [1, '#070d2a']], crest: '#c98a9c', glint: '#ffcf86', sunX: w * 0.16, spread: 0.09, strength: 0.75 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.45, paint(ctx, rng, { w, h, u, horizon, focus: [fx], tall }) {
      const s = u * (tall ? 0.0034 : 0.0036);
      const x = fx + u * (tall ? 0 : 0.06);
      const y = horizon + u * 0.12;
      // Smoke first, then the machine: a tower on its reef, with broken arms.
      for (let i = 0; i < 26; i++) {
        const t = i / 26;
        const px = x + (34 + t * 60 + Math.sin(t * 9) * 12) * s;
        const py = y - (78 + t * 190) * s;
        const r = (8 + t * 34) * s;
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgb(38 28 66 / ${0.5 * (1 - t * 0.7)})`);
        g.addColorStop(0.7, `rgb(52 38 82 / ${0.34 * (1 - t * 0.7)})`);
        g.addColorStop(1, 'rgb(52 38 82 / 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.3);
      const iron = gradient(ctx, -30 * s, 0, 30 * s, 0, [[0, '#a07fa4'], [0.4, '#4d4378'], [1, '#17173a']]);
      const p = (points) => points.map(([a, b]) => [a * s, b * s]);
      for (const [points] of [[[[-20, -44], [-62, -56], [-64, -50], [-22, -36]]], [[[-62, -58], [-80, -30], [-74, -27], [-56, -52]]], [[[20, -44], [52, -68], [56, -62], [24, -36]]]]) shape(ctx, p(points), iron);
      shape(ctx, p([[-92, -30], [-70, -38], [-62, -18], [-84, -10]]), gradient(ctx, -92 * s, 0, -62 * s, 0, [[0, '#7d6394'], [1, '#1d1b42']]));
      shape(ctx, p([[52, -70], [60, -66], [66, -76], [58, -80], [54, -76]]), '#2a2550');
      shape(ctx, p([[-24, 20], [-20, -30], [-16, -66], [16, -66], [20, -30], [24, 20]]), iron);
      ctx.fillStyle = '#0c0d28';
      ctx.beginPath();
      ctx.arc(-1 * s, -26 * s, 13 * s, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#8c6c96';
      ctx.lineWidth = 2.4 * s;
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.3;
        shape(ctx, p([[-1 + Math.cos(a) * 12, -26 + Math.sin(a) * 12], [-1 + Math.cos(a + 0.5) * 12, -26 + Math.sin(a + 0.5) * 12], [-1 + Math.cos(a + 0.35) * 5, -26 + Math.sin(a + 0.35) * 5]]), '#3b3468');
      }
      shape(ctx, p([[-25, -66], [-25, -71], [25, -71], [25, -66], [18, -60], [-18, -60]]), iron);
      shape(ctx, p([[-13, -71], [-13, -92], [13, -92], [13, -71]]), '#11112f');
      ctx.fillStyle = '#6a5a8c';
      for (const px of [-13, -5, 3, 11]) ctx.fillRect(px * s, -92 * s, 2 * s, 21 * s);
      shape(ctx, p([[-19, -92], [-12, -104], [0, -110], [12, -104], [19, -92]]), iron);
      ctx.fillRect(-1 * s, -124 * s, 2 * s, 15 * s);
      ctx.strokeStyle = '#e8a59c';
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.moveTo(-20 * s, -30 * s);
      ctx.lineTo(-16 * s, -60 * s);
      ctx.moveTo(-25 * s, -71 * s);
      ctx.lineTo(-13 * s, -71 * s);
      ctx.moveTo(-19 * s, -92 * s);
      ctx.lineTo(-12 * s, -104 * s);
      ctx.lineTo(0, -110 * s);
      ctx.stroke();
      ctx.restore();
      rock(ctx, rng, skyline(rng, [[x - 66 * s, y + 10 * s], [x - 44 * s, y - 8 * s], [x - 20 * s, y - 13 * s], [x + 12 * s, y - 2 * s], [x + 46 * s, y - 14 * s], [x + 74 * s, y + 10 * s]], 7 * s), y + 12 * s, u, { light: '#8a6a9a', mid: '#463c70', dark: '#1a1a40', rim: '#d9918f' });
      // Its reflection, in strokes like the rest of the water.
      for (let i = 0; i < 90; i++) {
        const down = rng();
        const px = x + (rng() - 0.5) * (150 - down * 60) * s;
        ctx.globalAlpha = 0.75 * (1 - down);
        shape(ctx, [[px - 16 * s, y + (10 + down * 62) * s], [px, y + (8 + down * 62) * s], [px + 18 * s, y + (10.500 + down * 62) * s], [px, y + (12.500 + down * 62) * s]], '#0f1236');
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 60; i++) {
        const px = x + (rng() - 0.5) * 170 * s;
        const py = y + (6 + rng() * 9) * s;
        ctx.globalAlpha = 0.4 + rng() * 0.6;
        shape(ctx, [[px - 7 * s, py], [px, py - 1.6 * s], [px + 8 * s, py + 0.4 * s], [px, py + 1.4 * s]], '#e9b7bf');
      }
      ctx.globalAlpha = 1;
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.75, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // The three of them, homeward.
      const up = horizon * (tall ? 0.5 : 0.42);
      for (const [x, y, size, bank] of [[0.24, 0, 0.15, -0.16], [0.36, -0.1, 0.12, -0.1], [0.12, 0.09, 0.12, -0.2]]) {
        craft(ctx, w * (tall ? x * 1.15 + 0.02 : x + 0.05), up + u * y * 0.9, u * size, bank, { light: '#ffd9cf', mid: '#8b86bb', dark: '#3c3c78', trail: u * size * 1.5 });
      }
    } },
  ],
};

/** Under the wreck, where no light has reached for a hundred years, something opens. */
const BELOW = {
  rim: '#7ff0e0',
  tone: 'brightness(0.7) saturate(0.8) hue-rotate(10deg)',
  air: 'plankton',
  layers: [
    { depth: 0.04, paint(ctx, rng, { w, h, u }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, [[0, '#3f6f9e'], [0.1, '#1d4c7c'], [0.34, '#0c2a56'], [0.7, '#05122f'], [1, '#020617']]);
      ctx.fillRect(0, 0, w, h);
      // The surface from below, and the last light that slants in.
      glow(ctx, w * 0.3, 0, u * 0.7, '240 170 190', 0.55, 0.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const x = w * (0.02 + i * 0.105 + rng() * 0.04);
        const wide = u * (0.02 + rng() * 0.05);
        shape(ctx, [[x, -4], [x + wide, -4], [x + wide * 2.6 + u * 0.3, h * (0.45 + rng() * 0.3)], [x + u * 0.22, h * (0.45 + rng() * 0.3)]], gradient(ctx, 0, 0, 0, h * 0.7, [[0, `rgb(150 190 235 / ${0.1 + rng() * 0.12})`], [1, 'rgb(150 190 235 / 0)']]));
      }
      for (let i = 0; i < 130; i++) {
        const y = rng() ** 2 * h * 0.09;
        const x = rng() * w;
        const long = u * (0.02 + rng() * 0.07);
        ctx.globalAlpha = 0.5 * (1 - y / (h * 0.1));
        shape(ctx, [[x - long, y], [x, y - u * 0.004], [x + long, y], [x, y + u * 0.005]], '#ffd3d8');
      }
      ctx.restore();
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.2, paint(ctx, rng, { w, h, u, focus: [fx, fy], tall }) {
      // Coils too large to see whole, lit only by themselves.
      const cx = fx + u * (tall ? -0.05 : 0.02);
      const cy = fy + u * (tall ? 0.42 : 0.34);
      ctx.lineCap = 'round';
      const coil = (points, wide, tone, edge) => {
        ctx.beginPath();
        points.forEach(([x, y, x1, y1, x2, y2], i) => (i ? ctx.bezierCurveTo(cx + x1 * u, cy + y1 * u, cx + x2 * u, cy + y2 * u, cx + x * u, cy + y * u) : ctx.moveTo(cx + x * u, cy + y * u)));
        ctx.strokeStyle = edge;
        ctx.lineWidth = wide * u * 1.05;
        ctx.stroke();
        ctx.strokeStyle = tone;
        ctx.lineWidth = wide * u;
        ctx.stroke();
      };
      coil([[-1.1, 0.12], [-0.3, -0.12, -0.85, -0.2, -0.55, -0.3], [0.42, 0.1, -0.05, 0.05, 0.1, 0.3], [1.2, -0.16, 0.75, -0.1, 0.85, -0.3]], 0.17, '#071a3a', 'rgb(70 170 190 / 0.32)');
      coil([[-1.2, 0.5], [-0.35, 0.3, -0.8, 0.6, -0.6, 0.3], [0.5, 0.42, 0, 0.3, 0.2, 0.55], [1.2, 0.2, 0.8, 0.3, 0.9, 0.05]], 0.25, '#051330', 'rgb(80 200 200 / 0.26)');
      // Rows of small lights along the flank.
      for (let i = 0; i < 26; i++) {
        const t = i / 25;
        const x = cx + (-1 + t * 2.1) * u;
        const y = cy + (0.06 + Math.sin(t * 7.4 + 0.5) * -0.13) * u;
        glow(ctx, x, y, u * (0.012 + 0.012 * Math.sin(t * 3.1)), '95 240 220', 0.75);
      }
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.36, paint(ctx, rng, { w, h, u, focus: [fx, fy], tall }) {
      // The eye.
      const x = fx;
      const y = fy + u * (tall ? 0.2 : 0.17);
      const s = u * 0.0021;
      glow(ctx, x, y, u * 0.62, '40 190 190', 0.55, 0.7);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.12);
      ctx.beginPath();
      ctx.moveTo(-112 * s, 8 * s);
      ctx.bezierCurveTo(-60 * s, -52 * s, 56 * s, -58 * s, 112 * s, -4 * s);
      ctx.bezierCurveTo(56 * s, 42 * s, -52 * s, 48 * s, -112 * s, 8 * s);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#03212e';
      ctx.fillRect(-120 * s, -70 * s, 240 * s, 140 * s);
      const iris = ctx.createRadialGradient(0, -4 * s, 4 * s, 0, -4 * s, 56 * s);
      [[0, '#fffbd0'], [0.2, '#d8ffd8'], [0.45, '#4fe6cc'], [0.8, '#0f7f92'], [1, '#04303f']].forEach(([at, colour]) => iris.addColorStop(at, colour));
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(0, -4 * s, 56 * s, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < 70; i++) {
        const a = rng() * 6.283;
        const from = (12 + rng() * 14) * s;
        const to = (34 + rng() * 22) * s;
        ctx.strokeStyle = rng() < 0.5 ? '#eaffef' : '#06485a';
        ctx.lineWidth = (0.6 + rng() * 1.6) * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * from, -4 * s + Math.sin(a) * from);
        ctx.lineTo(Math.cos(a) * to, -4 * s + Math.sin(a) * to);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      shape(ctx, [[0, -58 * s], [9 * s, -26 * s], [10 * s, -4 * s], [8 * s, 20 * s], [0, 48 * s], [-8 * s, 20 * s], [-10 * s, -4 * s], [-9 * s, -26 * s]], '#02101a');
      ctx.fillStyle = gradient(ctx, 0, -56 * s, 0, 0, [[0, 'rgb(2 12 26 / 0.9)'], [1, 'rgb(2 12 26 / 0)']]);
      ctx.fillRect(-120 * s, -70 * s, 240 * s, 70 * s);
      ctx.fillStyle = 'rgb(255 255 255 / 0.85)';
      ctx.beginPath();
      ctx.ellipse(-19 * s, -22 * s, 8 * s, 5 * s, -0.5, 0, 7);
      ctx.fill();
      ctx.restore();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#08233f';
      ctx.lineWidth = 13 * s;
      ctx.beginPath();
      ctx.moveTo(-124 * s, 16 * s);
      ctx.bezierCurveTo(-64 * s, -62 * s, 58 * s, -68 * s, 124 * s, -6 * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgb(120 240 225 / 0.6)';
      ctx.lineWidth = 2 * s;
      for (const [lift, reach] of [[0, 1], [13, 0.92], [26, 0.8], [40, 0.66]]) {
        ctx.globalAlpha = 0.85 - lift * 0.017;
        ctx.beginPath();
        ctx.moveTo(-124 * reach * s, (12 - lift) * s);
        ctx.bezierCurveTo(-64 * reach * s, (-66 - lift) * s, 58 * reach * s, (-72 - lift) * s, 124 * reach * s, (-12 - lift) * s);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(-104 * s, 22 * s);
      ctx.bezierCurveTo(-52 * s, 60 * s, 56 * s, 54 * s, 106 * s, 8 * s);
      ctx.stroke();
      ctx.restore();
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.62, paint(ctx, rng, { w, h, u, tall }) {
      // The Warden on its way down, small against it.
      const s = u * 0.0011;
      ctx.save();
      ctx.translate(w * (tall ? 0.27 : 0.33), h * (tall ? 0.13 : 0.2));
      ctx.rotate(2.5);
      const iron = gradient(ctx, -30 * s, 0, 30 * s, 0, [[0, '#5d86a8'], [1, '#0a1c3c']]);
      const p = (points) => points.map(([a, b]) => [a * s, b * s]);
      shape(ctx, p([[-24, 24], [-16, -66], [16, -66], [24, 24]]), iron);
      shape(ctx, p([[-25, -71], [25, -71], [18, -60], [-18, -60]]), iron);
      shape(ctx, p([[-13, -71], [-13, -92], [13, -92], [13, -71]]), '#0a1c3c');
      shape(ctx, p([[-19, -92], [0, -110], [19, -92]]), iron);
      shape(ctx, p([[-20, -44], [-70, -66], [-72, -58], [-22, -36]]), iron);
      shape(ctx, p([[20, -44], [66, -26], [62, -18], [22, -36]]), iron);
      shape(ctx, p([[-46, 40], [-34, 14], [30, 12], [48, 34], [20, 58], [-22, 56]]), '#123054');
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 80; i++) {
        const t = rng();
        ctx.globalAlpha = 0.5 * (1 - t);
        ctx.strokeStyle = '#bfe6ff';
        ctx.lineWidth = Math.max(0.6, u * 0.0014);
        ctx.beginPath();
        ctx.arc(w * (tall ? 0.27 : 0.33) + (rng() - 0.5) * u * 0.12, h * (tall ? 0.13 : 0.2) - t * h * 0.18, u * (0.001 + rng() * 0.004), 0, 7);
        ctx.stroke();
      }
      ctx.restore();
    } },
    { depth: 0.9, paint(ctx, rng, { w, h, u }) {
      const tones = { light: '#0e2f54', mid: '#07193a', dark: '#020817', rim: 'rgb(90 210 200 / 0.4)' };
      rock(ctx, rng, skyline(rng, [[-u * 0.06, h * 0.6], [w * 0.05, h * 0.66], [w * 0.1, h * 0.82], [w * 0.2, h * 0.9], [w * 0.3, h * 1.03]], u * 0.03), h * 1.06, u, tones);
      rock(ctx, rng, skyline(rng, [[w * 0.74, h * 1.03], [w * 0.84, h * 0.88], [w * 0.92, h * 0.8], [w * 0.97, h * 0.62], [w * 1.08, h * 0.56]], u * 0.03), h * 1.06, u, tones);
    } },
  ],
};

export const PICTURES = { lamps: LAMPS, hangar: HANGAR, dark: DARK, below: BELOW, ...REEF, ...VALLEY };
