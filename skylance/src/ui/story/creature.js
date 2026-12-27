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

const HIDE = { back: ['#0b2239', '#123a55', '#1d5f6e', '#2e8484'], belly: ['#a7a48e', '#6d7f86'], patch: '#e0a24e', fin: ['#ff9468', '#b03a4a', '#5a1e3c'], rim: '#a8fff0' };

/**
 * A long scaled body, back on the side of `back` (1 or -1): shaded round, with
 * amber patches, a crest, and `lights` along the flank, each 0..1 bright.
 */
export function body(ctx, rng, line, { back = 1, crest = 1, unit, lights = [], growth = [], lightColour = '120 245 225', tones = HIDE }) {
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
      ctx.fillStyle = patch ? tones.patch : rng() < 0.5 ? '#6fd0c4' : '#051426';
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
  strip(ctx, line, 0.97 * back, 1.02 * back, 'rgb(190 170 255 / 0.5)');
  strip(ctx, line, -0.95 * back, -1.02 * back, tones.rim);
  // What has settled on its back over a hundred years.
  for (const [at, side, size, kind] of growth) {
    const p = line[Math.floor(at * (line.length - 1))];
    const [x, y] = [p.x + p.nx * p.r * side * back, p.y + p.ny * p.r * side * back];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(p.ny * back, p.nx * back) + Math.PI / 2);
    if (kind === 'coral') coral(ctx, rng, 0, 0, p.r * size, { tone: '#c9793f', light: '#ffd9a0', depth: 3, thick: 0.16 });
    else boulders(ctx, rng, 0, 0, p.r * size, { tone: '#5f82c8', light: '#c8dcff', dark: '#24386c', count: 5 });
    ctx.restore();
  }
  lights.forEach((strength, i) => {
    const p = line[Math.floor(((i + 0.7) / lights.length) * (line.length - 1))];
    const x = p.x + p.nx * p.r * 0.12 * back;
    const y = p.y + p.ny * p.r * 0.12 * back;
    ctx.fillStyle = '#0c3a48';
    ctx.beginPath();
    ctx.arc(x, y, p.r * 0.16, 0, TAU);
    ctx.fill();
    glow(ctx, x, y, p.r * 0.75, lightColour, strength);
  });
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

/**
 * The head of Undertow seen from the side, looking left; `s` is a hundredth of
 * its length from snout to neck. At peace: jaw closed, frill folded back.
 */
