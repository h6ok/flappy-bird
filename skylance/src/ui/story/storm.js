/** Brushes for the storm of the story pictures: towers of cloud, and what flies between them. */
import { smooth, spine, strip } from './creature.js';
import { glow, gradient, shape } from './paint.js';

const TAU = Math.PI * 2;

/**
 * One row of cloud: its heaps make one shape, lit in two steps on the side of
 * the sun, which sinks into shade below so that the next row stands out.
 */
function row(ctx, rng, list, { light, mid, shade, sun: [sx, sy] }) {
  // Small heaps sit on the shoulders of the large ones.
  const all = list.flatMap((heap) => [heap, ...Array.from({ length: 3 }, () => {
    const a = -Math.PI * (0.06 + rng() * 0.88);
    const r = heap.r * (0.24 + rng() * 0.22);
    return { x: heap.x + Math.cos(a) * heap.r * 0.92, y: heap.y + Math.sin(a) * heap.r * 0.92, r };
  })]);
  const union = (shift, size) => {
    const path = new Path2D();
    for (const { x, y, r } of all) {
      path.moveTo(x + sx * r * shift + r * size, y + sy * r * shift);
      path.arc(x + sx * r * shift, y + sy * r * shift, r * size, 0, TAU);
    }
    return path;
  };
  const top = Math.min(...all.map(({ y, r }) => y - r));
  const foot = Math.max(...list.map(({ y, r }) => y + r));
  const [left, right] = [Math.min(...all.map(({ x, r }) => x - r)), Math.max(...all.map(({ x, r }) => x + r))];
  const fall = (colour, strengths) => {
    const g = ctx.createLinearGradient(0, top, 0, foot);
    strengths.forEach(([at, alpha]) => g.addColorStop(at, `${colour}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`));
    return g;
  };
  ctx.save();
  ctx.clip(union(0, 1));
  ctx.fillStyle = shade;
  ctx.fillRect(left, top, right - left, foot - top);
  ctx.fillStyle = fall(mid, [[0, 1], [0.5, 0.72], [0.95, 0]]);
  ctx.fillRect(left, top, right - left, foot - top);
  ctx.fillStyle = fall(light, [[0, 0.42], [0.45, 0.3], [0.8, 0]]);
  ctx.fill(union(0.14, 0.92));
  ctx.fillStyle = fall(light, [[0, 0.85], [0.35, 0.55], [0.7, 0]]);
  ctx.fill(union(0.34, 0.7));
  ctx.restore();
}

/** A tower of cloud on `foot`, `wide` at its base. It narrows and leans on the way up, with a heavy head. */
export function tower(ctx, rng, x, foot, wide, tall, tones, lean = 0) {
  const rows = Math.ceil(tall / (wide * 0.17));
  for (let k = rows; k >= 0; k--) {
    const up = k / rows;
    const half = wide * (0.5 - 0.3 * up + 0.13 * Math.sin(up * 9 + x) * up + (up > 0.7 ? 0.2 * Math.sin((up - 0.7) / 0.3 * Math.PI) : 0));
    const count = 2 + Math.round((half / wide) * 7);
    const list = Array.from({ length: count }, (_, i) => {
      const at = ((i + 0.15 + rng() * 0.7) / count) * 2 - 1;
      const r = wide * (0.08 + rng() ** 2 * 0.13) * (1.2 - Math.abs(at) * 0.4);
      return { x: x + lean * up * tall + at * half, y: foot - up * tall + Math.abs(at) * r * 1.1 + rng() * r * 0.7, r };
    });
    row(ctx, rng, list, tones);
  }
}

