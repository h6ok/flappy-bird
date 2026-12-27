/** Brushes for the living things of the story pictures: long bodies, coral, kelp and Undertow. */
import { glow, gradient, shape } from './paint.js';

const TAU = Math.PI * 2;

/** Points along a smooth line through `knots` of [x, y, radius], with the normal at each. */
export function spine(knots, steps = 26) {
  const points = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)]];
    for (let k = 0; k < steps + (i === knots.length - 2); k++) {
      const t = k / steps;
      const at = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      points.push({ x: at(0), y: at(1), r: Math.max(0, at(2)) });
    }
  }
  return points.map((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { ...p, nx: (a.y - b.y) / long, ny: (b.x - a.x) / long };
  });
}

/** The strip of a body between two heights: -1 is one edge, 1 the other. */
export function strip(ctx, line, from, to, fill) {
  shape(ctx, [...line.map((p) => [p.x + p.nx * p.r * from, p.y + p.ny * p.r * from]), ...line.toReversed().map((p) => [p.x + p.nx * p.r * to, p.y + p.ny * p.r * to])], fill);
}

const HIDE = {
  back: ['#02060d', '#050e18', '#091925', '#0f2833'], belly: ['#7b817b', '#39464c'], patch: '#173640', scale: '#5a97a0', fin: ['#6d343d', '#300b17', '#1a0710'],
  rim: '#4f9d9c',
};

/**
 * A long scaled body, back on the side of `back` (1 or -1): shaded round and wet, with
 * a ragged crest, and `lights` along the flank, each 0..1 bright.
 */
export function body(ctx, rng, line, { back = 1, crest = 1, unit, lights = [], growth = [], lightColour = '196 32 132', tones = HIDE }) {
  // The crest stands behind.
  if (crest) {
    for (let i = 1; i < line.length - 2; i += 2) {
      const p = line[i];
      const q = line[Math.min(line.length - 1, i + 3)];
      const tall = p.r * (0.34 + 0.22 * Math.sin(i * 0.9) ** 2) * crest;
      const out = (k, d) => [k.x + k.nx * back * (k.r * 0.92 + d), k.y + k.ny * back * (k.r * 0.92 + d)];
      shape(ctx, [out(p, 0), out(p, tall * 0.8), out(q, tall), out(q, 0)], tones.fin[i % 4 === 1 ? 1 : 2]);
      const [x, y] = out(p, 0);
      const [x1, y1] = out(q, tall);
      ctx.strokeStyle = tones.fin[0];
      ctx.lineWidth = Math.max(1, unit * 0.0016);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  const bands = [[1, 0.72, tones.back[0]], [0.74, 0.34, tones.back[1]], [0.36, -0.12, tones.back[2]], [-0.1, -0.46, tones.back[3]], [-0.44, -0.76, tones.belly[0]], [-0.74, -1, tones.belly[1]]];
  for (const [a, b, colour] of bands) strip(ctx, line, a * back, b * back, colour);
  // Rows of scales, offset like tiles; patches of amber among them.
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i];
    const step = Math.hypot(line[i + 1].x - p.x, line[i + 1].y - p.y);
    for (let k = 0; k < 7; k++) {
      const at = 0.92 - (k + (i % 2) * 0.5) * 0.2;
      if (at < -0.44) continue;
      const patch = Math.sin(i * 0.31 + Math.sin(k * 1.7) * 1.3) * Math.cos(i * 0.13 - k * 0.7) > 0.38 && at < 0.8;
      ctx.globalAlpha = patch ? 0.62 + rng() * 0.3 : 0.14 + rng() * 0.2;
      ctx.fillStyle = patch ? tones.patch : rng() < 0.4 ? tones.scale : '#01040a';
      const size = Math.min(step * 0.62, p.r * 0.13);
      ctx.beginPath();
      ctx.ellipse(p.x + p.nx * p.r * at * back, p.y + p.ny * p.r * at * back, size, size * 0.8, Math.atan2(p.ny, p.nx), 0, TAU);
      ctx.fill();
    }
    // Folds of the belly.
    if (i % 3 === 0) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#33505e';
      ctx.lineWidth = Math.max(1, p.r * 0.03);
      ctx.beginPath();
      ctx.moveTo(p.x - p.nx * p.r * 0.46 * back, p.y - p.ny * p.r * 0.46 * back);
      ctx.lineTo(p.x - p.nx * p.r * 0.99 * back, p.y - p.ny * p.r * 0.99 * back);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  strip(ctx, line, 0.97 * back, 1.02 * back, 'rgb(170 175 240 / 0.55)');
  strip(ctx, line, -0.95 * back, -1.02 * back, tones.rim);
  // What has settled on its back over a hundred years.
  for (const [at, side, size, kind] of growth) {
    const p = line[Math.floor(at * (line.length - 1))];
    const [x, y] = [p.x + p.nx * p.r * side * back, p.y + p.ny * p.r * side * back];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(p.ny * back, p.nx * back) + Math.PI / 2);
    if (kind === 'coral') coral(ctx, rng, 0, 0, p.r * size, { tone: '#30343a', light: '#7f8b92', depth: 3, thick: 0.16 });
    else if (kind === 'wreck') wreckage(ctx, p.r * size);
    else boulders(ctx, rng, 0, 0, p.r * size, { tone: '#3d4348', light: '#8b979d', dark: '#0b1016', count: 5 });
    ctx.restore();
  }
  lights.forEach((strength, i) => {
    const p = line[Math.floor(((i + 0.7) / lights.length) * (line.length - 1))];
    const x = p.x + p.nx * p.r * 0.12 * back;
    const y = p.y + p.ny * p.r * 0.12 * back;
    organ(ctx, rng, x, y, p.r * 0.2, 0.75);
    glow(ctx, x, y, p.r * 0.75, lightColour, strength);
  });
}

