/** The pictures of stage 3, in the terms of pictures.js. */
import { lens } from './lens.js';
import { CAPS, WING, mushroom, queen, sleeper, undergrowth, vine, wing, young } from './moths.js';
import { cloud, craft, glow, gradient, grain, rock, shape, skyline } from './paint.js';

const TAU = Math.PI * 2;
const SPORE = '214 226 120';

/** A bank of mist that lies across the picture around the height `y`. */
function mist(ctx, rng, w, y, thick, colour, strength) {
  for (let i = 0; i < 16; i++) {
    const wide = w * (0.2 + rng() * 0.35);
    const px = rng() * w;
    const py = y + (rng() - 0.5) * thick;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, wide);
    g.addColorStop(0, `rgb(${colour} / ${strength * (0.25 + rng() * 0.3)})`);
    g.addColorStop(1, `rgb(${colour} / 0)`);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, 0.16 + rng() * 0.12);
    ctx.fillStyle = g;
    ctx.fillRect(-wide, -wide, wide * 2, wide * 2);
    ctx.restore();
  }
}

/** Shafts of light that fall in from above, spreading. */
function shafts(ctx, rng, x, y, long, wide, colour, count = 7) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const at = (i / (count - 1) - 0.5) * 2;
    const g = gradient(ctx, 0, y, 0, y + long, [[0, `rgb(${colour} / ${0.12 + rng() * 0.16})`], [1, `rgb(${colour} / 0)`]]);
    const foot = x + at * wide + (rng() - 0.5) * wide * 0.2;
    const half = wide * (0.05 + rng() * 0.09);
    shape(ctx, [[x + at * wide * 0.3 - half * 0.4, y], [x + at * wide * 0.3 + half * 0.4, y], [foot + half, y + long], [foot - half, y + long]], g);
  }
  ctx.restore();
}

const dusk = (ctx, { w, h, u, horizon }, rng, sun = 0.5) => {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon * 1.1, [[0, '#10202f'], [0.4, '#2c5058'], [0.75, '#7f9a78'], [1, '#d6d596']]);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * sun, horizon * 0.86, u * 0.62, '236 226 150', 0.6, 0.62);
  mist(ctx, rng, w, horizon * 0.5, horizon * 0.5, '40 78 84', 0.7);
};