/** A bank of cloud across the picture; its upper edge follows `edge(x)` 0..1 of `w`. `solid`: nothing shows below it. */
export function bank(ctx, rng, w, h, edge, size, tones, { from = -0.05, to = 1.05, deep = 3, solid = true } = {}) {
  if (solid) {
    ctx.fillStyle = tones.shade;
    ctx.beginPath();
    ctx.moveTo(from * w, h + 4);
    for (let at = from; at <= to; at += 0.02) ctx.lineTo(at * w, edge(at) + size * (deep * 0.9));
    ctx.lineTo(to * w, h + 4);
    ctx.fill();
  }
  for (let k = 0; k < deep; k++) {
    const step = (size * 0.8) / w;
    const list = [];
    for (let at = from; at < to; at += step * (0.6 + rng() * 0.8)) list.push({ x: at * w, y: edge(at) + size * (0.6 + k * 0.95 + rng() * 0.45), r: size * (0.45 + rng() ** 1.6 * 0.75) });
    row(ctx, rng, list, tones);
  }
}

/** Forked lightning from one point to another, with its glow. */
export function lightning(ctx, rng, [x0, y0], [x1, y1], wide, { colour = '#f3ecff', halo = '176 150 255', forks = 4, rough = 0.16 } = {}) {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const line = (ax, ay, bx, by, thick, left) => {
    const count = 9;
    const points = Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count;
      const off = i && i < count ? (rng() - 0.5) * long * rough * (left < forks ? 0.7 : 1) : 0;
      return [ax + (bx - ax) * t + off, ay + (by - ay) * t + off * 0.25];
    });
    for (const [width, tone] of [[thick * 7, `rgb(${halo} / 0.16)`], [thick * 3, `rgb(${halo} / 0.4)`], [thick, colour]]) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
    }
    return points;
  };
  const main = line(x0, y0, x1, y1, wide, forks);
  for (let i = 0; i < forks; i++) {
    const [x, y] = main[2 + Math.floor(rng() * 6)];
    const side = rng() < 0.5 ? -1 : 1;
    line(x, y, x + side * long * (0.1 + rng() * 0.2), y + long * (0.1 + rng() * 0.16), wide * 0.45, 0);
  }
}

const RAY = {
  body: [[0, -46], [13, -42], [24, -31], [52, -22], [86, -3], [120, 26], [96, 22], [62, 27], [30, 42], [9, 56], [0, 58]],
  lobe: [[10, -44], [19, -62], [25, -60], [23, -42], [18, -36]],
};
/** A ray from below: broad wings, two horns at its mouth, a whip behind. `flat` 0..1 is how much we see of it, `s` a hundredth of half its span. */
export function ray(ctx, rng, x, y, s, { angle = 0, flat = 0.8, flap = 0, tones = ['#8b93b8', '#3a3f66', '#15172f'], rim = '#fff0cf', spots = '206 216 255' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, flat);
  strip(ctx, spine([[0, 50 * s, 4.4 * s], [-7 * s, 105 * s, 2.6 * s], [5 * s, 160 * s, 1.4 * s], [-4 * s, 226 * s, 0.3 * s]], 12), -1, 1, tones[1]);
  const lift = (a) => -flap * 26 * (Math.abs(a) / 100) ** 1.6;
  ctx.fillStyle = tones[2];
  for (const side of [-1, 1]) {
    smooth(ctx, RAY.lobe.map(([a, b]) => [a * side, b]), s);
    ctx.fill();
  }
  const outline = [...RAY.body.map(([a, b]) => [a, b + lift(a)]), ...RAY.body.slice(1, -1).toReversed().map(([a, b]) => [-a, b + lift(a)])];
  smooth(ctx, outline, s);
  const g = ctx.createRadialGradient(-26 * s, -20 * s, 4 * s, 0, 0, 118 * s);
  tones.forEach((tone, i) => g.addColorStop(i / 2, tone));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Ribs of the wings, gills, and pale freckles.
  ctx.strokeStyle = tones[2];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = (2.2 - i * 0.12) * s;
      ctx.beginPath();
      ctx.moveTo(side * 9 * s, (-26 + i * 7) * s);
      ctx.quadraticCurveTo(side * 46 * s, (-24 + i * 7.5 + lift(46)) * s, side * 118 * s, (4 + i * 5 + lift(118)) * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.7 * s;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 8 * s, (-20 + i * 6) * s);
      ctx.lineTo(side * 21 * s, (-17 + i * 5.4) * s);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 70; i++) {
    const a = (rng() * 2 - 1) * 108;
    ctx.globalAlpha = 0.2 + rng() * 0.6;
    ctx.fillStyle = `rgb(${spots})`;
    ctx.beginPath();
    ctx.arc(a * s, (-24 + rng() * 60 + lift(a)) * s, (0.5 + rng() ** 3 * 2.8) * s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // Light on the leading edge.
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    RAY.body.slice(2, 6).forEach(([a, b], i, all) => (i ? ctx.quadraticCurveTo(all[i - 1][0] * side * s * 1.02, (all[i - 1][1] + lift(all[i - 1][0]) - 0.6) * s, ((a + all[i - 1][0]) / 2) * side * s, ((b + lift(a) + all[i - 1][1] + lift(all[i - 1][0])) / 2) * s) : ctx.moveTo(a * side * s, (b + lift(a)) * s)));
    ctx.lineTo(118 * side * s, (25 + lift(120)) * s);
    ctx.globalAlpha = side < 0 ? 0.95 : 0.5;
    ctx.stroke();
  }
  ctx.restore();
}

