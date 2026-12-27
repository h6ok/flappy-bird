/** Brushes for the valley: mushrooms as high as houses, vines, moths and the Velvet Queen. */
import { spine, strip } from './creature.js';
import { glow, gradient, shape } from './paint.js';

const TAU = Math.PI * 2;

/** Tones by distance: near ones are dark, far ones drown in the mist. */
export const CAPS = {
  near: { cap: '#3a1c3e', lit: '#8a4664', dark: '#0f0819', stem: '#8f8b86', stemDark: '#1e2236', gill: '#d5c49a', spot: '#b79a8e', rim: '#ffd9a0', light: '198 232 96' },
  middle: { cap: '#4f3a5c', lit: '#8f6480', dark: '#2a2342', stem: '#9aa49a', stemDark: '#3b4a5a', gill: '#d9d6a0', spot: '#a99c9c', rim: '#ffe6b4', light: '198 232 96' },
  far: { cap: '#64728a', lit: '#8f9aa0', dark: '#4c6272', stem: '#93a79c', stemDark: '#5f7a80', gill: '#c4d2a0', spot: '#aab4ac', rim: '#d4dcb0', light: '198 226 120' },
};

/** A mushroom that stands at x, y. `lean` moves its cap sideways, `sun` is the side of the light. */
export function mushroom(ctx, rng, x, y, tall, tones, { wide = tall * 0.42, lean = 0, sun = 1, shine = 0.6 } = {}) {
  const top = y - tall;
  const cx = x + lean;
  const line = spine([[x - lean * 0.12, y, wide * 0.24], [x, y - tall * 0.3, wide * 0.15], [x + lean * 0.5, y - tall * 0.66, wide * 0.13], [cx, top + wide * 0.3, wide * 0.19]], 10);
  strip(ctx, line, -1, 1, gradient(ctx, x - wide * 0.24 * sun, 0, x + wide * 0.24 * sun, 0, [[0, tones.stemDark], [0.6, tones.stem], [1, tones.rim]]));
  ctx.save();
  ctx.strokeStyle = tones.stemDark;
  ctx.lineWidth = Math.max(0.6, wide * 0.007);
  for (let i = 0; i < 9; i++) {
    const at = rng() * 1.8 - 0.9;
    ctx.globalAlpha = 0.2 + rng() * 0.3;
    ctx.beginPath();
    line.slice(Math.floor(rng() * 12)).forEach((p) => ctx.lineTo(p.x + p.nx * p.r * at, p.y));
    ctx.stroke();
  }
  ctx.restore();
  // The gills glow from within.
  const deep = wide * 0.2;
  const brim = top + wide * 0.3;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, brim, wide * 0.97, deep, 0, 0, TAU);
  ctx.fillStyle = gradient(ctx, 0, brim - deep, 0, brim + deep, [[0, tones.dark], [0.5, tones.cap], [1, tones.gill]]);
  ctx.fill();
  ctx.clip();
  glow(ctx, cx, brim + deep * 0.3, wide * 0.8, tones.light, shine, 0.3);
  ctx.strokeStyle = tones.dark;
  ctx.lineWidth = Math.max(0.6, wide * 0.009);
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * wide * 0.14, brim + Math.sin(a) * deep * 0.14);
    ctx.lineTo(cx + Math.cos(a) * wide, brim + Math.sin(a) * deep);
    ctx.stroke();
  }
  ctx.restore();
  // The cap: a dome whose brim hangs in uneven lobes.
  const count = 22;
  const brims = Array.from({ length: count + 1 }, (_, i) => {
    const a = Math.PI * (i / count);
    return [cx + Math.cos(a) * wide * (1 + (i % 2) * 0.012), brim + Math.sin(a) * deep * 0.5 + (i % 2 ? wide * (0.02 + rng() * 0.035) : 0)];
  });
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - wide, brim);
  ctx.bezierCurveTo(cx - wide * 0.98, brim - wide * 0.5, cx - wide * 0.5, top - wide * 0.16, cx, top - wide * 0.18);
  ctx.bezierCurveTo(cx + wide * 0.5, top - wide * 0.16, cx + wide * 0.98, brim - wide * 0.5, cx + wide, brim);
  brims.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  const g = ctx.createRadialGradient(cx + sun * wide * 0.42, top + wide * 0.02, wide * 0.05, cx, brim, wide * 1.15);
  g.addColorStop(0, tones.lit);
  g.addColorStop(0.45, tones.cap);
  g.addColorStop(1, tones.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // Streaks of rot from the crown to the brim, then warts.
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * rng();
    const from = 0.25 + rng() * 0.5;
    const [ux, uy] = [Math.cos(a) * wide, -Math.sin(a) * wide * 0.46];
    ctx.globalAlpha = 0.1 + rng() * 0.22;
    shape(ctx, [[cx + ux * from, brim + uy * from - wide * 0.05], [cx + ux * 1.05 - wide * 0.012, brim + uy * 0.1 + wide * 0.1], [cx + ux * 1.05 + wide * 0.02, brim + uy * 0.1 + wide * 0.1]], rng() < 0.7 ? tones.dark : tones.lit);
  }
  for (let i = 0; i < 64; i++) {
    const a = rng() * Math.PI;
    const r = Math.sqrt(rng());
    const px = cx + Math.cos(a) * wide * r;
    const py = brim - Math.sin(a) * wide * 0.46 * r;
    const size = wide * (0.008 + rng() ** 3 * 0.05) * (1.1 - r * 0.6);
    ctx.globalAlpha = 0.15 + 0.5 * Math.max(0, 0.5 + 0.5 * Math.cos(a) * sun);
    ctx.fillStyle = tones.spot;
    ctx.beginPath();
    ctx.ellipse(px, py, size, size * 0.62, Math.cos(a) * 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Threads hang from the brim, some with a drop of light.
  ctx.save();
  ctx.lineWidth = Math.max(0.6, wide * 0.006);
  for (let i = 0; i < 26; i++) {
    const at = rng() * 1.9 - 0.95;
    const px = cx + at * wide;
    const from = brim + Math.sqrt(1 - at * at) * deep * 0.7;
    const long = wide * (0.05 + rng() ** 2 * 0.5);
    ctx.globalAlpha = 0.3 + rng() * 0.4;
    ctx.strokeStyle = tones.gill;
    ctx.beginPath();
    ctx.moveTo(px, from);
    ctx.quadraticCurveTo(px + wide * 0.01, from + long * 0.6, px + (rng() - 0.5) * wide * 0.05, from + long);
    ctx.stroke();
    if (rng() < 0.4) glow(ctx, px, from + long, wide * 0.045, tones.light, shine);
  }
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = tones.rim;
  ctx.lineWidth = Math.max(0.8, wide * 0.012);
  ctx.beginPath();
  ctx.moveTo(cx, top - wide * 0.175);
  ctx.bezierCurveTo(cx + sun * wide * 0.5, top - wide * 0.155, cx + sun * wide * 0.975, brim - wide * 0.5, cx + sun * wide * 0.99, brim);
  ctx.stroke();
  ctx.restore();
}

/** Blades, ferns and small caps along a strip of ground from x0 to x1, `size` tall. */
export function undergrowth(ctx, rng, x0, x1, y, size, { tone = '#1d3a3c', light = '#6f8f62', caps = CAPS.middle, count = 60 } = {}) {
  const spots = Array.from({ length: count }, () => [x0 + rng() * (x1 - x0), y + (rng() - 0.5) * size * 0.7]).sort((a, b) => a[1] - b[1]);
  for (const [x, py] of spots) {
    const kind = rng();
    if (kind < 0.16) {
      mushroom(ctx, rng, x, py, size * (0.5 + rng() * 0.7), caps, { sun: rng() < 0.5 ? 1 : -1, shine: 0.9 });
      continue;
    }
    const lean = (rng() - 0.5) * size;
    const tall = size * (0.5 + rng() * 0.9);
    const fill = gradient(ctx, 0, py - tall, 0, py, [[0, rng() < 0.4 ? light : tone], [1, tone]]);
    if (kind < 0.6) for (let i = -2; i <= 2; i++) shape(ctx, [[x + i * size * 0.06 - size * 0.03, py], [x + i * size * 0.13 + lean * 0.4, py - tall * (1 - Math.abs(i) * 0.18)], [x + i * size * 0.06 + size * 0.03, py]], fill);
    else {
      // A frond: leaflets along a stalk that bends over.
      const line = spine([[x, py, 0], [x + lean * 0.3, py - tall * 0.7, 0], [x + lean, py - tall * 0.8, 0]], 9);
      line.forEach((p, i) => {
        const long = size * 0.26 * Math.sin(Math.PI * Math.min(1, (i + 2) / line.length) * 0.95);
        for (const side of [-1, 1]) shape(ctx, [[p.x, p.y], [p.x + p.nx * side * long + lean * 0.05, p.y + p.ny * side * long + size * 0.03], [p.x + lean * 0.03, p.y - size * 0.05]], fill);
      });
    }
  }
}

/** A hanging or climbing vine with leaves along the knots. */
export function vine(ctx, rng, knots, { tone = '#14262c', leaf = '#2c5a42', light = '#7fae62', size: most = Infinity }, leaves = 1) {
  const line = spine(knots, 14);
  strip(ctx, line, -1, 1, tone);
  line.forEach((p, i) => {
    if (i % 3 || rng() > leaves) return;
    const side = rng() < 0.5 ? -1 : 1;
    const size = Math.min(p.r, most) * (2.4 + rng() * 2.6);
    const a = Math.atan2(p.ny * side, p.nx * side) + (rng() - 0.5);
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    shape(ctx, [[p.x, p.y], [p.x + dx * size * 0.5 - dy * size * 0.36, p.y + dy * size * 0.5 + dx * size * 0.36], [p.x + dx * size * 1.2, p.y + dy * size * 1.2 + size * 0.2], [p.x + dx * size * 0.5 + dy * size * 0.36, p.y + dy * size * 0.5 - dx * size * 0.36]], rng() < 0.3 ? light : leaf);
  });
}

const WING = { root: '#4c2440', middle: '#2c1428', edge: '#6a4228', band: '#d8c3a4', rib: '#0f0714', dust: '#a5714a' };

/**
 * A wing: ribs run from `root` to an edge through `knots` ([x, y]). Pale jagged
 * bands follow the edge, which is torn by `torn` 0..1. `eyes` are [rib 0..1,
 * distance 0..1, radius, open 0..1] spots; closed ones are dark domes with a seam.
 */
export function wing(ctx, rng, [rx, ry], knots, { tones = WING, torn = 0.5, eyes = [], bow = 0.08, light = [1, -1] } = {}) {
  const edge = spine(knots.map(([x, y]) => [x, y, 0]), 16);
  const last = edge.length - 1;
  const span = Math.max(...edge.map((p) => Math.hypot(p.x - rx, p.y - ry)));
  const wear = edge.map((_, i) => 1 - (i % 2 ? 0.02 + rng() * 0.05 : 0) - (rng() < torn * 0.3 ? rng() * 0.16 * torn : 0));
  /** A point on rib i, f of the way out. */
  const on = (i, f) => {
    const p = edge[Math.max(0, Math.min(last, i))];
    const bend = Math.sin(Math.PI * f) * bow;
    return [rx + (p.x - rx) * f - (p.y - ry) * bend, ry + (p.y - ry) * f + (p.x - rx) * bend];
  };
  const outline = [on(0, 0), ...Array.from({ length: 7 }, (_, k) => on(0, (k + 1) / 8)), ...edge.map((_, i) => on(i, wear[i])), ...Array.from({ length: 7 }, (_, k) => on(last, 1 - (k + 1) / 8))];
  const g = ctx.createRadialGradient(rx, ry, span * 0.04, rx, ry, span);
  g.addColorStop(0, tones.root);
  g.addColorStop(0.45, tones.middle);
  g.addColorStop(0.8, tones.middle);
  g.addColorStop(1, tones.edge);
  shape(ctx, outline, g);
  ctx.save();
  ctx.beginPath();
  outline.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.clip();
  // Folds of velvet between the ribs: each takes the light or not.
  const step = 4;
  for (let i = 0; i < last; i += step) {
    const [a, b] = [on(i, 1.02), on(i + step, 1.02)];
    const facing = ((b[1] - a[1]) * light[0] - (b[0] - a[0]) * light[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    ctx.globalAlpha = 0.1 + 0.16 * Math.abs(facing) + (i / step % 2) * 0.1;
    shape(ctx, [[rx, ry], on(i, 0.5), a, b, on(i + step, 0.5)], facing > 0 || (i / step) % 2 ? tones.dust : '#08040c');
  }
  for (const [from, wide, tone, alpha] of [[0.9, 0.035, tones.band, 0.5], [0.76, 0.055, tones.band, 0.85], [0.68, 0.028, '#0a0510', 0.8], [0.44, 0.02, tones.band, 0.3]]) {
    ctx.globalAlpha = alpha;
    const zig = (i) => (i % 2 ? 0.026 : -0.02) + Math.sin(i * 0.7) * 0.012;
    shape(ctx, [...edge.map((_, i) => on(i, from + zig(i))), ...edge.map((_, i) => last - i).map((i) => on(i, from + wide * (0.6 + 0.4 * Math.sin(i * 1.7)) + zig(i)))], tone);
  }
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = tones.rib;
  ctx.lineWidth = Math.max(0.7, span * 0.006);
  for (let i = step; i < last; i += step) {
    ctx.beginPath();
    for (let k = 1; k <= 8; k++) ctx.lineTo(...on(i, k / 8));
    ctx.stroke();
  }
  ctx.restore();
  for (const [rib, far, radius, open = 0] of eyes) {
    const [x, y] = on(Math.round(rib * last), far);
    ctx.save();
    ctx.translate(x, y);
    for (const [grow, tone] of [[1.55, '#120816'], [1.38, tones.band], [1.2, '#120816']]) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * TAU;
        const r = radius * grow * (k % 2 ? 1.05 : 0.95);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.fill();
    }
    const dome = ctx.createRadialGradient(radius * light[0] * 0.35, radius * light[1] * 0.35, radius * 0.05, 0, 0, radius);
    dome.addColorStop(0, '#8d6b8e');
    dome.addColorStop(0.35, '#40243f');
    dome.addColorStop(1, '#12081a');
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();
    if (open) {
      ctx.fillStyle = '#dfe06a';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.9, radius * 0.8 * open, 0, 0, TAU);
      ctx.fill();
      shape(ctx, [[-radius * 0.14, 0], [0, -radius * 0.78 * open], [radius * 0.14, 0], [0, radius * 0.78 * open]], '#0a0510');
    } else {
      // Shut: one seam from side to side.
      ctx.strokeStyle = '#06030a';
      ctx.lineWidth = Math.max(0.8, radius * 0.1);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.92, radius * 0.1);
      ctx.quadraticCurveTo(0, radius * 0.62, radius * 0.92, radius * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A moth at rest with its wings shut, clinging head up; `size` is its length. `eyes` lights the two little eyes. */
export function sleeper(ctx, rng, x, y, size, { angle = 0, tones = WING, eyes = 0, light = [1, -1] } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (const side of [-1, 1]) wing(ctx, rng, [side * size * 0.03, -size * 0.36], [[side * size * 0.32, -size * 0.2], [side * size * 0.42, size * 0.3], [side * size * 0.24, size * 0.56], [side * size * 0.01, size * 0.5]], { tones, torn: 0.3, eyes: [[0.36, 0.56, size * 0.055]], light });
  ctx.fillStyle = gradient(ctx, -size * 0.09, 0, size * 0.09, 0, [[0, '#120a18'], [1, tones.dust]]);
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.36, size * 0.085, size * 0.13, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = tones.band;
  ctx.lineWidth = Math.max(0.7, size * 0.016);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * size * 0.03, -size * 0.46);
    ctx.quadraticCurveTo(side * size * 0.07, -size * 0.62, side * size * 0.2, -size * 0.64);
    ctx.stroke();
    if (eyes) glow(ctx, side * size * 0.05, -size * 0.42, size * 0.09, '214 232 110', eyes);
  }
  ctx.restore();
}

/** A young one: a pale round moth with stubs of wings and large dark eyes. */
export function young(ctx, rng, x, y, size, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const fur = gradient(ctx, 0, -size, 0, size, [[0, '#fff3d8'], [0.6, '#cbb196'], [1, '#6a5368']]);
  for (const side of [-1, 1]) {
    shape(ctx, [[side * size * 0.2, -size * 0.15], [side * size * 0.95, -size * 0.35], [side * size * 1.05, size * 0.2], [side * size * 0.75, size * 0.55], [side * size * 0.2, size * 0.5]], gradient(ctx, 0, 0, side * size, 0, [[0, '#9a7a78'], [1, '#e6d3b2']]));
    ctx.strokeStyle = '#ecd9b6';
    ctx.lineWidth = Math.max(0.6, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(side * size * 0.15, -size * 0.6);
    ctx.quadraticCurveTo(side * size * 0.25, -size * 1.05, side * size * 0.62, -size * (1.05 + rng() * 0.2));
    ctx.stroke();
  }
  ctx.fillStyle = fur;
  ctx.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU;
    const r = size * (0.62 + (i % 2) * 0.08 + rng() * 0.04);
    ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r);
  }
  ctx.fill();
  const look = (rng() - 0.5) * 0.12;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#140a1c';
    ctx.beginPath();
    ctx.arc((side * 0.27 + look) * size, -size * 0.18, size * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc((side * 0.27 + look + 0.06) * size, -size * 0.25, size * 0.065, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** One feathered feeler from [x, y] over [mx, my] to [ex, ey]. */
function feeler(ctx, [x, y], [mx, my], [ex, ey], r, tone) {
  const line = spine([[x, y, r], [mx, my, r * 0.8], [ex, ey, r * 0.15]], 16);
  strip(ctx, line, -1, 1, tone);
  line.forEach((p, i) => {
    const long = r * 7 * Math.sin(Math.PI * Math.min(1, (i + 4) / (line.length + 4)));
    for (const side of [-1, 1]) shape(ctx, [[p.x, p.y - r * 0.5], [p.x + p.nx * side * long, p.y + p.ny * side * long - r * 1.2], [p.x, p.y + r * 0.6]], tone);
  });
}

/**
 * The Velvet Queen seen from the front, settled on her young: her wings hang from
 * her shoulders to the ground like a tent. `s` is a hundredth of her height.
 */
export function queen(ctx, rng, x, y, s, { calm = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  const p = (list) => list.map(([a, b]) => [a * s, b * s]);
  const light = [0.4, -1];
  // The hind wings show below the others.
  for (const side of [-1, 1]) wing(ctx, rng, [side * 5 * s, -62 * s], p([[side * 40, -34], [side * 62, 2], [side * 46, 13], [side * 24, 9]]), { torn: 0.7, eyes: [[0.46, 0.78, 4.6 * s]], light: [side * 0.5, -1] });
  // Her back between them, ringed.
  for (let i = 0; i < 9; i++) {
    const at = -48 + i * 5.4;
    ctx.fillStyle = gradient(ctx, -13 * s, 0, 13 * s, 0, [[0, '#170a18'], [0.45, i % 2 ? '#6d3a3c' : '#a37a62'], [0.62, i % 2 ? '#8a4a44' : '#d8b896'], [1, '#170a18']]);
    ctx.beginPath();
    ctx.ellipse(0, at * s, (11 - Math.abs(i - 3) * 0.7) * s, 4.4 * s, 0, 0, TAU);
    ctx.fill();
  }
  for (const side of [-1, 1]) wing(ctx, rng, [side * 4 * s, -74 * s], p([[side * 38, -80], [side * 72, -56], [side * 90, -14], [side * 82, 12], [side * 58, 8], [side * 30, 4], [side * 1, 0]]), { torn: 1, bow: side * 0.08, eyes: [[0.42, 0.62, 6.4 * s]], light: [side * 0.5, -1] });
  // Fur of the collar.
  for (let i = 0; i < 150; i++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng());
    const [fx, fy] = [Math.cos(a) * 17 * r, -70 + Math.sin(a) * 9 * r];
    ctx.globalAlpha = 0.5 + rng() * 0.5;
    shape(ctx, p([[fx - 1.1, fy], [fx + 1.1, fy], [fx * 1.12, fy + 5 + rng() * 5]]), fy < -72 ? (rng() < 0.5 ? '#c9a07c' : '#8a5a54') : (rng() < 0.4 ? '#6b3f48' : '#2c1426'));
  }
  ctx.globalAlpha = 1;
  for (const side of [-1, 1]) feeler(ctx, [side * 4 * s, -88 * s], [side * 12 * s, -108 * s], [side * 34 * s, -112 * s], 0.7 * s, '#d7b290');
  // The head of knotted horn, bowed over them.
  const horn = (points, lit) => shape(ctx, p(points), gradient(ctx, 0, -98 * s, 0, -62 * s, lit ? [[0, '#a99a92'], [0.35, '#4b4350'], [1, '#17121f']] : [[0, '#4b4350'], [1, '#0d0914']]));
  for (const side of [-1, 1]) {
    horn([[side * 4, -88], [side * 11, -99], [side * 22, -101], [side * 14, -94], [side * 9, -84]], true);
    horn([[side * 6, -82], [side * 17, -88], [side * 25, -84], [side * 16, -82], [side * 9, -76]], false);
  }
  horn([[-9, -84], [-6, -92], [0, -95], [6, -92], [9, -84], [8, -73], [4, -64], [0, -61], [-4, -64], [-8, -73]], true);
  // Furrows in the horn, and the hooks of her mouth, shut.
  ctx.strokeStyle = 'rgb(190 172 160 / 0.4)';
  ctx.lineWidth = 0.35 * s;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? -1 : 1;
    const [a, b] = [side * (1 + rng() * 6), -93 + rng() * 20];
    ctx.beginPath();
    ctx.moveTo(a * s, b * s);
    ctx.quadraticCurveTo((a + side) * s, (b + 2) * s, (a * 0.8 + side * 0.4) * s, (b + 3 + rng() * 5) * s);
    ctx.stroke();
  }
  for (const side of [-1, 1]) shape(ctx, p([[side * 4.5, -68], [side * 5.6, -62], [side * 1, -55.5], [side * 2.6, -62]]), '#8d7c78');
  horn([[-7, -84], [0, -88], [7, -84], [3, -80], [0, -72], [-3, -80]], false);
  for (const side of [-1, 1]) {
    // Two large eyes half closed, two small ones above.
    for (const [ex, ey, r, open] of [[5.4, -77.5, 2.9, 1 - 0.62 * calm], [8.6, -85, 1.2, 1 - 0.4 * calm]]) {
      ctx.fillStyle = '#07040c';
      ctx.beginPath();
      ctx.ellipse(side * ex * s, ey * s, r * 1.25 * s, r * 1.15 * s, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(side * ex * s, (ey + r * 0.35) * s, r * s, r * open * s, side * 0.2, 0, TAU);
      ctx.clip();
      ctx.fillStyle = '#e4e27c';
      ctx.fillRect((side * ex - r) * s, (ey - r) * s, 2 * r * s, 2.4 * r * s);
      shape(ctx, p([[side * ex - r * 0.2, ey + r * 0.4], [side * ex, ey - r], [side * ex + r * 0.2, ey + r * 0.4], [side * ex, ey + r * 1.6]]), '#0a0510');
      ctx.restore();
      glow(ctx, side * ex * s, (ey + 0.6) * s, r * 3.4 * s, '216 226 110', 0.3);
    }
    // Forelegs drawn together before her.
    const leg = spine([[side * 9 * s, -66 * s, 1.7 * s], [side * 17 * s, -50 * s, 1.5 * s], [side * 9 * s, -36 * s, 1.2 * s], [side * 3 * s, -29 * s, 0.4 * s]], 10);
    strip(ctx, leg, -1, 1, gradient(ctx, 0, -66 * s, 0, -30 * s, [[0, '#6b6069'], [1, '#c5b4a2']]));
  }
  ctx.restore();
}

export { WING };