export function undertowHead(ctx, rng, x, y, s, turn) {
  const p = (points) => points.map(([a, b]) => [a * s, b * s]);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The frill, half folded: ribs with skin between them, far side darker.
  const fan = (cx, cy, reach, from, to, colours, ribs = 9) => {
    const tips = Array.from({ length: ribs }, (_, i) => {
      const a = from + ((to - from) * i) / (ribs - 1);
      const long = reach * (0.74 + 0.26 * Math.sin((i / (ribs - 1)) * Math.PI)) * s;
      return [cx * s + Math.cos(a) * long, cy * s + Math.sin(a) * long];
    });
    ctx.beginPath();
    ctx.moveTo(cx * s, cy * s);
    tips.forEach(([tx, ty], i) => {
      if (!i) ctx.lineTo(tx, ty);
      else {
        const [bx, by] = tips[i - 1];
        ctx.quadraticCurveTo((tx + bx) / 2 + (cx * s - (tx + bx) / 2) * 0.16, (ty + by) / 2 + (cy * s - (ty + by) / 2) * 0.16, tx, ty);
      }
    });
    ctx.closePath();
    const g = ctx.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, reach * s);
    colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
    ctx.fillStyle = g;
    ctx.fill();
    tips.forEach(([tx, ty], i) => {
      ctx.strokeStyle = i % 2 ? '#ffb083' : '#e8785f';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.moveTo(cx * s, cy * s);
      ctx.lineTo(cx * s + (tx - cx * s) * 1.07, cy * s + (ty - cy * s) * 1.07);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgb(255 214 160 / 0.8)';
    ctx.lineWidth = 1 * s;
    for (const f of [0.36, 0.5, 0.64, 0.78]) {
      ctx.globalAlpha = 0.26;
      ctx.beginPath();
      tips.forEach(([tx, ty]) => ctx.lineTo(cx * s + (tx - cx * s) * f, cy * s + (ty - cy * s) * f));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  fan(34, -8, 82, -2.0, -0.7, ['#3f1734', '#56203a', '#7c3340', '#a4553c']);
  // Antlers of coral, the far one first.
  coral(ctx, rng, 24 * s, -40 * s, 72 * s, { tone: '#7a4a4c', light: '#b0785e', angle: -1.15, depth: 4, thick: 0.11 });
  coral(ctx, rng, 36 * s, -38 * s, 88 * s, { tone: '#c9793f', light: '#ffd08a', angle: -0.85, depth: 4, thick: 0.12 });

  const skull = [[-104, 4], [-103, -10], [-92, -20], [-70, -23], [-44, -30], [-24, -43], [4, -50], [34, -48], [62, -42], [66, 0], [58, 40], [30, 36], [4, 26], [-30, 18], [-70, 12]];
  const jaw = [[-96, 10], [-70, 14], [-30, 20], [4, 28], [34, 38], [60, 44], [40, 54], [4, 48], [-34, 40], [-74, 32], [-94, 22]];
  const smooth = (points) => {
    ctx.beginPath();
    points.forEach(([a, b], i) => {
      const [c, d] = points[(i + 1) % points.length];
      if (!i) ctx.moveTo(((points.at(-1)[0] + a) / 2) * s, ((points.at(-1)[1] + b) / 2) * s);
      ctx.quadraticCurveTo(a * s, b * s, ((a + c) / 2) * s, ((b + d) / 2) * s);
    });
    ctx.closePath();
  };
  // Lower jaw, pale; then the skull over it.
  smooth(jaw);
  ctx.fillStyle = gradient(ctx, 0, 8 * s, 0, 54 * s, [[0, '#55707a'], [0.45, '#b9b49a'], [1, '#5d8f94']]);
  ctx.fill();
  ctx.strokeStyle = 'rgb(168 255 240 / 0.7)';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(-94 * s, 24 * s);
  ctx.quadraticCurveTo(-30 * s, 44 * s, 40 * s, 54 * s);
  ctx.stroke();
  smooth(skull);
  ctx.fillStyle = gradient(ctx, 0, -50 * s, 0, 34 * s, [[0, '#0d2440'], [0.35, '#16475c'], [0.75, '#2b8082'], [1, '#1b5a66']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Skin: amber clouds, dark pits, light grain.
  for (let i = 0; i < 46; i++) {
    const [a, b] = [-86 + rng() * 150, -44 + rng() * 52];
    const wide = 3 + rng() ** 2 * 11;
    ctx.globalAlpha = 0.4 + rng() * 0.4;
    ctx.fillStyle = rng() < 0.62 ? '#d59a4c' : '#091c33';
    ctx.beginPath();
    ctx.ellipse(a * s, b * s, wide * s, wide * (0.3 + rng() * 0.3) * s, -0.25 + rng() * 0.6, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 260; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.25;
    ctx.fillStyle = rng() < 0.55 ? '#8fe6d6' : '#061528';
    ctx.beginPath();
    ctx.arc((-104 + rng() * 172) * s, (-50 + rng() * 86) * s, (0.6 + rng() * 1.5) * s, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = gradient(ctx, 0, 2 * s, 0, 30 * s, [[0, 'rgb(6 22 40 / 0)'], [1, 'rgb(6 22 40 / 0.65)']]);
  ctx.fillRect(-110 * s, 0, 180 * s, 50 * s);
  ctx.restore();
  // The mouth, closed, with the tips of its teeth.
  for (let i = 0; i < 9; i++) {
    const a = -90 + i * 11.500;
    const b = 9.5 + i * 1.75 + (i > 6 ? 2 : 0);
    const long = (i % 2 ? 6 : 10) * (1 - i * 0.05);
    shape(ctx, p([[a - 2.4, b], [a + 2.2, b + 0.6], [a + 0.6, b + long]]), i % 2 ? '#d8cfae' : '#f6efd4');
  }
  ctx.strokeStyle = '#04101f';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-101 * s, 7 * s);
  ctx.bezierCurveTo(-60 * s, 14 * s, -20 * s, 18 * s, 14 * s, 30 * s);
  ctx.quadraticCurveTo(24 * s, 33 * s, 32 * s, 28 * s);
  ctx.stroke();
  ctx.fillStyle = '#04101f';
  ctx.beginPath();
  ctx.ellipse(-90 * s, -11 * s, 4.4 * s, 2 * s, -0.5, 0, TAU);
  ctx.fill();
  // Two gold eyes on this side, half closed and calm.
  const eye = (cx, cy, r) => {
    ctx.fillStyle = '#07182b';
    ctx.beginPath();
    ctx.ellipse(cx * s, cy * s, r * 1.42 * s, r * 1.16 * s, 0.12, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx * s, cy * s, r * s, 0, TAU);
    ctx.clip();
    const iris = ctx.createRadialGradient((cx - r * 0.1) * s, (cy + r * 0.25) * s, r * 0.1 * s, cx * s, cy * s, r * s);
    [[0, '#fff6bd'], [0.45, '#f7c94d'], [0.85, '#b87420'], [1, '#4b2a12']].forEach(([at, colour]) => iris.addColorStop(at, colour));
    ctx.fillStyle = iris;
    ctx.fillRect((cx - r) * s, (cy - r) * s, r * 2 * s, r * 2 * s);
    ctx.fillStyle = '#0a0d18';
    ctx.beginPath();
    ctx.ellipse((cx - r * 0.12) * s, (cy + r * 0.1) * s, r * 0.26 * s, r * 0.78 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1f5a66';
    ctx.fillRect((cx - r) * s, (cy - r) * s, r * 2 * s, r * 0.62 * s);
    ctx.fillStyle = 'rgb(3 12 26 / 0.45)';
    ctx.fillRect((cx - r) * s, (cy - r * 0.38) * s, r * 2 * s, r * 0.22 * s);
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.arc((cx - r * 0.42) * s, (cy + r * 0.02) * s, r * 0.17 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgb(143 230 214 / 0.7)';
    ctx.lineWidth = r * 0.12 * s;
    ctx.beginPath();
    ctx.ellipse(cx * s, cy * s, r * 1.5 * s, r * 1.24 * s, 0.12, Math.PI * 1.06, Math.PI * 1.9);
    ctx.stroke();
  };
  eye(-6, -20, 11.500);
  eye(-32, -15, 5);
  glow(ctx, -6 * s, -18 * s, 34 * s, '255 206 90', 0.35);
  // Light of the water from below, of the sky from above.
  ctx.lineWidth = 1.6 * s;
  ctx.strokeStyle = 'rgb(196 178 255 / 0.75)';
  ctx.beginPath();
  ctx.moveTo(-96 * s, -18 * s);
  ctx.bezierCurveTo(-70 * s, -25 * s, -44 * s, -27 * s, -22 * s, -42.500 * s);
  ctx.quadraticCurveTo(6 * s, -52 * s, 40 * s, -46 * s);
  ctx.stroke();
  fan(48, 0, 74, -1.5, 1.5, ['#6d1f38', '#8f2c3c', '#c9493f', '#e8733f', '#f6b45c'], 13);
  // Long feelers with a light at the tip.
  for (const [ax, ay, bx, by, cx, cy, wide] of [[-84, 14, -128, 40, -108, 92, 3], [-60, 24, -84, 74, -44, 104, 2.4]]) {
    ctx.strokeStyle = '#14243f';
    ctx.lineWidth = wide * s;
    ctx.beginPath();
    ctx.moveTo(ax * s, ay * s);
    ctx.quadraticCurveTo(bx * s, by * s, cx * s, cy * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgb(143 230 214 / 0.6)';
    ctx.lineWidth = wide * 0.3 * s;
    ctx.stroke();
    glow(ctx, cx * s, cy * s, 15 * s, '190 255 240', 1);
  }
  ctx.restore();
}
