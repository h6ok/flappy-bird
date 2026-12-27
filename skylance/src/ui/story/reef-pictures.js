/** The pictures of stage 2, in the terms of pictures.js. */
import { body, boulders, coral, kelp, spine, undertowHead } from './creature.js';
import { cloud, craft, glow, gradient, grain, rock, sea, shape, skyline, stars } from './paint.js';

const TAU = Math.PI * 2;
const REEF_TONES = [
  { tone: '#e06a78', light: '#ffc0a8', dark: '#5b2a5c' }, { tone: '#c65fae', light: '#ffb6e6', dark: '#46266a' },
  { tone: '#e39a58', light: '#ffe0a0', dark: '#6b3550' }, { tone: '#4fb7ae', light: '#c4fff0', dark: '#12486a' }, { tone: '#7a72d6', light: '#cfc8ff', dark: '#2b2a6c' },
];
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/** An island of the reef under clear water, seen at a slant: a glowing shallow with coral on it. */
function shallow(ctx, rng, x, y, wide, flat) {
  const count = 22;
  const edge = Array.from({ length: count }, (_, i) => 0.76 + 0.24 * Math.sin(i * 2.1 + x) * Math.sin(i * 0.9 + y) + rng() * 0.12);
  const outline = (grow) => {
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const [a, b] = [((i % count) / count) * TAU, (((i + 1) % count) / count) * TAU];
      const [r, q] = [edge[i % count] * grow, edge[(i + 1) % count] * grow];
      const from = [x + Math.cos(a) * r * wide, y + Math.sin(a) * r * wide * flat];
      const to = [x + Math.cos(b) * q * wide, y + Math.sin(b) * q * wide * flat];
      if (!i) ctx.moveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
      else ctx.quadraticCurveTo(...from, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    }
    ctx.closePath();
  };
  glow(ctx, x, y, wide * 1.7, '30 200 190', 0.5, flat * 1.1);
  for (const [grow, colour] of [[1.12, 'rgb(16 108 130 / 0.7)'], [1, 'rgb(26 158 164 / 0.8)'], [0.84, 'rgb(74 214 196 / 0.75)'], [0.62, 'rgb(158 246 214 / 0.45)']]) {
    outline(grow);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  const tufts = Array.from({ length: Math.round(16 + wide * 0.05) }, () => ({ a: rng() * TAU, r: Math.sqrt(rng()) * 0.86 })).map(({ a, r }) => [x + Math.cos(a) * r * wide, y + Math.sin(a) * r * wide * flat]).sort((a, b) => a[1] - b[1]);
  for (const [px, py] of tufts) {
    const tones = pick(rng, REEF_TONES);
    const size = wide * (0.09 + rng() * 0.13);
    if (rng() < 0.4) coral(ctx, rng, px, py, size * 1.2, { ...tones, depth: 3, thick: 0.15 });
    else boulders(ctx, rng, px, py, size, { ...tones, count: 4 });
  }
}

/** A coral arch standing out of the sea, with its light on the water. */
function arch(ctx, rng, x, y, size, haze = 0) {
  const line = spine([[x - size * 0.52, y + size * 0.04, size * 0.17], [x - size * 0.44, y - size * 0.34, size * 0.12], [x - size * 0.08, y - size * 0.6, size * 0.1], [x + size * 0.32, y - size * 0.42, size * 0.1], [x + size * 0.46, y + size * 0.04, size * 0.15]], 12);
  const tones = haze ? { tone: '#8d5c94', light: '#e79a9a', dark: '#4c3f7a' } : { tone: '#a5527c', light: '#ffb08a', dark: '#2a2458' };
  ctx.fillStyle = gradient(ctx, x - size * 0.6, 0, x + size * 0.6, 0, [[0, tones.tone], [1, tones.dark]]);
  ctx.beginPath();
  for (const { x: px, y: py, r } of line) {
    const wide = r * (0.85 + rng() * 0.35);
    ctx.moveTo(px + wide, py);
    ctx.arc(px, py, wide, 0, TAU);
  }
  ctx.fill();
  // Knobs, lit from the upper left.
  for (let i = 0; i < 260; i++) {
    const { x: px, y: py, r, nx, ny } = line[Math.floor(rng() * line.length)];
    const off = (rng() * 2 - 1) * 0.95;
    const [kx, ky] = [px + nx * r * off, py + ny * r * off];
    const lit = (nx + ny) * off < 0;
    ctx.globalAlpha = 0.25 + rng() * 0.45;
    ctx.fillStyle = lit ? (rng() < 0.6 ? tones.light : tones.tone) : tones.dark;
    ctx.beginPath();
    ctx.ellipse(kx, ky, r * (0.1 + rng() * 0.2), r * (0.08 + rng() * 0.12), rng() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!haze) {
    line.forEach(({ x: px, y: py, r, nx, ny }, i) => {
      if (i % 3) return;
      const out = ny > 0 ? -1 : 1;
      const [cx, cy] = [px + nx * r * out * 0.8, py + ny * r * out * 0.8];
      if (py < y - size * 0.05) coral(ctx, rng, cx, cy, r * (1.4 + rng()), { ...pick(rng, REEF_TONES.slice(0, 3)), depth: 3, thick: 0.15, angle: Math.atan2(ny * out, nx * out) });
    });
  }
  // Ripples around its two feet.
  for (let i = 0; i < 70; i++) {
    const px = x + (i % 2 ? -0.5 : 0.46) * size + (rng() + rng() - 1) * size * 0.32;
    const py = y + size * (0.02 + rng() * 0.17);
    const long = size * (0.03 + rng() * 0.08);
    ctx.globalAlpha = 0.35 + rng() * 0.45;
    shape(ctx, [[px - long, py], [px, py - size * 0.007], [px + long, py], [px, py + size * 0.008]], rng() < 0.45 ? '#8ff5dc' : tones.dark);
  }
  ctx.globalAlpha = 1;
}

/** The reef in the evening from the height of a craft, and what swims beneath it. */
const GLOW = {
  rim: '#ffb59a',
  tone: 'brightness(0.92)',
  air: 'plankton',
  layers: [
    { depth: 0.05, paint(ctx, rng, view) {
      const { w, h, u } = view;
      const horizon = far(view);
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#27296c'], [0.4, '#7d4488'], [0.72, '#e2737a'], [0.92, '#ffb073'], [1, '#ffe0a0']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, horizon * 0.6, 120, u);
      glow(ctx, w * 0.68, horizon, u * 0.6, '255 190 110', 0.9, 0.6);
      glow(ctx, w * 0.68, horizon - u * 0.012, u * 0.13, '255 246 210', 1);
      for (const [x, y, size] of [[0.2, 0.62, 0.5], [0.86, 0.5, 0.46], [0.5, 0.34, 0.4], [0.42, 0.88, 0.26], [0.95, 0.9, 0.3]]) cloud(ctx, rng, w * x, horizon * y, u * size, { light: '255 176 150', shade: '116 66 130', sun: x < 0.68 ? 1 : -1, alpha: 0.8 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.18, paint(ctx, rng, view) {
      const { w, h, u, tall } = view;
      const horizon = far(view);
      sea(ctx, rng, w, horizon, h, u, { stops: [[0, '#f0a083'], [0.05, '#9a6a94'], [0.2, '#2a5f8c'], [0.55, '#0b3560'], [1, '#051a3c']], crest: '#6fd9d2', glint: '#ffd59a', sunX: w * 0.68, spread: 0.035, strength: 0.85 });
      // Shallows from the horizon towards us, larger as they come nearer.
      const spots = tall
        ? [[0.3, 0.05], [0.8, 0.07], [0.1, 0.13], [0.58, 0.15], [0.98, 0.22], [0.26, 0.27], [0.84, 0.4], [0.06, 0.46], [0.95, 0.68], [0.12, 0.76]]
        : [[0.12, 0.05], [0.36, 0.06], [0.84, 0.07], [0.24, 0.14], [0.6, 0.13], [0.96, 0.17], [0.05, 0.27], [0.78, 0.33], [0.36, 0.3], [0.98, 0.52], [0.12, 0.6], [0.66, 0.74]];
      for (const [x, t] of spots) shallow(ctx, rng, w * x, horizon + (h - horizon) * t, u * (0.03 + t * 0.34), 0.2 + t * 0.2);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.28, paint(ctx, rng, view) {
      // A shadow longer than the reef, with a row of lights along it.
      const { w, h, u, tall } = view;
      const horizon = far(view);
      const y = (t) => horizon + (h - horizon) * t;
      const line = spine(tall
        ? [[w * 0.92, y(0.17), u * 0.006], [w * 0.62, y(0.23), u * 0.016], [w * 0.3, y(0.33), u * 0.027], [w * 0.52, y(0.46), u * 0.036], [w * 0.72, y(0.52), u * 0.038], [w * 0.52, y(0.58), u * 0.036], [w * 0.36, y(0.55), u * 0.026]]
        : [[w * 0.95, y(0.24), u * 0.008], [w * 0.74, y(0.2), u * 0.018], [w * 0.53, y(0.24), u * 0.027], [w * 0.47, y(0.36), u * 0.034], [w * 0.61, y(0.45), u * 0.034], [w * 0.55, y(0.57), u * 0.037], [w * 0.43, y(0.58), u * 0.034], [w * 0.34, y(0.5), u * 0.024]], 30);
      ctx.save();
      for (const [grow, alpha] of [[1.55, 0.1], [1.2, 0.14], [0.86, 0.3]]) {
        for (const p of line) {
          ctx.fillStyle = `rgb(6 26 66 / ${alpha * 0.5})`;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * grow * 1.15, p.r * grow * 0.8, 0, 0, TAU);
          ctx.fill();
        }
      }
      const head = line.at(-1);
      shape(ctx, [[head.x + u * 0.03, head.y - u * 0.03], [head.x - u * 0.03, head.y - u * 0.03], [head.x - u * 0.09, head.y - u * 0.03], [head.x - u * 0.04, head.y + u * 0.012], [head.x + u * 0.03, head.y + u * 0.028]], 'rgb(6 22 58 / 0.94)');
      for (const side of [-1, 1]) shape(ctx, [[head.x, head.y], [head.x + u * 0.034, head.y + side * u * 0.044], [head.x + u * 0.056, head.y + side * u * 0.034], [head.x + u * 0.05, head.y]], 'rgb(96 44 92 / 0.55)');
      ctx.restore();
      line.forEach((p, i) => { if (i % 12 === 4) glow(ctx, p.x, p.y, p.r * 1.15, '255 120 220', 0.85, 0.7); });
      for (const side of [-1, 1]) glow(ctx, head.x - u * 0.03, head.y - u * 0.006 + side * u * 0.012, u * 0.02, '255 214 110', 1);
      // The surface over all of it.
      for (let i = 0; i < 320; i++) {
        const near = rng() ** 1.4;
        const px = rng() * w;
        const py = y(near);
        const long = u * (0.004 + near * 0.05) * (0.5 + rng());
        const thick = Math.max(0.6, u * (0.0005 + near * 0.0026));
        ctx.globalAlpha = 0.18 + rng() * 0.4;
        shape(ctx, [[px - long, py], [px, py - thick], [px + long, py], [px, py + thick]], rng() < 0.6 ? '#b8fff0' : '#ffd0a8');
      }
      ctx.globalAlpha = 1;
    } },
    { depth: 0.5, paint(ctx, rng, view) {
      const { w, h, u, tall } = view;
      const horizon = far(view);
      const y = (t) => horizon + (h - horizon) * t;
      for (const [x, t, size] of tall ? [[0.2, 0.05, 0.12], [0.86, 0.1, 0.2]] : [[0.28, 0.035, 0.1], [0.5, 0.05, 0.12], [0.9, 0.09, 0.2]]) arch(ctx, rng, w * x, y(t), u * size, 1);
      for (const [x, t, size] of tall ? [[0.1, 0.24, 0.4]] : [[0.13, 0.24, 0.42]]) arch(ctx, rng, w * x, y(t), u * size);
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.9, paint(ctx, rng, view) {
      const { w, h, u, tall } = view;
      // Coral on the ledge we look over.
      for (const [x, size, angle] of tall ? [[-0.01, 0.4, -1.2], [1.0, 0.42, -1.9]] : [[0.02, 0.4, -1.2], [0.11, 0.26, -1.45], [0.98, 0.44, -1.95], [0.89, 0.27, -1.7]]) coral(ctx, rng, w * x, h * 1.02, u * size, { tone: '#1d1440', light: '#5f3a78', angle, depth: 6, thick: 0.1 });
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};
function far({ h, tall }) {
  return h * (tall ? 0.27 : 0.3);
}

/** A ship half sunk, bow up, grown over. Local units: the hull is 200 long. */
function wreck(ctx, rng, x, y, s, lean, { light, mid, dark, rim }, near) {
  const p = (points) => points.map(([a, b]) => [a * s, b * s]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 400 * s, y - 600 * s, 800 * s, 600 * s); // the sea takes the rest
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const iron = gradient(ctx, 0, -46 * s, 0, 40 * s, [[0, mid], [1, dark]]);
  // Bridge, funnel and mast.
  shape(ctx, p([[34, -40], [36, -78], [70, -78], [72, -40]]), gradient(ctx, 34 * s, 0, 72 * s, 0, [[0, light], [0.3, mid], [1, dark]]));
  shape(ctx, p([[32, -78], [32, -84], [76, -84], [76, -78]]), light);
  ctx.fillStyle = '#0b1030';
  for (let i = 0; i < 4; i++) ctx.fillRect((40 + i * 7.5) * s, -70 * s, 4.5 * s, 7 * s);
  shape(ctx, p([[78, -40], [80, -72], [94, -70], [94, -40]]), gradient(ctx, 78 * s, 0, 94 * s, 0, [[0, light], [0.3, '#8a3f5c'], [1, dark]]));
  ctx.strokeStyle = dark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(-32 * s, -40 * s);
  ctx.lineTo(-32 * s, -118 * s);
  ctx.moveTo(-32 * s, -62 * s);
  ctx.lineTo(6 * s, -96 * s);
  ctx.stroke();
  ctx.lineWidth = 0.9 * s;
  ctx.beginPath();
  ctx.moveTo(-32 * s, -117 * s);
  ctx.lineTo(-98 * s, -52 * s);
  ctx.moveTo(-32 * s, -117 * s);
  ctx.lineTo(40 * s, -84 * s);
  ctx.moveTo(6 * s, -96 * s);
  ctx.lineTo(8 * s, -60 * s);
  ctx.stroke();
  // Hull.
  shape(ctx, p([[-108, -56], [-60, -44], [110, -40], [112, 60], [-70, 60], [-84, 10]]), iron);
  shape(ctx, p([[-108, -56], [-60, -44], [110, -40], [110, -34], [-62, -38], [-104, -49]]), light);
  shape(ctx, p([[-108, -56], [-84, 10], [-70, 60], [-60, 60], [-70, 4], [-88, -44]]), light);
  ctx.save();
  ctx.beginPath();
  p([[-108, -56], [-60, -44], [110, -40], [112, 60], [-70, 60], [-84, 10]]).forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.clip();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 70; i++) {
    const [a, b] = [-100 + rng() * 210, -44 + rng() * 60];
    shape(ctx, p([[a, b], [a + 3 + rng() * 5, b], [a + 2 + rng() * 5, b + 10 + rng() * 34], [a + 1, b + 8 + rng() * 26]]), rng() < 0.5 ? '#9a4a4e' : dark);
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#080c26';
  ctx.lineWidth = 0.8 * s;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo((-80 + i * 22) * s, -44 * s);
    ctx.lineTo((-74 + i * 22) * s, 60 * s);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // The holes the Warden made, lit from inside by what lives there now.
  for (const [a, b, r] of [[-30, -6, 15], [52, -10, 11]]) {
    const edge = Array.from({ length: 11 }, (_, i) => {
      const turn = (i / 11) * TAU;
      const long = r * (0.75 + rng() * 0.45);
      return [a + Math.cos(turn) * long, b + Math.sin(turn) * long * 0.85];
    });
    shape(ctx, p(edge), '#07102c');
    glow(ctx, a * s, (b + 4) * s, r * 1.5 * s, '70 240 215', 0.9);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1 * s;
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = '#0a0f2c';
    ctx.beginPath();
    ctx.arc((-76 + i * 8) * s, -32 * s, 2 * s, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  p([[-84, 10], [-108, -56], [-60, -44], [110, -40]]).forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.stroke();
  if (near) {
    for (const [a, b, size] of [[-96, -52, 20], [-80, -48, 30], [-58, -42, 18], [-44, -42, 24], [-14, -42, 34], [4, -41, 20], [20, -41, 24], [58, -84, 20], [68, -84, 14], [96, -40, 26], [106, -40, 16]]) coral(ctx, rng, a * s, b * s, size * s, { ...pick(rng, REEF_TONES), depth: 5, thick: 0.12 });
    for (const [a, b, size] of [[-66, -36, 16], [-30, -36, 13], [34, -33, 15], [84, -33, 14], [-70, 2, 20], [-6, 8, 22], [28, 2, 18], [80, 0, 22]]) boulders(ctx, rng, a * s, b * s, size * s, { ...pick(rng, REEF_TONES), count: 5 });
  }
  ctx.restore();
  glow(ctx, x, y, 150 * s, '50 220 205', near ? 0.75 : 0.4, 0.16);
}

/** The ship graves at nightfall: hulls the Warden sank, and the reef that has moved in. */
const GRAVES = {
  rim: '#8ff5e0',
  tone: 'brightness(0.84) saturate(0.9) hue-rotate(-4deg)',
  air: 'plankton',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#0b1040'], [0.45, '#3a2a6c'], [0.8, '#a04a7c'], [1, '#f08a78']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, horizon * 0.85, 220, u);
      glow(ctx, w * 0.42, horizon, u * 0.6, '255 140 120', 0.6, 0.4);
      for (const [x, y, size] of [[0.12, 0.5, 0.5], [0.9, 0.36, 0.56], [0.62, 0.78, 0.36]]) cloud(ctx, rng, w * x, horizon * y, u * size, { light: '208 110 150', shade: '50 38 98', alpha: 0.75, sun: x < 0.4 ? 1 : -1 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.2, paint(ctx, rng, { w, h, u, horizon, tall }) {
      const haze = { light: '#a56a9a', mid: '#6d4a86', dark: '#41376f', rim: 'rgb(255 170 160 / 0.6)' };
      for (const [x, y, size] of tall ? [[0.12, 0.03, 0.2], [0.9, 0.04, 0.22]] : [[0.06, 0.02, 0.16], [0.24, 0.035, 0.2], [0.93, 0.03, 0.2]]) arch(ctx, rng, w * x, horizon + u * y, u * size, 1);
      sea(ctx, rng, w, horizon, h, u, { stops: [[0, '#c87a8c'], [0.08, '#5a4a84'], [0.28, '#17507c'], [0.6, '#0b2f5c'], [1, '#04122e']], crest: '#5fe0d0', glint: '#ffb09a', sunX: w * 0.42, spread: 0.05, strength: 0.6 });
      for (const [x, y, size, lean] of tall ? [[0.2, 0.035, 0.0007, 0.5], [0.78, 0.045, 0.0008, -0.12]] : [[0.14, 0.03, 0.0007, 0.45], [0.33, 0.045, 0.0008, -0.1], [0.72, 0.035, 0.0007, 0.62], [0.88, 0.055, 0.001, 0.2]]) wreck(ctx, rng, w * x, horizon + u * y, u * size, lean, haze, false);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.42, paint(ctx, rng, { w, h, u, horizon, focus: [fx], tall }) {
      // Light in the water around the great wreck.
      const x = fx - u * (tall ? 0.06 : 0.08);
      const y = horizon + u * (tall ? 0.14 : 0.12);
      for (const [dx, dy, size] of [[-0.36, 0.05, 0.13], [0.42, 0.07, 0.15], [0.1, 0.11, 0.2], [-0.62, 0.13, 0.16], [0.75, 0.16, 0.2]]) shallow(ctx, rng, x + dx * u, y + dy * u, u * size, 0.17);
      wreck(ctx, rng, x, y, u * (tall ? 0.0031 : 0.003), 0.2, { light: '#d98a9a', mid: '#6a4478', dark: '#1c1c4c', rim: '#ffc2a8' }, true);
      for (let i = 0; i < 90; i++) {
        const px = x + (rng() - 0.5) * u * 0.8;
        ctx.globalAlpha = 0.35 + rng() * 0.55;
        const long = u * (0.01 + rng() * 0.03);
        const py = y + (rng() ** 2 * 0.09 - 0.004) * u;
        shape(ctx, [[px - long, py], [px, py - u * 0.0022], [px + long, py], [px, py + u * 0.0026]], rng() < 0.6 ? '#a6fff0' : '#1c2a5c');
      }
      ctx.globalAlpha = 1;
      grain(ctx, rng, w, h, 0.04);
    } },
    { depth: 0.58, paint(ctx, rng, { w, u, horizon, tall }) {
      // The Lancers look from above.
      for (const [x, y, size, bank] of tall ? [[0.26, 0.5, 0.15, 0.14], [0.1, 0.4, 0.1, 0.2]] : [[0.3, 0.36, 0.12, 0.16], [0.2, 0.26, 0.085, 0.2]]) craft(ctx, w * x, horizon * y, u * size, bank, { light: '#ffd4cc', mid: '#8a86c0', dark: '#38397a', trail: u * size * 0.8 });
    } },
    { depth: 0.88, paint(ctx, rng, { w, h, u, tall }) {
      for (const [x, tallness] of tall ? [[0.02, 0.6], [0.97, 0.7]] : [[0.02, 0.62], [0.07, 0.42], [0.945, 0.66], [0.985, 0.5]]) kelp(ctx, rng, w * x, h * 1.02, u * tallness, { tone: '#0c2a4c', light: '#17607a' });
      for (const [x, size, angle] of [[0.04, 0.27, -1.2], [0.97, 0.3, -1.9]]) coral(ctx, rng, w * x, h * 1.03, u * size, { tone: '#1b1440', light: '#6d3f80', angle, depth: 6, thick: 0.1 });
      grain(ctx, rng, w, h, 0.04);
    } },
  ],
};

/** Undertow, freed, looks at Lancer One before it leaves. */
const PARTING = {
  rim: '#9ff5ec',
  tone: 'brightness(0.86) saturate(0.88) hue-rotate(-4deg)',
  air: 'plankton',
  layers: [
    { depth: 0.04, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#050b2c'], [0.5, '#17235c'], [0.85, '#4a3f86'], [1, '#8a5a96']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, horizon, 420, u);
      // A pale band of stars.
      for (let i = 0; i < 26; i++) glow(ctx, w * (i / 25), horizon * (0.62 - i * 0.018 + rng() * 0.1), u * (0.09 + rng() * 0.1), '130 140 230', 0.14, 0.7);
      for (const [x, y, size] of [[0.1, 0.84, 0.4], [0.92, 0.74, 0.5]]) cloud(ctx, rng, w * x, horizon * y, u * size, { light: '120 110 190', shade: '26 30 82', alpha: 0.8 });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.16, paint(ctx, rng, { w, h, u, horizon, tall }) {
      for (const [x, size] of tall ? [[0.1, 0.16]] : [[0.05, 0.16], [0.2, 0.11], [0.96, 0.18]]) arch(ctx, rng, w * x, horizon + u * 0.02, u * size, 1);
      sea(ctx, rng, w, horizon, h, u, { stops: [[0, '#5c5a9c'], [0.1, '#24508a'], [0.35, '#0f3a6c'], [1, '#041230']], crest: '#6fe6dc' });
      for (const [x, y, size] of [[0.12, 0.1, 0.12], [0.86, 0.09, 0.13], [0.5, 0.06, 0.1]]) shallow(ctx, rng, w * x, horizon + u * y, u * size, 0.14);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.36, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // Loops of the body behind, each a hoop out of the sea.
      const base = horizon + u * 0.13;
      const at = w * (tall ? 0.45 : 0.43);
      const hoop = (x, wide, tallness, r, lights) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, base);
        ctx.clip();
        body(ctx, rng, spine([[x + wide * 0.54, base + r * 3, r * 0.94], [x + wide * 0.46, base - tallness * 0.42, r], [x, base - tallness, r * 0.94], [x - wide * 0.46, base - tallness * 0.42, r * 0.86], [x - wide * 0.54, base + r * 3, r * 0.8]]), { back: 1, unit: u, lights, growth: [[0.3, 0.7, 0.9, 'coral'], [0.45, 0.85, 1.1, 'wreck'], [0.62, 0.45, 0.8, 'stone'], [0.72, 0.75, 0.8, 'coral']] });
        ctx.restore();
        for (const side of [-0.52, 0.52]) glow(ctx, x + wide * side, base, u * 0.12, '110 250 230', 0.8, 0.25);
      };
      hoop(at + u * 0.7, u * 0.44, u * 0.34, u * 0.07, [0.16, 0.16, 0.16]);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.5, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // Neck and head, bent down to the craft.
      const base = horizon + u * (tall ? 0.2 : 0.18);
      const x = w * (tall ? 0.68 : 0.56);
      const s = u * (tall ? 0.0021 : 0.0032);
      const k = s / (0.0022 * u); // everything grows with the head
      // Pale sky behind it, or it would be lost in the night.
      glow(ctx, x - u * 0.05, base - u * 0.36 * k, u * 0.62 * k, '136 122 214', 0.75, 0.8);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, base);
      ctx.clip();
      const neck = spine([[0.12, 0.2, 0.1], [0.17, -0.02, 0.096], [0.19, -0.17, 0.088], [0.14, -0.285, 0.08], [0.03, -0.3, 0.074]].map(([a, b, c]) => [x + a * k * u, base + b * k * u, c * k * u]));
      body(ctx, rng, neck, { back: 1, unit: u, crest: 1.2, lights: [0, 0.2, 0, 0], growth: [[0.42, 0.7, 0.9, 'wreck'], [0.3, 0.2, 0.7, 'stone'], [0.58, 0.45, 0.5, 'stone']] });
      undertowHead(ctx, rng, x - u * 0.045 * k, base - u * 0.285 * k, s, -0.1);
      ctx.restore();
      glow(ctx, x + u * 0.13, base, u * 0.34, '110 250 230', 0.8, 0.18);
      for (let i = 0; i < 120; i++) {
        const px = x + u * 0.13 + (rng() + rng() - 1) * u * 0.3;
        const py = base + (rng() * 0.05 - 0.006) * u;
        const long = u * (0.008 + rng() * 0.03);
        ctx.globalAlpha = 0.3 + rng() * 0.6;
        shape(ctx, [[px - long, py], [px, py - u * 0.0026], [px + long, py], [px, py + u * 0.003]], rng() < 0.7 ? '#d6fff6' : '#1a3f78');
      }
      // Drops that run off it.
      ctx.fillStyle = '#d6fff6';
      for (let i = 0; i < 60; i++) {
        const px = x + (rng() - 0.35) * u * 0.42;
        const py = base - rng() * u * 0.26;
        ctx.globalAlpha = 0.25 + rng() * 0.5;
        ctx.fillRect(px, py, Math.max(1, u * 0.0014), u * (0.003 + rng() * 0.012));
      }
      ctx.globalAlpha = 1;
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.72, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // Small and lit, right in front of its snout.
      const [x, y] = tall ? [w * 0.13, horizon - u * 0.05] : [w * 0.13, horizon - u * 0.13];
      glow(ctx, x, y, u * 0.16, '150 230 255', 0.4);
      craft(ctx, x, y, u * 0.085, 0.12, { light: '#f0f6ff', mid: '#93a6d8', dark: '#38497e', trail: u * 0.1 });
    } },
    { depth: 0.88, paint(ctx, rng, { w, h, u, tall }) {
      for (const [x, size, angle] of tall ? [[0, 0.3, -1.1], [1, 0.32, -2]] : [[0.02, 0.32, -1.15], [0.99, 0.3, -2]]) coral(ctx, rng, w * x, h * 1.02, u * size, { tone: '#0e1440', light: '#34478e', angle, depth: 6, thick: 0.1 });
    } },
  ],
};

/** The same night a little later: Undertow swims out to sea and leaves a glowing wake. */
const WAKE = {
  rim: PARTING.rim,
  tone: PARTING.tone,
  air: 'plankton',
  layers: [
    ...PARTING.layers.slice(0, 2),
    { depth: 0.26, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // Its way: from us to the horizon in wide bends.
      const x = w * (tall ? 0.5 : 0.44);
      const way = (t) => [x + Math.sin(t * 7.5 + 0.4) * u * 0.26 * t + t * t * u * (tall ? -0.04 : 0.1), horizon + u * 0.03 + t ** 1.7 * (h - horizon) * 0.95];
      for (let i = 0; i <= 60; i++) glow(ctx, ...way(i / 60), u * (0.02 + (i / 60) * 0.12), '90 245 225', 0.3, 0.3);
      for (let i = 0; i < 420; i++) {
        const t = rng();
        const [px, py] = way(t);
        const off = (rng() + rng() - 1) * u * (0.012 + t * 0.12);
        const long = u * (0.003 + t * 0.03) * (0.5 + rng());
        ctx.globalAlpha = 0.35 + rng() * 0.6;
        shape(ctx, [[px + off - long, py], [px + off, py - u * (0.0006 + t * 0.002)], [px + off + long, py], [px + off, py + u * (0.0006 + t * 0.002)]], rng() < 0.75 ? '#c4fff2' : '#1a3f78');
      }
      ctx.globalAlpha = 1;
      // Far out already, and still larger than a ship.
      const base = horizon + u * 0.034;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, base);
      ctx.clip();
      ctx.translate(x, base);
      ctx.scale(1.7, 1.7);
      ctx.translate(-x, -base);
      for (const [dx, wide, tallness, r] of [[0.15, 0.05, 0.02, 0.008], [0.09, 0.07, 0.036, 0.011], [0.01, 0.09, 0.05, 0.013]]) {
        const cx = x + dx * u;
        body(ctx, rng, spine([[cx + wide * 0.54 * u, base + r * 3 * u, r * u], [cx + wide * 0.44 * u, base - tallness * 0.42 * u, r * u], [cx, base - tallness * u, r * u], [cx - wide * 0.44 * u, base - tallness * 0.42 * u, r * u], [cx - wide * 0.54 * u, base + r * 3 * u, r * u]], 8), { unit: u, crest: 1.6 });
      }
      const neck = spine([[x - u * 0.062, base + u * 0.02, u * 0.013], [x - u * 0.064, base - u * 0.03, u * 0.012], [x - u * 0.074, base - u * 0.055, u * 0.01], [x - u * 0.092, base - u * 0.058, u * 0.01]], 8);
      body(ctx, rng, neck, { unit: u, crest: 1.6 });
      undertowHead(ctx, rng, x - u * 0.1, base - u * 0.056, u * 0.00032, -0.1);
      ctx.globalCompositeOperation = 'source-atop'; // the haze of the distance
      ctx.fillStyle = 'rgb(64 62 134 / 0.38)';
      ctx.fillRect(0, horizon - u * 0.2, w, u * 0.3);
      ctx.restore();
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.7, paint(ctx, rng, { w, u, horizon, tall }) {
      for (const [x, y, size, bank] of tall ? [[0.26, 0.52, 0.15, 0.1], [0.1, 0.4, 0.1, 0.16], [0.42, 0.38, 0.09, 0.04]] : [[0.33, 0.46, 0.12, 0.1], [0.22, 0.34, 0.09, 0.16], [0.44, 0.3, 0.08, 0.04]]) craft(ctx, w * x, horizon * y, u * size, bank, { light: '#dfe8ff', mid: '#8796cc', dark: '#334378', trail: u * size * 0.8 });
    } },
    PARTING.layers.at(-1),
  ],
};

/** The lamp room above the cliffs: a great dead lens, a hundred years of tallies, and the sea outside. */
const LAMPROOM = {
  rim: '#ffd09a',
  tone: 'brightness(0.9) sepia(0.08)',
  air: 'motes',
  layers: [
    { depth: 0.05, paint(ctx, rng, { w, h, u, horizon }) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, horizon, [[0, '#070d30'], [0.6, '#22306e'], [1, '#6a5496']]);
      ctx.fillRect(0, 0, w, h);
      stars(ctx, rng, w, horizon, 260, u);
      sea(ctx, rng, w, horizon, horizon + u * 0.4, u, { stops: [[0, '#4a5c9c'], [0.2, '#1c5a86'], [1, '#07244c']], crest: '#6fe6dc' });
      for (const [x, y, size] of [[0.12, 0.05, 0.1], [0.34, 0.08, 0.13], [0.06, 0.13, 0.16]]) shallow(ctx, rng, w * x, horizon + u * y, u * size, 0.16);
      // Inland, to the right: hills, and the light in the valley.
      const hills = (corners, tones) => rock(ctx, rng, skyline(rng, corners, u * 0.014), horizon + u * 0.3, u, tones);
      hills([[w * 0.5, horizon + u * 0.01], [w * 0.6, horizon - u * 0.05], [w * 0.7, horizon - u * 0.13], [w * 0.8, horizon - u * 0.09], [w * 0.9, horizon - u * 0.17], [w * 1.02, horizon - u * 0.14]], { light: '#4a4c86', mid: '#33386f', dark: '#1a2050' });
      glow(ctx, w * 0.8, horizon - u * 0.07, u * 0.3, '120 190 70', 0.7, 0.55);
      glow(ctx, w * 0.8, horizon - u * 0.08, u * 0.1, '190 225 90', 0.5, 0.6);
      hills([[w * 0.54, horizon + u * 0.06], [w * 0.68, horizon - u * 0.015], [w * 0.78, horizon + u * 0.01], [w * 0.9, horizon - u * 0.04], [w * 1.02, horizon - u * 0.02]], { light: '#2c3a70', mid: '#18224f', dark: '#0b1234', rim: 'rgb(200 240 150 / 0.5)' });
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.24, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // The glazing: iron bars that slant over each other, a stone sill and a dome.
      const sill = horizon + u * 0.17;
      const top = horizon - u * 0.46;
      ctx.fillStyle = gradient(ctx, 0, 0, 0, Math.max(1, top), [[0, '#0a0d22'], [1, '#2a2136']]);
      ctx.fillRect(0, 0, w, top);
      ctx.fillStyle = gradient(ctx, 0, sill, 0, h, [[0, '#7a5a4c'], [0.1, '#4a3a44'], [0.5, '#241f38'], [1, '#0d0f24']]);
      ctx.fillRect(0, sill, w, h - sill);
      const middle = w * 0.5;
      const pane = u * (tall ? 0.24 : 0.27);
      const bar = (points, wide, tone) => {
        ctx.strokeStyle = tone;
        ctx.lineWidth = wide;
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.stroke();
      };
      for (let i = -5; i <= 5; i++) {
        const x = middle + i * pane + Math.sign(i) * Math.abs(i) ** 1.5 * u * 0.02;
        for (const [shift, wide, tone] of [[0, 0.016, '#0c1024'], [-0.004, 0.004, i <= 0 ? '#c98a5c' : '#4a5a92']]) {
          bar([[x + shift * u, top], [x + shift * u, sill]], wide * u, tone);
          bar([[x + shift * u, top], [x + shift * u + pane, top + (sill - top) * 0.5], [x + shift * u, sill]], wide * u * 0.6, tone);
          bar([[x + shift * u, top], [x + shift * u - pane, top + (sill - top) * 0.5], [x + shift * u, sill]], wide * u * 0.6, tone);
        }
      }
      // Ribs of the dome run to a point above.
      for (let i = -7; i <= 7; i++) bar([[middle + i * pane * 0.72, top], [middle + i * u * 0.05, top - u * 0.6]], u * 0.012, i < 0 ? '#54404a' : '#262744');
      ctx.fillStyle = gradient(ctx, 0, top - u * 0.02, 0, top + u * 0.02, [[0, '#8a6450'], [1, '#2a2238']]);
      ctx.fillRect(0, top - u * 0.018, w, u * 0.036);
      ctx.fillStyle = gradient(ctx, 0, sill - u * 0.02, 0, sill + u * 0.03, [[0, '#d99a6c'], [0.4, '#8a6250'], [1, '#30283e']]);
      ctx.fillRect(0, sill - u * 0.018, w, u * 0.05);
      // Stone below the sill, and a tally for every night the lamp burned.
      for (let row = 0; row < 7; row++) {
        const y = sill + u * (0.04 + row * 0.07);
        for (let x = -((row % 2) * u * 0.08); x < w; x += u * 0.17) {
          ctx.globalAlpha = 0.14 + rng() * 0.22;
          ctx.fillStyle = rng() < 0.5 ? '#a87a62' : '#0d0f24';
          ctx.fillRect(x + u * 0.004, y, u * 0.162, u * 0.062);
        }
      }
      ctx.strokeStyle = '#f0c898';
      ctx.lineWidth = Math.max(1, u * 0.0018);
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < w / (u * 0.045); i++) {
          const x = i * u * 0.045 + u * 0.01;
          const y = sill + u * (0.052 + row * 0.035);
          ctx.globalAlpha = 0.5 * (1 - row * 0.16) * (0.6 + rng() * 0.4);
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            ctx.moveTo(x + k * u * 0.007, y);
            ctx.lineTo(x + k * u * 0.007 + u * 0.001, y + u * 0.022);
          }
          ctx.moveTo(x - u * 0.004, y + u * 0.017);
          ctx.lineTo(x + u * 0.026, y + u * 0.006);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      grain(ctx, rng, w, h, 0.05);
    } },
    { depth: 0.5, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // The lens, twice as tall as a man: rings of glass in a brass cage on its clockwork.
      const x = tall ? w * 0.5 : w * 0.45;
      const y = horizon - u * 0.12;
      const s = u * (tall ? 0.0021 : 0.0023);
      const brass = gradient(ctx, x - 80 * s, 0, x + 80 * s, 0, [[0, '#ffd49a'], [0.25, '#c0814c'], [0.7, '#5c3a40'], [1, '#2a2040']]);
      const foot = y + 250 * s;
      glow(ctx, x - 40 * s, y, 220 * s, '255 180 110', 0.25);
      shape(ctx, [[x - 40 * s, y + 104 * s], [x + 40 * s, y + 104 * s], [x + 52 * s, foot], [x - 52 * s, foot]], brass);
      shape(ctx, [[x - 78 * s, y + 96 * s], [x + 78 * s, y + 96 * s], [x + 66 * s, y + 112 * s], [x - 66 * s, y + 112 * s]], brass);
      // Wheels of the clock, stopped.
      for (const [cx, cy, r, teeth] of [[-8, 150, 26, 18], [22, 186, 18, 13], [-22, 196, 13, 10]]) {
        ctx.save();
        ctx.translate(x + cx * s, y + cy * s);
        ctx.fillStyle = '#1d162c';
        ctx.beginPath();
        ctx.arc(0, 0, (r + 5) * s, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i / (teeth * 2)) * TAU;
          const long = r * (i % 2 ? 1 : 0.86) * s;
          ctx.lineTo(Math.cos(a - 0.06) * long, Math.sin(a - 0.06) * long);
          ctx.lineTo(Math.cos(a + 0.06) * long, Math.sin(a + 0.06) * long);
        }
        ctx.closePath();
        ctx.fillStyle = gradient(ctx, -r * s, -r * s, r * s, r * s, [[0, '#ffd08c'], [0.5, '#a96a42'], [1, '#4a2c3c']]);
        ctx.fill();
        ctx.fillStyle = '#1d162c';
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + 0.4;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.52 * s, Math.sin(a) * r * 0.52 * s, r * 0.2 * s, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      const half = (t) => 66 * Math.sin(Math.acos(Math.min(1, Math.abs(t) * 0.86))) ** 0.8; // half width at a height -1..1
      const outline = Array.from({ length: 33 }, (_, i) => -1 + i / 16);
      ctx.beginPath();
      outline.forEach((t) => ctx.lineTo(x - half(t) * s, y + t * 98 * s));
      outline.toReversed().forEach((t) => ctx.lineTo(x + half(t) * s, y + t * 98 * s));
      ctx.closePath();
      ctx.fillStyle = gradient(ctx, x - 66 * s, y - 60 * s, x + 66 * s, y + 60 * s, [[0, 'rgb(255 214 160 / 0.66)'], [0.3, 'rgb(110 130 180 / 0.6)'], [0.7, 'rgb(40 66 120 / 0.72)'], [1, 'rgb(70 190 190 / 0.5)']]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Prisms above and below, rings around the bull's eye.
      for (let i = 0; i < 26; i++) {
        const t = -1 + i / 12.5;
        if (Math.abs(t) < 0.42) continue;
        const py = y + t * 98 * s;
        const bend = -t * 15 * s;
        ctx.lineWidth = 3 * s;
        for (const [shift, tone] of [[0, 'rgb(8 14 44 / 0.55)'], [2, 'rgb(226 240 255 / 0.5)'], [3.4, 'rgb(255 196 130 / 0.35)']]) {
          ctx.strokeStyle = tone;
          ctx.lineWidth = (shift ? 1.1 : 3) * s;
          ctx.beginPath();
          ctx.moveTo(x - 70 * s, py + shift * s);
          ctx.quadraticCurveTo(x, py + bend + shift * s, x + 70 * s, py + shift * s);
          ctx.stroke();
        }
      }
      for (let r = 40; r > 8; r -= 6.4) {
        ctx.fillStyle = r % 2 < 1 ? 'rgb(20 34 84 / 0.4)' : 'rgb(150 190 225 / 0.2)';
        ctx.beginPath();
        ctx.arc(x, y, r * s, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgb(232 244 255 / 0.7)';
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.arc(x, y, r * s, 2.5, 4.9);
        ctx.stroke();
        ctx.strokeStyle = 'rgb(110 240 225 / 0.45)';
        ctx.beginPath();
        ctx.arc(x, y, r * s, -0.6, 1.3);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgb(6 10 34 / 0.7)';
      ctx.beginPath();
      ctx.arc(x, y, 9 * s, 0, TAU);
      ctx.fill();
      // A crack, and dust.
      ctx.strokeStyle = 'rgb(240 250 255 / 0.85)';
      ctx.lineWidth = 0.9 * s;
      ctx.beginPath();
      for (const [a, b] of [[58, -52], [38, -34], [43, -20], [24, -8], [30, 8], [16, 24]]) ctx.lineTo(x + a * s, y + b * s);
      ctx.moveTo(x + 38 * s, y - 34 * s);
      ctx.lineTo(x + 20 * s, y - 40 * s);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = brass;
      ctx.lineWidth = 4.4 * s;
      for (const [side, squeeze] of [[-1, 1], [1, 1], [-1, 0.5], [1, 0.5]]) {
        ctx.beginPath();
        outline.forEach((t) => {
          if (squeeze < 1 && Math.abs(t) < 0.42) ctx.moveTo(x + side * half(t) * squeeze * s, y + t * 98 * s);
          else ctx.lineTo(x + side * half(t) * squeeze * s, y + t * 98 * s);
        });
        ctx.stroke();
      }
      for (const t of [-0.42, 0.42]) {
        ctx.beginPath();
        ctx.moveTo(x - half(t) * s, y + t * 98 * s);
        ctx.lineTo(x + half(t) * s, y + t * 98 * s);
        ctx.stroke();
      }
      shape(ctx, [[x - 40 * s, y - 92 * s], [x + 40 * s, y - 92 * s], [x + 22 * s, y - 112 * s], [x, y - 120 * s], [x - 22 * s, y - 112 * s]], brass);
      grain(ctx, rng, w, h, 0.03);
    } },
    { depth: 0.86, paint(ctx, rng, { w, h, u, horizon, tall }) {
      // Quill's old table: log books, a kettle and the lantern he carried up.
      const y = horizon + u * (tall ? 0.38 : 0.26);
      const x = w * (tall ? 0.03 : 0.1);
      const wide = u * (tall ? 0.3 : 0.32);
      shape(ctx, [[x, y], [x + wide, y], [x + wide, y + u * 0.026], [x, y + u * 0.026]], gradient(ctx, x, 0, x + wide, 0, [[0, '#e0a068'], [1, '#5a3840']]));
      for (const px of [0.05, 0.9]) shape(ctx, [[x + wide * px, y + u * 0.026], [x + wide * (px + 0.05), y + u * 0.026], [x + wide * (px + 0.04), h], [x + wide * (px + 0.01), h]], '#3a2638');
      const books = [['#a8483e', 0.12, 0.022], ['#3c6a7c', 0.105, 0.018], ['#c08a48', 0.114, 0.02], ['#5a4a80', 0.095, 0.016]];
      let up = y;
      books.forEach(([tone, long, thick], i) => {
        up -= u * thick;
        shape(ctx, [[x + wide * 0.55 + (i % 2) * u * 0.008, up], [x + wide * 0.55 + u * long, up], [x + wide * 0.55 + u * long, up + u * thick], [x + wide * 0.55 + (i % 2) * u * 0.008, up + u * thick]], gradient(ctx, x + wide * 0.5, 0, x + wide, 0, [[0, tone], [1, '#241a34']]));
        ctx.fillStyle = '#ffe6bd';
        ctx.fillRect(x + wide * 0.55 + u * 0.018, up + u * thick * 0.3, u * 0.012, u * thick * 0.4);
      });
      const [lx, ly] = [x + wide * 0.24, y];
      const s = u * 0.0011;
      ctx.strokeStyle = '#3a2638';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(lx, ly - 82 * s, 22 * s, Math.PI, TAU);
      ctx.stroke();
      shape(ctx, [[lx - 26 * s, ly], [lx - 26 * s, ly - 10 * s], [lx + 26 * s, ly - 10 * s], [lx + 26 * s, ly]], '#4a2f3c');
      shape(ctx, [[lx - 20 * s, ly - 10 * s], [lx - 23 * s, ly - 40 * s], [lx - 14 * s, ly - 64 * s], [lx + 14 * s, ly - 64 * s], [lx + 23 * s, ly - 40 * s], [lx + 20 * s, ly - 10 * s]], 'rgb(255 214 140 / 0.75)');
      shape(ctx, [[lx - 20 * s, ly - 64 * s], [lx - 8 * s, ly - 82 * s], [lx + 8 * s, ly - 82 * s], [lx + 20 * s, ly - 64 * s]], '#4a2f3c');
      shape(ctx, [[lx - 7 * s, ly - 16 * s], [lx - 9 * s, ly - 28 * s], [lx, ly - 52 * s], [lx + 9 * s, ly - 28 * s], [lx + 7 * s, ly - 16 * s]], '#fff8dc');
      glow(ctx, lx, ly - 32 * s, u * 0.42, '255 170 90', 0.75);
      glow(ctx, lx, ly - 32 * s, u * 0.1, '255 232 170', 1);
      grain(ctx, rng, w, h, 0.03);
    } },
  ],
};

export const REEF = { glow: GLOW, graves: GRAVES, parting: PARTING, wake: WAKE, lamproom: LAMPROOM };