/** One of its lights gone quiet: a lump of deep magenta under dark veins. */
function organ(ctx, rng, x, y, r, slim) {
  const edge = Array.from({ length: 11 }, (_, i) => {
    const long = r * (0.78 + rng() * 0.42);
    return [x + Math.cos((i / 11) * TAU) * long * slim, y + Math.sin((i / 11) * TAU) * long * 1.25];
  });
  smooth(ctx, edge, 1);
  ctx.fillStyle = gradient(ctx, 0, y - r * 1.2, 0, y + r * 1.2, [[0, '#7c1650'], [0.4, '#4c0a33'], [1, '#1c0313']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#14020d';
  for (let i = 0; i < 7; i++) {
    const [a, b] = [x + (rng() - 0.5) * r * 1.6, y - r * 1.2];
    ctx.lineWidth = r * (0.05 + rng() * 0.12);
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.bezierCurveTo(a + (rng() - 0.5) * r * 1.6, y - r * 0.5, a + (rng() - 0.5) * r * 1.8, y + r * 0.3, x + (rng() - 0.5) * r * 1.6, y + r * 1.3);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgb(255 170 220 / 0.4)';
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.1, y - r * 0.55, r * 0.42 * slim, r * 0.3, -0.3, Math.PI * 1.05, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
}

/** What is left of a ship it once swam through: a spar and a piece of a deck house, grown into the skin. */
function wreckage(ctx, s) {
  shape(ctx, [[-0.5 * s, 0.1 * s], [-0.42 * s, -0.72 * s], [0.2 * s, -0.84 * s], [0.3 * s, 0.1 * s]], '#1b252c');
  shape(ctx, [[-0.42 * s, -0.72 * s], [0.2 * s, -0.84 * s], [0.2 * s, -0.77 * s], [-0.42 * s, -0.65 * s]], '#7f8d95');
  for (const [x, y] of [[-0.3, -0.52], [-0.02, -0.57], [-0.27, -0.24]]) shape(ctx, [[x * s, y * s], [(x + 0.15) * s, (y - 0.03) * s], [(x + 0.16) * s, (y + 0.15) * s], [(x + 0.01) * s, (y + 0.17) * s]], '#04080e');
  shape(ctx, [[-0.1 * s, 0.1 * s], [0.92 * s, -1.42 * s], [1.0 * s, -1.38 * s], [0.06 * s, 0.1 * s]], '#39352f');
  shape(ctx, [[0.42 * s, -0.86 * s], [0.92 * s, -0.62 * s], [0.9 * s, -0.56 * s], [0.4 * s, -0.79 * s]], '#544d42');
}

/** Branching coral, or the antlers of an old serpent. `sway` leans it. */
export function coral(ctx, rng, x, y, size, { tone, light, angle = -Math.PI / 2, depth = 5, thick = 0.13, spread = 0.55 }) {
  const grow = (px, py, a, long, wide, left) => {
    const ex = px + Math.cos(a) * long;
    const ey = py + Math.sin(a) * long;
    const bend = (rng() - 0.5) * long * 0.4;
    const [mx, my] = [(px + ex) / 2 - Math.sin(a) * bend, (py + ey) / 2 + Math.cos(a) * bend];
    for (const [colour, width, shift] of [[tone, wide, 0], [light, wide * 0.32, -wide * 0.2]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(0.7, width);
      ctx.beginPath();
      ctx.moveTo(px + shift, py);
      ctx.quadraticCurveTo(mx + shift, my, ex + shift, ey);
      ctx.stroke();
    }
    if (left) {
      const forks = rng() < 0.35 ? 3 : 2;
      for (let i = 0; i < forks; i++) grow(ex, ey, a + (i - (forks - 1) / 2) * spread * (1.1 + rng() * 0.6) + (rng() - 0.5) * 0.25, long * (0.62 + rng() * 0.25), wide * 0.68, left - 1);
    } else {
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(0.8, wide * 0.62), 0, TAU);
      ctx.fill();
    }
  };
  ctx.save();
  ctx.lineCap = 'round';
  grow(x, y, angle, size * 0.3, size * thick, depth);
  ctx.restore();
}

/** Round heads of coral in a heap, lit from the upper left. */
export function boulders(ctx, rng, x, y, size, { tone, light, dark, count = 7 }) {
  for (let i = 0; i < count; i++) {
    const r = size * (0.16 + rng() * 0.2) * (1 - (i / count) * 0.4);
    const px = x + (rng() - 0.5) * size * 1.3;
    const py = y - r * 0.5 + (i / count) * size * 0.12;
    ctx.fillStyle = gradient(ctx, 0, py - r, 0, py + r, [[0, tone], [1, dark]]);
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.82, 0, Math.PI, TAU);
    ctx.ellipse(px, py, r, r * 0.3, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = light;
    ctx.lineWidth = Math.max(0.7, size * 0.008);
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = 0.75 - k * 0.16;
      ctx.beginPath();
      ctx.ellipse(px, py, r * (0.96 - k * 0.24), r * (0.78 - k * 0.17), 0, Math.PI * 1.05, Math.PI * (1.72 - k * 0.06));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/** A ribbon of kelp with leaves and small floats of light. */
export function kelp(ctx, rng, x, y, tall, { tone, light, wide = 0.03, lights = '120 255 210' }) {
  const lean = (rng() - 0.5) * 0.3;
  const phase = rng() * TAU;
  const at = (t) => [x + (Math.sin(t * 5 + phase) * 0.05 + lean * t * t) * tall, y - t * tall];
  for (let i = 0; i < 44; i++) {
    const t = i / 44;
    const [px, py] = at(t);
    const side = i % 2 ? 1 : -1;
    const long = tall * (0.12 - t * 0.07) * (0.7 + rng() * 0.6);
    const droop = -0.75 + rng() * 0.5;
    ctx.fillStyle = rng() < 0.35 ? light : tone;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + side * long * 0.4, py + long * (droop - 0.12), px + side * long, py + long * droop * 0.5);
    ctx.quadraticCurveTo(px + side * long * 0.45, py + long * (droop + 0.3), px, py);
    ctx.fill();
  }
  ctx.strokeStyle = tone;
  ctx.lineWidth = tall * wide * 0.4;
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) ctx.lineTo(...at(i / 26));
  ctx.stroke();
  for (let i = 0; i < 5; i++) glow(ctx, ...at(0.2 + i * 0.17), tall * 0.05, lights, 0.8);
}

/** A closed line through the middles between `points`, which it only leans towards. */
export function smooth(ctx, points, s) {
  ctx.beginPath();
  points.forEach(([a, b], i) => {
    const [c, d] = points[(i + 1) % points.length];
    if (!i) ctx.moveTo(((points.at(-1)[0] + a) / 2) * s, ((points.at(-1)[1] + b) / 2) * s);
    ctx.quadraticCurveTo(a * s, b * s, ((a + c) / 2) * s, ((b + d) / 2) * s);
  });
  ctx.closePath();
}

const SKULL = [[-133, 9], [-135, 0], [-127, -8], [-114, -13], [-99, -9], [-82, -12], [-62, -14], [-46, -19], [-36, -29], [-20, -36], [-4, -37], [8, -33], [20, -43], [40, -42], [58, -36], [72, -18], [68, 20], [50, 35], [28, 36], [6, 23], [-20, 16], [-50, 13], [-80, 11], [-102, 15], [-122, 16]];
const JAW = [[-124, 31], [-100, 27], [-70, 28], [-30, 31], [6, 35], [40, 28], [66, 26], [62, 52], [32, 63], [0, 59], [-40, 50], [-80, 45], [-112, 45], [-127, 39]];

/**
 * The head of Undertow seen from the side, looking left; `s` is a hundredth of
 * its size. It lies in wait: the jaws ajar, the frill folded, its light gone quiet.
 */
export function undertowHead(ctx, rng, x, y, s, turn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (points, colour, wide) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(0.6, wide * s);
    ctx.beginPath();
    ctx.moveTo(points[0][0] * s, points[0][1] * s);
    if (points.length === 3) ctx.quadraticCurveTo(points[1][0] * s, points[1][1] * s, points[2][0] * s, points[2][1] * s);
    else for (const [a, b] of points.slice(1)) ctx.lineTo(a * s, b * s);
    ctx.stroke();
  };

  // The frill lies back along the neck: bare spines with torn skin between them.
  const frill = (cx, cy, from, to, count, reach, skin) => {
    const spines = Array.from({ length: count }, (_, i) => {
      const a = from + ((to - from) * i) / (count - 1);
      return { a, long: reach * (0.72 + 0.28 * Math.sin((i / (count - 1)) * Math.PI) + (rng() - 0.5) * 0.16) };
    });
    const at = ({ a, long }, k) => [(cx + Math.cos(a) * long * k) * s, (cy + Math.sin(a) * long * k) * s];
    for (let i = 1; i < count; i++) {
      const [p, q] = [spines[i - 1], spines[i]];
      const mid = { a: (p.a + q.a) / 2, long: (p.long + q.long) / 2 };
      const near = (o, side) => ({ a: o.a + side * (q.a - p.a) * 0.24, long: o.long });
      shape(ctx, [[cx * s, cy * s], at(p, 0.9), at(near(p, 1), 0.62 + rng() * 0.12), at(near(mid, -0.3), 0.7 + rng() * 0.1), at(mid, 0.46 + rng() * 0.12), at(near(q, -1), 0.6 + rng() * 0.16), at(q, 0.88)], gradient(ctx, cx * s, 0, (cx + reach * 0.8) * s, 0, skin));
      if (rng() < 0.6) { // a hole
        const k = 0.36 + rng() * 0.12;
        shape(ctx, [at(near(mid, -0.4), k), at(mid, k + 0.09), at(near(mid, 0.5), k + 0.02), at(mid, k - 0.05)], '#05070f');
      }
    }
    for (const o of spines) {
      const [[ax, ay], [bx, by]] = [at(o, 0.1), at(o, 1.08)];
      const wide = 2 * s;
      const [nx, ny] = [-Math.sin(o.a) * wide, Math.cos(o.a) * wide];
      shape(ctx, [[ax + nx, ay + ny], [bx, by], [ax - nx, ay - ny]], '#2c0d18');
      line([at(o, 0.55), at(o, 1.08)].map(([a, b]) => [a / s, b / s]), '#a59c92', 0.9);
    }
  };
  frill(46, -14, -1.25, -0.1, 6, 92, [[0, '#14060f'], [0.6, '#2a0b18'], [1, '#350e1a']]);

  // The rod on its brow, its lamp nearly out, and two horns grown over with lime.
  line([[-26, -34], [-66, -74], [-106, -40]], '#0b1822', 3);
  line([[-27, -35], [-67, -75], [-106, -41]], 'rgb(140 165 215 / 0.55)', 0.7);
  shape(ctx, [[-106, -44], [-102, -36], [-107, -24], [-111, -36]].map(([a, b]) => [a * s, b * s]), '#a9b8b4');
  glow(ctx, -107 * s, -34 * s, 18 * s, '190 225 190', 0.45);
  for (const [a, b, long, angle] of [[22, -38, 46, -0.62], [40, -38, 58, -0.42]]) coral(ctx, rng, a * s, b * s, long * s, { tone: '#1a1e25', light: '#4d5762', angle, depth: 3, thick: 0.2, spread: 0.36 });

  // The far side of the mouth: dark, with a last ember of its light in the throat.
  shape(ctx, [[-126, 8], [-60, 10], [0, 18], [44, 30], [20, 44], [-40, 38], [-120, 36]].map(([a, b]) => [a * s, b * s]), '#0b0309');
  glow(ctx, 14 * s, 29 * s, 26 * s, '168 22 104', 0.75, 0.5);

  const tooth = (a, b, long, lean, far) => {
    const wide = 1.5 + Math.abs(long) * 0.055;
    shape(ctx, [[a - wide, b], [a + wide, b], [a + lean, b + long]].map(([c, d]) => [c * s, d * s]), gradient(ctx, 0, b * s, 0, (b + long) * s, far ? [[0, '#2b2a2c'], [1, '#5f5d58']] : [[0, '#57534c'], [0.35, '#a9a392'], [1, '#e4dfcd']]));
  };
  const upper = (a) => (a < -100 ? 14 : 11 + Math.max(0, a + 80) * 0.075 + Math.max(0, a + 14) * 0.2);
  const lower = (a) => 29 + Math.max(0, a + 70) * 0.05;
  const row = (far) => {
    for (let a = -126; a < 16; a += 4.6 + rng() * 3.8) {
      const size = 0.55 + 0.45 * Math.abs(Math.sin(a * 0.055 + 1.2));
      tooth(a, upper(a) - 1.5, (11 + rng() * 17) * size, -3 + rng() * 5, far);
      if (a < 4) tooth(a + 2.6, lower(a) + 3, -(9 + rng() * 15) * size, -3 + rng() * 6, far);
    }
  };
  row(true);

  smooth(ctx, JAW, s);
  ctx.fillStyle = gradient(ctx, 0, 26 * s, 0, 62 * s, [[0, '#0a1820'], [0.4, '#48565a'], [0.72, '#8a918a'], [1, '#273a40']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 90; i++) {
    const [a, b] = [-126 + rng() * 190, 28 + rng() * 34];
    ctx.globalAlpha = 0.16 + rng() * 0.3;
    line([[a, b], [a + 6, b + 2 + rng() * 2], [a + 9 + rng() * 14, b + 2 + rng() * 3]], rng() < 0.7 ? '#06121a' : '#b7c2ba', 0.6 + rng() * 1.3);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  row(false);

  smooth(ctx, SKULL, s);
  ctx.fillStyle = gradient(ctx, 0, -43 * s, 0, 34 * s, [[0, '#0b1826'], [0.3, '#050d17'], [0.7, '#07141d'], [1, '#133039']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Wet, knotted hide: every knot is a dark lump with a thin light on top.
  for (let i = 0; i < 150; i++) {
    const a = -130 + rng() * 200;
    const top = a < -46 ? -12 : -38;
    const b = top + rng() ** 1.3 * (30 - top);
    const wide = (3 + rng() * 7) * (a < -60 ? 0.75 : 1);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = rng() < 0.6 ? '#02060c' : '#0d222d';
    ctx.beginPath();
    ctx.ellipse(a * s, b * s, wide * s, wide * 0.48 * s, 0.12 + rng() * 0.3, 0, TAU);
    ctx.fill();
    const lit = 1 - (b - top) / (34 - top);
    ctx.globalAlpha = 0.1 + 0.5 * lit * lit * rng();
    ctx.strokeStyle = lit > 0.45 ? '#a6b9e6' : '#4f8f94';
    ctx.lineWidth = Math.max(0.5, (0.5 + rng() * 0.7) * s);
    ctx.beginPath();
    ctx.ellipse(a * s, b * s, wide * 0.86 * s, wide * 0.38 * s, 0.2, Math.PI * 1.1, Math.PI * (1.45 + rng() * 0.4));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = gradient(ctx, 0, 8 * s, 0, 30 * s, [[0, 'rgb(34 96 104 / 0)'], [1, 'rgb(52 128 132 / 0.35)']]);
  ctx.fillRect(-140 * s, 0, 220 * s, 50 * s);
  ctx.restore();
  // Gums, and the nostril.
  ctx.globalAlpha = 0.85;
  line([[-128, 13.5], [-100, 13.5], [-78, 11], [-40, 14.5], [-12, 17], [10, 24], [30, 35]], '#2d0a17', 2.6);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#010308';
  ctx.beginPath();
  ctx.ellipse(-119 * s, -5 * s, 5 * s, 1.7 * s, -0.35, 0, TAU);
  ctx.fill();

  // Eyes deep under the brow: a wet lid leaves only a slit, lit from within.
  const eye = (cx, cy, r) => {
    const q = ([a, b]) => [(cx + a * r) * s, (cy + b * r) * s];
    ctx.fillStyle = '#010308';
    ctx.beginPath();
    ctx.ellipse(cx * s, cy * s, r * 1.7 * s, r * 1.05 * s, 0.14, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...q([-1.25, 0.34]));
    ctx.quadraticCurveTo(...q([-0.3, 0.02]), ...q([1.2, -0.28]));
    ctx.quadraticCurveTo(...q([0.5, 0.86]), ...q([-1.25, 0.34]));
    ctx.clip();
    const iris = ctx.createRadialGradient(...q([-0.1, 0.22]), 0, ...q([-0.1, 0.22]), r * 1.2 * s);
    for (const [at, colour] of [[0, '#fbffc2'], [0.3, '#d8ee58'], [0.7, '#7d9a24'], [1, '#26350f']]) iris.addColorStop(at, colour);
    ctx.fillStyle = iris;
    ctx.fillRect((cx - r * 2) * s, (cy - r * 2) * s, r * 4 * s, r * 4 * s);
    ctx.fillStyle = '#04070a';
    ctx.beginPath();
    ctx.ellipse(...q([-0.12, 0.22]), r * 0.1 * s, r * 0.7 * s, 0.06, 0, TAU);
    ctx.fill();
    ctx.restore();
    // The lid's wet edge, and the bag below.
    line([[-1.3, 0.3], [-0.3, -0.04], [1.25, -0.34]].map(([a, b]) => [cx + a * r, cy + b * r]), '#0a1a24', r * 0.22);
    line([[-1.3, 0.2], [-0.3, -0.16], [1.25, -0.46]].map(([a, b]) => [cx + a * r, cy + b * r]), 'rgb(166 185 230 / 0.6)', r * 0.06);
    line([[-1.2, 0.56], [0.2, 1.12], [1.2, 0.1]].map(([a, b]) => [cx + a * r, cy + b * r]), 'rgb(90 150 150 / 0.4)', r * 0.07);
    glow(ctx, ...q([-0.1, 0.2]), r * 3.2 * s, '196 230 80', 0.42);
  };
  eye(-4, -15, 10.5);
  eye(-41, -8, 5);
  // The brow hangs over them.
  const brow = [[-52, -20], [-34, -29], [-14, -34], [10, -33], [28, -40], [34, -34], [22, -26], [2, -24], [-18, -19], [-38, -15]];
  smooth(ctx, brow, s);
  ctx.fillStyle = gradient(ctx, 0, -40 * s, 0, -15 * s, [[0, '#142536'], [0.5, '#050c15'], [1, '#010308']]);
  ctx.fill();

  // The sky on its wet back, brightest on the knots; the water's light from below.
  line([[-132, -4], [-126, -8], [-113, -12], [-99, -9.5], [-82, -11.5], [-62, -14], [-47, -19], [-37, -28], [-20, -35], [-4, -36], [8, -33.5], [20, -41], [40, -41], [57, -35]], 'rgb(160 174 240 / 0.7)', 0.9);
  for (const [a, b, c, d] of [[-126, -7, -112, -11], [-80, -10, -64, -12.5], [-45, -18, -37, -26], [-18, -33, -5, -34.5], [22, -40, 40, -39.5]]) line([[a, b], [(a + c) / 2, (b + d) / 2 - 1.6], [c, d]], 'rgb(212 222 255 / 0.75)', 1.1);
  line([[-122, 41], [-60, 47], [20, 61]], 'rgb(110 220 214 / 0.55)', 1.2);

  // The gill behind the jaw, dark now, and the near side of the frill.
  frill(50, 4, -0.28, 0.92, 8, 108, [[0, '#14050d'], [0.5, '#2e0a17'], [1, '#3c101c']]);
  organ(ctx, rng, 53 * s, 4 * s, 14 * s, 0.9);

  // Feelers with a pale leaf at the tip, hanging still.
  for (const [ax, ay, bx, by, cx, cy] of [[-112, 40, -134, 66, -120, 90], [-66, 46, -80, 78, -56, 98]]) {
    line([[ax, ay], [bx, by], [cx, cy]], '#050c15', 2.6);
    line([[ax, ay], [bx, by], [cx, cy]], 'rgb(110 200 200 / 0.4)', 0.6);
    shape(ctx, [[cx, cy - 3], [cx + 3.5, cy + 6], [cx + 1, cy + 17], [cx - 2.5, cy + 6]].map(([a, b]) => [a * s, b * s]), '#9fb0ac');
  }
  ctx.restore();
}