/** A shrike with its wings anywhere in a beat; `s` is half its span. */
export function shrike(ctx, x, y, s, angle, flap, tone = '#14152b', rim = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (const side of [-1, 1]) {
    const tip = [side * s, (0.1 - flap * 0.75) * s];
    const elbow = [side * s * 0.45, (-0.12 - flap * 0.42) * s];
    // Long feathers, ragged behind.
    const edge = Array.from({ length: 6 }, (_, i) => {
      const t = 1 - i / 6;
      return [[side * s * t, tip[1] * t ** 1.3 + (0.2 + 0.14 * (1 - t)) * s], [side * s * (t - 0.05), tip[1] * t ** 1.3 + 0.06 * s]];
    }).flat();
    shape(ctx, [[0, -0.12 * s], elbow, tip, ...edge, [0, 0.16 * s]], tone);
    if (rim) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(0.7, s * 0.035);
      ctx.beginPath();
      ctx.moveTo(side * 0.06 * s, -0.12 * s);
      ctx.lineTo(...elbow);
      ctx.lineTo(...tip);
      ctx.stroke();
    }
  }
  shape(ctx, [[-0.1 * s, -0.2 * s], [0, -0.32 * s], [0.13 * s, -0.5 * s], [0.12 * s, -0.24 * s], [0.09 * s, 0.2 * s], [0.13 * s, 0.52 * s], [-0.13 * s, 0.52 * s], [-0.09 * s, 0.2 * s]], tone);
  ctx.restore();
}