/** A house of the village; `s` a hundredth of its width. The gable faces us. */
function house(ctx, rng, x, y, s, { worn = 0, wall = ['#b0a283', '#4a4a56'], roof = ['#8c4b3e', '#301d30'], window = '#10131f' } = {}) {
  const p = (list) => list.map(([a, b]) => [x + a * s, y + b * s]);
  shape(ctx, p([[-46, 0], [-46, -46], [0, -92], [46, -46], [46, 0]]), gradient(ctx, x - 46 * s, 0, x + 46 * s, 0, [[0, wall[1]], [0.7, wall[0]], [1, '#e0cf9c']]));
  // Timber.
  for (const beam of [[[-46, -46], [46, -46]], [[-22, 0], [-22, -68]], [[22, 0], [22, -68]], [[-46, 0], [-22, -46]], [[46, 0], [22, -46]]]) {
    const [[ax, ay], [bx, by]] = p(beam);
    ctx.strokeStyle = '#33252c';
    ctx.lineWidth = Math.max(1, 3.4 * s);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  for (const side of [-1, 1]) shape(ctx, p([[0, -104], [side * 58, -46], [side * 52, -38], [0, -88]]), side < 0 ? roof[1] : roof[0]);
  for (const [a, b] of [[-37, -30], [30, -30]]) shape(ctx, p([[a, b], [a + 8, b], [a + 8, b + 14], [a, b + 14]]), window);
  shape(ctx, p([[-9, 0], [-9, -26], [0, -32], [9, -26], [9, 0]]), '#1c1620');
  if (!worn) return;
  // Plaster falls, moss climbs, a shutter hangs from one nail.
  for (let i = 0; i < 26; i++) {
    const [a, b] = [(rng() * 2 - 1) * 42, -rng() * 42];
    const size = 2 + rng() * 6;
    ctx.globalAlpha = 0.25 + rng() * 0.45;
    shape(ctx, p([[a, b], [a + size, b - size * 0.5], [a + size * 1.5, b + size * 0.4], [a + size * 0.4, b + size]]), rng() < 0.6 ? '#5a5048' : '#4c6a44');
  }
  for (let i = 0; i < 60; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const t = rng();
    ctx.globalAlpha = 0.6 + rng() * 0.4;
    ctx.fillStyle = ['#38553c', '#5f7d48', '#223c34'][i % 3];
    ctx.beginPath();
    ctx.ellipse(x + side * t * 57 * s, y + (-101 + t * 58 + rng() * 7) * s, (2 + rng() * 5) * s, (1 + rng() * 1.8) * s, side * 0.78, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  shape(ctx, p([[39, -30], [46, -27], [42, -12], [35, -15]]), '#3c5a5c');
  for (const [a, b, c] of [[-44, -40, -30], [-30, -34, -26], [44, 38, 46], [31, 36, 24]]) vine(ctx, rng, p([[a, 3], [b, -22], [c, -48]]).map(([px, py], i) => [px, py, (1.5 - i * 0.5) * s]), {}, 1);
}

/** The valley from its rim: a village lost between mushrooms, and wings on every stem. */
const MIST = {
  rim: '#e6e0a0',
  tone: 'brightness(0.88) saturate(0.85)',
  air: 'spores',
  layers: [
    { depth: 0.05, paint(ctx, rng, view) {
      const { w, h, u, horizon } = view;
      dusk(ctx, view, rng, 0.56);
      const hills = (lift, tones) => rock(ctx, rng, skyline(rng, [[-10, horizon - u * lift], [w * 0.2, horizon - u * (lift + 0.08)], [w * 0.4, horizon - u * (lift - 0.06)], [w * 0.6, horizon - u * (lift - 0.09)], [w * 0.82, horizon - u * (lift + 0.05)], [w + 10, horizon - u * (lift + 0.02)]], u * 0.012), h, u, tones);
      hills(0.17, { light: '#a9b18c', mid: '#86977f', dark: '#6f8a80' });
      hills(0.1, { light: '#809682', mid: '#668276', dark: '#577a78' });
      mist(ctx, rng, w, horizon, u * 0.16, '214 214 150', 0.9);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.2, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const y = horizon + u * 0.09;
      for (const [x, size, lean] of tall ? [[0.08, 0.34, 0.02], [0.3, 0.22, 0], [0.74, 0.27, -0.02], [0.95, 0.4, -0.03]] : [[0.04, 0.4, 0.02], [0.17, 0.25, 0], [0.3, 0.33, 0.01], [0.68, 0.26, -0.01], [0.8, 0.38, -0.02], [0.95, 0.3, 0]]) mushroom(ctx, rng, w * x, y, u * size, CAPS.far, { lean: u * lean, sun: x < 0.55 ? 1 : -1, shine: 0.3 });
      mist(ctx, rng, w, y, u * 0.14, '176 194 142', 1);
      mist(ctx, rng, w, y + u * 0.06, u * 0.1, '120 158 134', 1);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.36, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const y = horizon + u * 0.2;
      const edge = y - u * (tall ? 0.04 : 0.14);
      ctx.fillStyle = gradient(ctx, 0, edge, 0, h, [[0, 'rgb(84 122 108 / 0)'], [0.16, '#41655f'], [0.5, '#1d3a44'], [1, '#0a1626']]);
      ctx.fillRect(0, edge, w, h);
      // The village, no higher than the feet of what has grown there.
      for (const [x, dy, s] of tall ? [[0.34, 0.01, 0.00075], [0.5, 0.05, 0.0009], [0.64, 0.015, 0.0007]] : [[0.4, -0.1, 0.0008], [0.47, -0.065, 0.00095], [0.56, -0.09, 0.0007], [0.625, -0.055, 0.00105]]) house(ctx, rng, w * x, y + u * dy, u * s, { wall: ['#9aa07f', '#4f6664'], roof: ['#7d6458', '#41505a'], window: '#1a2c38' });
      for (const [x, dy, size, lean] of tall ? [[0.16, 0.09, 0.5, 0.03], [0.88, 0.08, 0.6, -0.04]] : [[0.13, 0.1, 0.52, 0.03], [0.32, 0.03, 0.36, 0.01], [0.73, 0.04, 0.42, -0.02], [0.9, 0.12, 0.6, -0.04]]) mushroom(ctx, rng, w * x, y + u * dy, u * size, CAPS.middle, { lean: u * lean, sun: x < 0.55 ? 1 : -1 });
      mist(ctx, rng, w, y + u * 0.05, u * 0.1, '132 162 130', 1);
      undergrowth(ctx, rng, 0, w, y + u * 0.14, u * 0.05, { tone: '#2c4c4c', light: '#7f9a6c', count: 110 });
      mist(ctx, rng, w, y + u * 0.17, u * 0.08, '96 132 118', 0.8);
      undergrowth(ctx, rng, 0, w, y + u * 0.26, u * 0.09, { tone: '#16303a', light: '#4f7458', caps: CAPS.near, count: 70 });
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.6, paint(ctx, rng, { w, u, horizon, tall }) {
      for (const [x, y, size, bank] of tall ? [[0.52, 0.8, 0.1, 0.05], [0.38, 0.72, 0.07, 0.1], [0.64, 0.7, 0.07, -0.05]] : [[0.52, 0.76, 0.085, 0.05], [0.44, 0.68, 0.06, 0.1], [0.59, 0.67, 0.06, -0.06]]) craft(ctx, w * x, horizon * y, u * size, bank, { light: '#f3f2d4', mid: '#93a596', dark: '#3b5560' });
    } },
    { depth: 0.95, paint(ctx, rng, { w, h, u, tall }) {
      // Two stems close by, and who sleeps on them.
      const stem = (x, wide, sun) => {
        shape(ctx, [[x - wide * 1.1, h + 4], [x - wide * 0.86, h * 0.4], [x - wide * 1.1, -4], [x + wide * 1.1, -4], [x + wide * 0.86, h * 0.4], [x + wide * 1.1, h + 4]], gradient(ctx, x - sun * wide, 0, x + sun * wide, 0, [[0, '#070d18'], [0.7, '#2c3942'], [1, '#a2a37c']]));
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 40; i++) {
          const px = x + (rng() * 2 - 1) * wide * 0.85;
          const py = rng() * h;
          shape(ctx, [[px, py], [px + u * 0.004, py + u * 0.1], [px - u * 0.002, py + u * 0.2]], rng() < 0.5 ? '#050a14' : '#5b665c');
        }
        ctx.globalAlpha = 1;
      };
      const left = tall ? w * 0.03 : w * 0.06;
      const right = tall ? w * 0.97 : w * 0.945;
      stem(left, u * (tall ? 0.09 : 0.12), 1);
      stem(right, u * (tall ? 0.09 : 0.12), -1);
      const near = { ...WING, root: '#2a1428', middle: '#170b1a', edge: '#4a3226', band: '#b8a684', dust: '#6e5140' };
      const rows = tall ? [[0, 0.1], [1, 0.2], [0, 0.31], [1, 0.42], [0, 0.52], [1, 0.62]] : [[0, 0.08], [1, 0.14], [0, 0.32], [1, 0.4], [0, 0.57], [1, 0.66], [0, 0.82]];
      for (const [side, y] of rows) sleeper(ctx, rng, (side ? right : left) + (rng() - 0.5) * u * 0.05, h * y, u * (0.19 + rng() * 0.06), { angle: (side ? -1 : 1) * (0.1 + rng() * 0.3), tones: near, light: [side ? -1 : 1, -0.4] });
      grain(ctx, rng, w, h, 0.05);
    } },
  ],
};

/** The house Tobi grew up in: a cap for a roof, wings on the window of his room, and eyes in the mist behind. */
const HOME = {
  rim: '#dfe29a',
  tone: 'brightness(0.84) saturate(0.8)',
  air: 'spores',
  layers: [
    { depth: 0.05, paint(ctx, rng, view) {
      const { w, h, u, horizon, tall } = view;
      dusk(ctx, view, rng, tall ? 0.35 : 0.3);
      ctx.fillStyle = 'rgb(8 20 34 / 0.45)';
      ctx.fillRect(0, 0, w, h);
      for (const [x, size] of tall ? [[0.05, 0.42], [0.94, 0.5]] : [[0.05, 0.42], [0.22, 0.3], [0.86, 0.46], [0.99, 0.34]]) mushroom(ctx, rng, w * x, horizon + u * 0.1, u * size, CAPS.far, { sun: x < 0.3 ? 1 : -1, shine: 0.25 });
      mist(ctx, rng, w, horizon, u * 0.3, '110 146 126', 1);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.14, paint(ctx, rng, { w, h, u, tall }) {
      // Wings wider than the street, no more than a darkness; only the eyes are clear.
      const [x, y] = tall ? [w * 0.4, h * 0.14] : [w * 0.4, h * 0.2];
      const s = u * (tall ? 0.0046 : 0.0044);
      const dim = { root: '#182834', middle: '#1b2d38', edge: '#2f4a4c', band: '#54705f', rib: '#0e1b28', dust: '#30484a' };
      ctx.save();
      ctx.globalAlpha = 0.62;
      for (const side of [-1, 1]) {
        wing(ctx, rng, [x + side * 5 * s, y + 6 * s], [[x + side * 34 * s, y + 6 * s], [x + side * 62 * s, y + 26 * s], [x + side * 52 * s, y + 52 * s], [x + side * 16 * s, y + 44 * s]], { tones: dim, torn: 1 });
        wing(ctx, rng, [x + side * 4 * s, y], [[x + side * 52 * s, y - 42 * s], [x + side * 100 * s, y - 40 * s], [x + side * 90 * s, y - 4 * s], [x + side * 62 * s, y + 14 * s], [x + side * 22 * s, y + 12 * s]], { tones: dim, torn: 1 });
      }
      ctx.restore();
      mist(ctx, rng, w, y + 30 * s, 60 * s, '76 108 104', 0.9);
      for (const side of [-1, 1]) {
        for (const [ex, ey, r] of [[7, 0, 3.4], [12.5, -7.5, 1.5], [4, -9.5, 1.1]]) {
          const px = x + side * ex * s;
          const py = y + ey * s;
          glow(ctx, px, py, r * 5 * s, SPORE, 0.55);
          ctx.fillStyle = '#eceb8c';
          ctx.beginPath();
          ctx.ellipse(px, py, r * s, r * 0.66 * s, side * 0.35, 0, TAU);
          ctx.fill();
          shape(ctx, [[px - r * 0.17 * s, py], [px, py - r * 0.7 * s], [px + r * 0.17 * s, py], [px, py + r * 0.7 * s]], '#0c1018');
        }
      }
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.4, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const y = horizon + u * (tall ? 0.24 : 0.2);
      const x = w * 0.5;
      const s = u * (tall ? 0.0046 : 0.0043);
      ctx.fillStyle = gradient(ctx, 0, y - u * 0.05, 0, h, [[0, 'rgb(60 92 88 / 0)'], [0.14, '#3a5752'], [0.5, '#182f3a'], [1, '#081322']]);
      ctx.fillRect(0, y - u * 0.05, w, h);
      // What grew up through the roof.
      mushroom(ctx, rng, x + 24 * s, y - 40 * s, 78 * s, CAPS.near, { wide: 44 * s, lean: 26 * s, sun: -1, shine: 0.9 });
      house(ctx, rng, x, y, s, { worn: 1, wall: ['#8f8a70', '#2f3a45'], roof: ['#5c3a38', '#221a2b'] });
      const p = (list) => list.map(([a, b]) => [x + a * s, y + b * s]);
      shape(ctx, p([[8, -98], [16, -82], [28, -86], [36, -68], [24, -72], [14, -70], [4, -80]]), '#0d0f1c');
      // His window under the gable, a last light behind the wings on it.
      glow(ctx, x, y - 60 * s, 40 * s, '255 196 110', 0.55);
      shape(ctx, p([[-13, -48], [-13, -70], [13, -70], [13, -48]]), '#ffdf9a');
      ctx.fillStyle = '#3a2a2e';
      for (const [a, b, c, d] of [[-14.5, -71.5, 29, 2.4], [-14.5, -48.5, 29, 3], [-14.5, -71.5, 2.4, 25], [12.1, -71.5, 2.4, 25], [-1, -71.5, 2, 25]]) ctx.fillRect(x + a * s, y + b * s, c * s, d * s);
      for (const [a, b, size, turn] of [[-8, -58, 15, 0.3], [5, -63, 16, -0.35], [9, -52, 13, 0.7], [-3, -50, 12, -0.8], [-13, -68, 11, 1.1], [17, -66, 13, -0.6], [-21, -56, 14, 0.2], [1, -72, 11, 0.1]]) sleeper(ctx, rng, x + a * s, y + b * s, size * s, { angle: turn, light: [-0.5, -1] });
      // Kites the children left on the fence.
      ctx.strokeStyle = '#2a2430';
      ctx.lineWidth = 1.8 * s;
      for (let i = -9; i <= 9; i++) {
        if (Math.abs(i) < 2) continue;
        ctx.beginPath();
        ctx.moveTo(x + i * 14 * s, y + 13 * s);
        ctx.lineTo(x + (i * 14 + (rng() - 0.5) * 4) * s, y + (-6 - rng() * 4) * s);
        ctx.stroke();
      }
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * 27 * s, y - 1 * s);
        ctx.lineTo(x + side * 128 * s, y + 1 * s);
        ctx.stroke();
      }
      shape(ctx, p([[-62, -20], [-52, -7], [-60, 9], [-72, -5]]), gradient(ctx, x - 72 * s, 0, x - 52 * s, 0, [[0, '#7c3a3e'], [0.5, '#c86c4c'], [1, '#e8b06a']]));
      undergrowth(ctx, rng, 0, w, y + 13 * s, 13 * s, { tone: '#22403f', light: '#7c9666', count: 80 });
      mist(ctx, rng, w, y + 16 * s, u * 0.05, '112 142 120', 0.6);
      undergrowth(ctx, rng, 0, w, y + 38 * s, 26 * s, { tone: '#10262f', light: '#3f6450', caps: CAPS.near, count: 60 });
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.9, paint(ctx, rng, { w, h, u, tall }) {
      for (const [x, size, side] of tall ? [[-0.04, 0.5, 1], [1.05, 0.56, -1]] : [[-0.01, 0.56, 1], [1.02, 0.62, -1]]) mushroom(ctx, rng, w * x, h * 1.02, u * size, CAPS.near, { wide: u * size * 0.34, sun: side, lean: side * u * 0.02 });
      grain(ctx, rng, w, h, 0.05);
    } },
  ],
};

/** A tower in vines, its lantern dark. */
function tower(ctx, rng, x, y, s) {
  const p = (list) => list.map(([a, b]) => [x + a * s, y + b * s]);
  shape(ctx, p([[-13, 0], [-8, -74], [8, -74], [13, 0]]), gradient(ctx, x - 13 * s, 0, x + 13 * s, 0, [[0, '#33485a'], [0.6, '#7d9088'], [1, '#c2c79a']]));
  ctx.globalAlpha = 0.25;
  for (let at = 5; at < 72; at += 5) shape(ctx, p([[-13 + at * 0.07, -at], [13 - at * 0.07, -at], [13 - at * 0.07, -at - 0.7], [-13 + at * 0.07, -at - 0.7]]), '#1b2f40');
  ctx.globalAlpha = 1;
  shape(ctx, p([[-13, -74], [-13, -78], [13, -78], [13, -74], [8, -70], [-8, -70]]), '#5b6f70');
  shape(ctx, p([[-7, -78], [-7, -90], [7, -90], [7, -78]]), '#c9d8b4');
  for (const at of [-7, -2.6, 1.6, 6]) shape(ctx, p([[at, -78], [at, -90], [at + 1, -90], [at + 1, -78]]), '#2c4250');
  shape(ctx, p([[-9, -90], [-5, -97], [0, -100], [5, -97], [9, -90]]), '#4c6066');
  for (const [a, b, c] of [[-12, -6, -9], [10, 7, 2], [-3, -9, 6], [6, 10, -2]]) vine(ctx, rng, p([[a, 2], [b, -28], [c, -56], [(b + c) / 2, -86]]).map(([px, py], i) => [px, py, (1.5 - i * 0.3) * s]), { tone: '#2b4a48', leaf: '#4f7a5c', light: '#a2b878' });
}

/** She has settled on her young; light falls in, and the lost lamp stands behind her. */
const BROOD = {
  rim: '#fff0c0',
  tone: 'brightness(0.96)',
  air: 'spores',
  layers: [
    { depth: 0.05, paint(ctx, rng, view) {
      const { w, h, u, horizon } = view;
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon * 1.2, [[0, '#20374c'], [0.35, '#54767a'], [0.7, '#c0bf90'], [1, '#f0dfa4']]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, w * 0.5, horizon * 0.3, u * 0.85, '255 240 180', 0.55, 0.9);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.16, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const y = horizon + u * 0.08;
      tower(ctx, rng, w * (tall ? 0.78 : 0.695), y - u * 0.02, u * (tall ? 0.0052 : 0.0045));
      for (const [x, size, lean] of tall ? [[0.08, 0.5, 0.03], [0.32, 0.3, 0], [1.0, 0.42, -0.02]] : [[0.03, 0.56, 0.03], [0.17, 0.42, 0.02], [0.31, 0.3, 0], [0.86, 0.38, 0], [0.98, 0.58, -0.03]]) mushroom(ctx, rng, w * x, y, u * size, CAPS.far, { lean: u * lean, sun: x < 0.5 ? 1 : -1, shine: 0.35 });
      undergrowth(ctx, rng, 0, w, y - u * 0.02, u * 0.05, { tone: '#6f8c74', light: '#b5bd86', caps: CAPS.far, count: 90 });
      mist(ctx, rng, w, y, u * 0.12, '226 216 160', 0.9);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.24, paint(ctx, rng, { w, h, u }) {
      shafts(ctx, rng, w * 0.5, -h * 0.02, h * 0.85, u * 0.55, '255 240 184', 9);
    } },
    { depth: 0.42, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const x = w * (tall ? 0.44 : 0.45);
      const y = horizon + u * (tall ? 0.18 : 0.05);
      const s = u * (tall ? 0.0041 : 0.0043);
      ctx.fillStyle = gradient(ctx, 0, y - u * 0.09, 0, h, [[0, 'rgb(120 132 100 / 0)'], [0.14, '#5f7258'], [0.5, '#243c42'], [1, '#0a1728']]);
      ctx.fillRect(0, y - u * 0.09, w, h);
      // The nest: moss, silk and roots.
      ctx.fillStyle = gradient(ctx, 0, y - 16 * s, 0, y + 26 * s, [[0, '#c9bd8a'], [0.4, '#6d6a56'], [1, '#22303a']]);
      ctx.beginPath();
      ctx.ellipse(x, y + 10 * s, 98 * s, 16 * s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f2ecd0';
      ctx.lineWidth = Math.max(0.6, 0.35 * s);
      for (let i = 0; i < 90; i++) {
        const a = rng() * TAU;
        ctx.globalAlpha = 0.2 + rng() * 0.4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 94 * s, y + (10 + Math.sin(a) * 14) * s);
        ctx.quadraticCurveTo(x + Math.cos(a + 0.5) * 70 * s, y + (4 + Math.sin(a + 0.5) * 12) * s, x + Math.cos(a + 1) * 96 * s, y + (10 + Math.sin(a + 1) * 14) * s);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      queen(ctx, rng, x, y, s);
      // The young look out from under the hem of her wings.
      const brood = Array.from({ length: 44 }, (_, i) => {
        const at = (i / 43) * 2 - 1;
        return [at * 84 + (rng() - 0.5) * 4, 4 + (1 - at * at) * 5 + rng() * 9, 3.1 + rng() * 1.7];
      }).sort((a, b) => a[1] - b[1]);
      for (const [a, b, size] of brood) young(ctx, rng, x + a * s, y + b * s, size * s, (rng() - 0.5) * 0.5);
      glow(ctx, x, y + 6 * s, 95 * s, '255 226 150', 0.3, 0.24);
      for (const [from, to] of [[0, x - 84 * s], [x + 84 * s, w]]) undergrowth(ctx, rng, from, to, y + 6 * s, 15 * s, { tone: '#33504a', light: '#a9b27a', count: 34 });
      undergrowth(ctx, rng, 0, w, y + 40 * s, 24 * s, { tone: '#152c35', light: '#56755a', caps: CAPS.near, count: 56 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.9, paint(ctx, rng, { w, h, u, tall }) {
      for (const [x, size, side] of tall ? [[-0.06, 0.36, 1], [1.06, 0.4, -1]] : [[0.0, 0.42, 1], [0.1, 0.24, 1], [1.0, 0.46, -1]]) mushroom(ctx, rng, w * x, h * 1.03, u * size, CAPS.near, { sun: side, lean: side * u * 0.02 });
      grain(ctx, rng, w, h, 0.05);
    } },
  ],
};

/** Inside the tower: roots, silk and moths around a lens without a scratch, and outside a cloud that grows. */
const LENS = {
  rim: '#ffe2a4',
  tone: 'brightness(0.94)',
  air: 'spores',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon * 1.2, [[0, '#141a3a'], [0.45, '#3c4a72'], [0.8, '#a08a86'], [1, '#e8c890']]);
      ctx.fillRect(0, 0, w, h);
      // The storm: heaps upon heaps, and the first light in it.
      const x = w * 0.78;
      for (const [dx, y, size] of [[0.02, 0.2, 0.5], [-0.05, 0.42, 0.62], [0.06, 0.64, 0.74], [-0.02, 0.86, 0.9]]) cloud(ctx, rng, x + u * dx, horizon * y, u * size, { light: '196 176 190', shade: '46 50 86', sun: -1, alpha: 0.95 });
      glow(ctx, x, horizon * 0.42, u * 0.2, '190 190 255', 0.55);
      // What rises from the valley to feed it.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 260; i++) {
        const t = rng();
        const px = x - u * 0.3 * (1 - t) + Math.sin(t * 7 + 1) * u * 0.05 + (rng() - 0.5) * u * (0.16 - t * 0.08);
        ctx.fillStyle = `rgb(${SPORE} / ${0.2 + rng() * 0.5})`;
        ctx.beginPath();
        ctx.arc(px, horizon * (1.1 - t * 0.8), u * (0.0008 + rng() * 0.002), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      rock(ctx, rng, skyline(rng, [[w * 0.4, horizon], [w * 0.6, horizon - u * 0.03], [w * 0.8, horizon - u * 0.01], [w * 1.02, horizon - u * 0.05]], u * 0.012), h, u, { light: '#5a6a6c', mid: '#3c5058', dark: '#22363e' });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.24, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // The wall of the lantern room, broken open on the right.
      const rim = [[1.04, -0.06], [0.78, -0.03], [0.66, 0.08], [0.62, 0.24], [0.635, 0.42], [0.6, 0.55], [0.68, 0.66], [0.84, 0.7], [1.04, 0.67]].map(([a, b]) => [w * (tall ? a * 0.94 + 0.06 : a), horizon * b * 1.62]);
      // Stone breaks in steps.
      const hole = rim.flatMap(([x, y], i) => {
        const [px, py] = rim[Math.max(0, i - 1)];
        return Array.from({ length: i ? 5 : 1 }, (_, k) => {
          const f = i ? (k + 1) / 5 : 1;
          return [px + (x - px) * f + (rng() - 0.5) * u * 0.03, py + (y - py) * f + (rng() - 0.5) * u * 0.022];
        });
      });
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      hole.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.save();
      ctx.fillStyle = gradient(ctx, 0, 0, w, 0, [[0, '#141a2a'], [0.5, '#3a3c44'], [0.66, '#8a7a66'], [1, '#4a4650']]);
      ctx.fill('evenodd');
      ctx.clip('evenodd');
      const high = u * 0.075;
      for (let row = 0; row * high < h; row++) {
        for (let x = -((row % 2) * u * 0.09); x < w; x += u * 0.18) {
          ctx.globalAlpha = 0.1 + rng() * 0.24;
          ctx.fillStyle = rng() < 0.45 ? '#a89a7c' : '#0a0f1c';
          ctx.fillRect(x + u * 0.004, row * high + u * 0.004, u * 0.17, high - u * 0.007);
          if (rng() < 0.22) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#4c6a44';
            ctx.fillRect(x + u * 0.004, row * high + u * 0.004, u * (0.05 + rng() * 0.12), high * 0.24);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = gradient(ctx, 0, horizon + u * 0.12, 0, h, [[0, 'rgb(10 16 30 / 0)'], [0.4, 'rgb(10 16 30 / 0.7)'], [1, '#070c1a']]);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.strokeStyle = '#e0c894';
      ctx.lineWidth = u * 0.007;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      hole.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
      grain(ctx, rng, w, h, 0.05);
    } },
    { depth: 0.46, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const x = w * (tall ? 0.44 : 0.46);
      const y = horizon * (tall ? 0.62 : 0.6);
      const s = u * (tall ? 0.0021 : 0.0022);
      const root = { tone: '#2a2028', leaf: '#4d7048', light: '#9fb866', size: 5 * s };
      const roots = (list, leaves) => list.forEach((knots) => vine(ctx, rng, knots.map(([a, b, r]) => [x + a * s, y + b * s, r * s]), root, leaves));
      roots([[[-180, 330, 26], [-120, 180, 17], [-84, 40, 11], [-110, -90, 7], [-60, -190, 4]], [[190, 330, 24], [120, 190, 16], [96, 60, 10], [120, -80, 7], [60, -170, 4]], [[-20, 330, 30], [-30, 200, 22], [10, 130, 16], [0, 96, 13]]], 0.6);
      const brass = gradient(ctx, x - 80 * s, 0, x + 80 * s, 0, [[0, '#6a4c40'], [0.4, '#c89a5a'], [0.75, '#ffe0a0'], [1, '#7a5a4c']]);
      glow(ctx, x, y, 230 * s, '255 222 150', 0.5);
      lens(ctx, x, y, s, { brass });
      glow(ctx, x + 6 * s, y, 74 * s, '255 244 205', 0.75);
      // Silk around it, spun with care, torn open by whoever has just come in.
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const a = rng() * TAU;
        if (Math.abs(Math.sin(a / 2)) < 0.3 && rng() < 0.9) continue;
        const b = a + 0.5 + rng() * 0.9;
        const at = (angle, r) => [x + Math.cos(angle) * 84 * r * s, y + Math.sin(angle) * 118 * r * s];
        ctx.globalAlpha = 0.16 + rng() * 0.4;
        ctx.strokeStyle = rng() < 0.6 ? '#fbf4dc' : '#c9d2c4';
        ctx.lineWidth = (0.5 + rng() * 1.1) * s;
        ctx.beginPath();
        ctx.moveTo(...at(a, 1 + rng() * 0.2));
        ctx.quadraticCurveTo(...at((a + b) / 2, 0.86), ...at(b, 1 + rng() * 0.2));
        ctx.stroke();
      }
      ctx.restore();
      roots([[[-170, 260, 14], [-60, 170, 10], [40, 128, 8], [110, 60, 5], [84, -30, 2]], [[150, 300, 13], [70, 190, 9], [-50, 150, 7], [-100, 60, 4], [-78, -20, 2]]], 0.7);
      for (const [a, b, size, side] of [[-128, 300, 120, 1], [-190, 310, 80, 1], [150, 300, 100, -1]]) mushroom(ctx, rng, x + a * s, y + b * s, size * s, CAPS.near, { sun: side, wide: size * 0.44 * s });
      // Its keepers, awake now, and in no hurry.
      for (const [a, b, size, angle] of [[-58, -96, 40, -0.4], [52, -112, 34, 0.5], [92, 24, 36, 0.3], [-96, 22, 42, -0.2], [-150, -60, 46, 0.2], [-196, 60, 40, -0.3], [-20, 142, 32, 0.2]]) sleeper(ctx, rng, x + a * s, y + b * s, size * s, { angle, eyes: 0.8, tones: { ...WING, root: '#7a5048', middle: '#5a3a40', edge: '#a8865c', band: '#f4e2bc', dust: '#d8b07c' }, light: [1, -0.5] });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.92, paint(ctx, rng, { w, h, u, tall }) {
      const p = (list) => list.map(([a, b, r]) => [w * a, h * b, u * r]);
      for (const knots of [[[-0.02, -0.02, 0.022], [0.05, 0.2, 0.016], [0.02, 0.42, 0.01], [0.06, 0.6, 0.003]], [[0.2, -0.03, 0.014], [0.18, 0.1, 0.01], [0.215, 0.22, 0.003]], [[tall ? 0.7 : 0.6, -0.03, 0.013], [tall ? 0.73 : 0.61, 0.07, 0.009], [tall ? 0.7 : 0.595, 0.15, 0.003]]]) vine(ctx, rng, p(knots), { tone: '#0c1420', leaf: '#1c3a34', light: '#587a4a' }, 0.9);
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};

export const VALLEY = { mist: MIST, home: HOME, brood: BROOD, lens: LENS };