/** An eel of the storm along `knots`, its head at the first. */
export function eel(ctx, rng, knots, { tones = ['#0e1022', '#252944', '#565c80'], rim = '#ffe9c4', eye = '#f4f6ff' } = {}) {
  const line = spine(knots, 22);
  for (let i = 2; i < line.length - 4; i += 2) { // a torn fin along its back
    const [p, q] = [line[i], line[i + 3]];
    shape(ctx, [[p.x + p.nx * p.r, p.y + p.ny * p.r], [q.x + q.nx * q.r * 1.9, q.y + q.ny * q.r * 1.9], [q.x + q.nx * q.r, q.y + q.ny * q.r]], i % 4 ? '#5b2740' : '#3a1730');
  }
  strip(ctx, line, 1, 0.2, tones[0]);
  strip(ctx, line, 0.26, -0.5, tones[1]);
  strip(ctx, line, -0.44, -1, tones[2]);
  for (let i = 3; i < line.length; i += 5) { // pale bars on the flank
    const p = line[i];
    ctx.strokeStyle = `rgb(214 222 255 / ${0.3 + rng() * 0.4})`;
    ctx.lineWidth = Math.max(0.6, p.r * 0.14);
    ctx.beginPath();
    ctx.moveTo(p.x + p.nx * p.r * 0.1, p.y + p.ny * p.r * 0.1);
    ctx.lineTo(p.x - p.nx * p.r * 0.55, p.y - p.ny * p.r * 0.55);
    ctx.stroke();
  }
  strip(ctx, line, -0.94, -1.04, rim);
  const [head, next] = line;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(Math.atan2(head.y - next.y, head.x - next.x));
  const s = head.r / 10;
  smooth(ctx, [[-14, -10], [0, -13], [16, -11], [34, -5], [33, -1], [10, 1], [-14, 4]], s); // skull, looking along x
  ctx.fillStyle = gradient(ctx, 0, -12 * s, 0, 5 * s, [[0, tones[1]], [1, tones[0]]]);
  ctx.fill();
  smooth(ctx, [[-14, 2], [6, 5], [28, 9], [27, 12], [8, 13], [-14, 11]], s);
  ctx.fillStyle = tones[2];
  ctx.fill();
  for (let i = 0; i < 9; i++) shape(ctx, [[(4 + i * 3) * s, -1.5 * s], [(6 + i * 3) * s, -1.5 * s], [(5.4 + i * 3) * s, (4 + (i % 3) * 1.6) * s]], '#eef0f6');
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(9 * s, -6 * s, 2.7 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#080812';
  ctx.fillRect(8.5 * s, -8.4 * s, 1.1 * s, 4.8 * s);
  ctx.restore();
}

/** A lantern: a small bell with a light in it, threads below. */
export function lantern(ctx, rng, x, y, s, colour = '196 178 255') {
  glow(ctx, x, y, s * 3, colour, 0.5);
  ctx.strokeStyle = `rgb(${colour} / 0.55)`;
  ctx.lineWidth = Math.max(0.6, s * 0.07);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * s * 0.32, y + s * 0.4);
    ctx.quadraticCurveTo(x + i * s * 0.3 + (rng() - 0.5) * s, y + s * 1.4, x + i * s * 0.36 + (rng() - 0.5) * s, y + s * (2 + rng()));
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x, y);
  smooth(ctx, [[-10, 5], [-10, -5], [0, -12], [10, -5], [10, 5], [5, 3], [0, 6], [-5, 3]], s / 10);
  ctx.fillStyle = gradient(ctx, -s, -s, s, s, [[0, '#d8ccff'], [0.5, '#7a68b4'], [1, '#3b2f6a']]);
  ctx.fill();
  ctx.restore();
}

/** One arm of Nimbus: a thick rope of beads along `knots`. */
export function arm(ctx, rng, knots, { tones = ['#2c1f4c', '#57447f', '#a18fcb'], bead = 0.9 } = {}) {
  const line = spine(knots, 20);
  strip(ctx, line, -1, 1, tones[0]);
  strip(ctx, line, -1, 0.35, tones[1]);
  strip(ctx, line, -0.95, -0.45, tones[2]);
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const p = line[i];
    gone += Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y);
    if (gone < p.r * bead) continue;
    gone = 0;
    ctx.strokeStyle = tones[0];
    ctx.lineWidth = Math.max(0.7, p.r * 0.2);
    ctx.beginPath();
    ctx.moveTo(p.x + p.nx * p.r, p.y + p.ny * p.r);
    ctx.quadraticCurveTo(p.x + p.ny * p.r * 0.4, p.y - p.nx * p.r * 0.4, p.x - p.nx * p.r, p.y - p.ny * p.r);
    ctx.stroke();
  }
}

/**
 * The bell of Nimbus, calm: `s` is a hundredth of half its width, (x, y) the middle of its rim.
 * Two great lids are closed on its brow; the heart glows through.
 */
export function bell(ctx, rng, x, y, s, { heart = '255 214 170' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  // The far side of the rim, and the dark under it.
  ctx.fillStyle = gradient(ctx, 0, -14 * s, 0, 16 * s, [[0, '#0d0a20'], [1, '#2a1f4a']]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 97 * s, 15 * s, 0, 0, TAU);
  ctx.fill();
  const scallop = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    return [(1 - 2 * t) * 102, 5 + Math.sin(t * Math.PI) * 11 + (i % 2 ? 6 : -4)];
  });
  const dome = [[-104, 2], [-107, -26], [-97, -62], [-72, -92], [-34, -108], [6, -110], [44, -102], [79, -82], [101, -52], [107, -22], [104, 2], ...scallop.slice(1, -1)];
  smooth(ctx, dome, s);
  const g = ctx.createRadialGradient(-42 * s, -76 * s, 4 * s, 0, -30 * s, 128 * s);
  for (const [at, tone] of [[0, '#cbbbe8'], [0.28, '#8e78b9'], [0.62, '#523f82'], [1, '#231742']]) g.addColorStop(at, tone);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Veins from the crown to the rim, folds between them.
  for (let i = 0; i <= 26; i++) {
    const t = i / 13 - 1;
    ctx.globalAlpha = i % 2 ? 0.22 : 0.4;
    ctx.strokeStyle = i % 2 ? '#d9ccf4' : '#1f1440';
    ctx.lineWidth = (i % 2 ? 0.8 : 1.9) * s;
    ctx.beginPath();
    ctx.moveTo(t * 10 * s, -108 * s);
    ctx.bezierCurveTo(t * 70 * s, -98 * s, t * 116 * s, -50 * s, t * 104 * s, 20 * s);
    ctx.stroke();
  }
  // Clouded skin: pale patches, and freckles of light.
  for (let i = 0; i < 90; i++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng());
    const [px, py] = [Math.cos(a) * r * 98, -42 + Math.sin(a) * r * 58];
    const pale = rng() < 0.6;
    ctx.globalAlpha = pale ? 0.08 + rng() * 0.2 : 0.4 + rng() * 0.5;
    ctx.fillStyle = pale ? '#dccff6' : '#f4ecff';
    ctx.beginPath();
    ctx.ellipse(px * s, py * s, (pale ? 3 + rng() * 8 : 0.5 + rng()) * s, (pale ? 2 + rng() * 4 : 0.5 + rng()) * s, px * 0.008, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  glow(ctx, 0, -4 * s, 62 * s, heart, 0.75, 0.8);
  ctx.restore();
  // The hem, lit from below.
  ctx.strokeStyle = 'rgb(236 224 255 / 0.8)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  scallop.forEach(([a, b], i) => {
    const [c, d] = scallop[i + 1] ?? [a, b];
    if (!i) ctx.moveTo(a * s, b * s);
    ctx.quadraticCurveTo(a * s, b * s, ((a + c) / 2) * s, ((b + d) / 2) * s);
  });
  ctx.stroke();
  for (const [cx, turn, wide] of [[-44, 0.1, 1], [38, -0.08, 0.94]]) {
    ctx.save();
    ctx.translate(cx * s, -56 * s);
    ctx.rotate(turn);
    const e = wide * s;
    const socket = ctx.createRadialGradient(0, 2 * e, 2 * e, 0, 0, 24 * e);
    socket.addColorStop(0, 'rgb(38 24 74 / 0.95)');
    socket.addColorStop(0.7, 'rgb(48 32 88 / 0.75)');
    socket.addColorStop(1, 'rgb(60 42 104 / 0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24 * e, 16 * e, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = gradient(ctx, 0, -10 * e, 0, 11 * e, [[0, '#4a3678'], [0.6, '#8671b4'], [1, '#b9a8dc']]);
    ctx.beginPath(); // the lid
    ctx.moveTo(-17 * e, 0);
    ctx.quadraticCurveTo(0, -17 * e, 17 * e, 0);
    ctx.quadraticCurveTo(0, 15 * e, -17 * e, 0);
    ctx.fill();
    ctx.strokeStyle = '#150c30';
    ctx.lineWidth = 2.4 * e;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18 * e, -0.5 * e);
    ctx.quadraticCurveTo(0, 15.5 * e, 18 * e, -0.5 * e);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
