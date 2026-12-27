/**
 * Brushes for the story pictures: everything is painted on canvases by code.
 * Sizes are in pixels of the canvas; `rng` is seeded, so a picture never changes.
 */
import { createRng } from '../../core/math.js';

export { createRng };

const TAU = Math.PI * 2;

export function gradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, colour]) => g.addColorStop(at, colour));
  return g;
}

export function shape(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Light that adds to what is there. `squash` flattens it. */
export function glow(ctx, x, y, radius, colour, strength = 1, squash = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = strength;
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, `rgb(${colour})`);
  g.addColorStop(0.25, `rgb(${colour} / 0.45)`);
  g.addColorStop(0.6, `rgb(${colour} / 0.1)`);
  g.addColorStop(1, `rgb(${colour} / 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

/** A heaped cloud on a flat base, cut out like paper: a body in shade, lit heaps on the side of the sun, a bright edge. */
export function cloud(ctx, rng, x, y, width, { light, shade, sun = -1, alpha = 0.85 }) {
  const lean = (rng() - 0.5) * 0.5; // the highest heap is rarely in the middle
  const heaps = Array.from({ length: 11 }, (_, i) => {
    const at = (i / 10) * 2 - 1;
    const height = Math.max(0.06, (1 - Math.abs(at - lean * (1 - at * at)) ** 1.4) * (0.45 + rng() * 0.75));
    return { x: x + at * width * 0.43, y: y - height * width * 0.12, r: width * (0.028 + height * 0.085) };
  });
  const body = new Path2D();
  body.rect(x - width * 0.47, y - width * 0.03, width * 0.94, width * 0.034);
  for (const { x: px, y: py, r } of heaps) {
    body.moveTo(px + r, py);
    body.arc(px, py, r, 0, TAU);
    body.rect(px - r * 0.8, py, r * 1.6, y - py);
  }
  const top = Math.min(...heaps.map((heap) => heap.y - heap.r));
  // Painted apart, so that overlapping heaps do not show through each other.
  const pad = 4;
  const sheet = document.createElement('canvas');
  sheet.width = Math.ceil(width + pad * 2);
  sheet.height = Math.ceil(y - top + width * 0.03 + pad * 2);
  const c = sheet.getContext('2d');
  c.translate(pad + width / 2 - x, pad - top);
  c.fillStyle = gradient(c, 0, top, 0, y, [[0, `rgb(${shade} / 0.96)`], [0.65, `rgb(${shade} / 0.85)`], [1, `rgb(${shade} / 0.35)`]]);
  c.fill(body);
  c.globalCompositeOperation = 'source-atop';
  // Two steps of light, each a smaller copy of the heaps moved towards the sun.
  for (const [shift, size, strength] of [[0.16, 0.93, 0.42], [0.34, 0.7, 0.85]]) {
    c.fillStyle = gradient(c, 0, top, 0, y, [[0, `rgb(${light} / ${strength})`], [0.7, `rgb(${light} / ${strength * 0.7})`], [1, `rgb(${light} / 0)`]]);
    c.beginPath();
    for (const { x: px, y: py, r } of heaps) {
      c.moveTo(px + sun * r * shift + r * size, py - r * shift);
      c.arc(px + sun * r * shift, py - r * shift, r * size, 0, TAU);
    }
    c.fill();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(sheet, x - width / 2 - pad, top - pad);
  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = `rgb(${shade})`;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x + (rng() - 0.5) * width * 0.8, y + (0.012 + rng() * 0.035) * width, width * (0.12 + rng() * 0.22), width * 0.0045, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function stars(ctx, rng, w, h, count, unit) {
  for (let i = 0; i < count; i++) {
    const y = rng() ** 1.4 * h;
    ctx.globalAlpha = (0.25 + rng() * 0.75) * (1 - y / h);
    ctx.fillStyle = rng() < 0.25 ? '#ffe2b8' : '#e4f4ff';
    const r = unit * (0.0008 + rng() ** 4 * 0.0024);
    ctx.beginPath();
    ctx.arc(rng() * w, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Water to the horizon: strokes that widen towards the viewer, and the path of a light at `sunX`. */
export function sea(ctx, rng, w, top, bottom, unit, { stops, crest, glint, sunX = null, spread = 0.05, strength = 0.8 }) {
  const depth = bottom - top;
  ctx.fillStyle = gradient(ctx, 0, top, 0, bottom, stops);
  ctx.fillRect(0, top, w, depth + 1);
  for (let i = 0; i < 900; i++) {
    const near = rng() ** 1.7; // 0 at the horizon
    const y = top + near * depth;
    const length = unit * (0.006 + near * 0.12) * (0.5 + rng());
    const thick = Math.max(0.6, unit * (0.0006 + near * 0.0045));
    const x = rng() * w;
    ctx.globalAlpha = 0.1 + rng() * 0.22;
    ctx.fillStyle = rng() < 0.45 ? crest : stops.at(-1)[1];
    shape(ctx, [[x - length, y], [x - length * 0.2, y - thick], [x + length, y], [x + length * 0.1, y + thick]], ctx.fillStyle);
  }
  if (sunX !== null) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glint;
    for (let i = 0; i < 620; i++) {
      const near = rng() ** 1.5;
      const y = top + near * depth;
      const wide = unit * (spread + near * spread * 3.2);
      const off = (rng() + rng() + rng() - 1.5) / 1.5;
      const length = unit * (0.004 + near * 0.045) * (0.4 + rng());
      const thick = Math.max(0.6, unit * (0.0007 + near * 0.0042));
      ctx.globalAlpha = strength * (1 - near * 0.65) * (0.25 + rng() * 0.75) * (1 - Math.abs(off) * 0.7);
      const x = sunX + off * wide;
      shape(ctx, [[x - length, y], [x, y - thick], [x + length, y], [x, y + thick]], glint);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/**
 * Rock seen from the side: `line` is its skyline from left to right, `foot` the
 * height it stands on. Facets run down from the edge; the sunny side is lighter.
 */
export function rock(ctx, rng, line, foot, unit, { light, mid, dark, grass, sun = -1, rim }) {
  const left = line[0][0];
  const right = line.at(-1)[0];
  const heightAt = (x) => {
    const i = Math.max(1, line.findIndex(([px]) => px >= x));
    const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  };
  const top = Math.min(...line.map(([, y]) => y));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, foot);
  for (const [x, y] of line) ctx.lineTo(x, y);
  ctx.lineTo(right, foot);
  ctx.closePath();
  ctx.fillStyle = gradient(ctx, 0, top, 0, foot, [[0, mid], [1, dark]]);
  ctx.fill();
  ctx.clip();
  const step = unit * 0.022;
  for (let x = left; x < right; x += step * (0.5 + rng())) {
    const y = heightAt(x);
    const facing = (heightAt(x + step) - y) * -sun; // sloping towards the light
    const length = (foot - y) * (0.35 + rng() * 0.65);
    const lean = (rng() - 0.5) * step * 1.6;
    ctx.globalAlpha = 0.16 + rng() * 0.34;
    shape(ctx, [[x, y - 2], [x + step * (0.6 + rng()), y - 2], [x + step * 0.7 + lean, y + length], [x + lean * 0.5, y + length * 0.8]], facing > -step * 0.12 && rng() < 0.66 ? light : dark);
  }
  for (let i = 0; i < 26; i++) {
    const x = left + rng() * (right - left);
    const y = heightAt(x) + rng() * (foot - top);
    ctx.globalAlpha = 0.2;
    const wide = unit * (0.02 + rng() * 0.05);
    shape(ctx, [[x, y], [x + wide, y - unit * 0.004], [x + wide * 1.2, y + unit * 0.004], [x + wide * 0.3, y + unit * 0.009]], rng() < 0.5 ? light : dark);
  }
  ctx.globalAlpha = 1;
  if (grass) {
    ctx.fillStyle = grass;
    for (let x = left; x < right; x += unit * 0.006) {
      const y = heightAt(x);
      const deep = unit * (0.006 + rng() * 0.02);
      ctx.beginPath();
      ctx.moveTo(x - unit * 0.006, y - 2);
      ctx.lineTo(x + unit * 0.007, y - 2);
      ctx.lineTo(x + unit * 0.002, y + deep);
      ctx.fill();
    }
  }
  ctx.restore();
  if (rim) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1, unit * 0.0022);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** A skyline from `[x, y]` corners, roughened between them. */
export function skyline(rng, corners, rough) {
  return corners.flatMap(([x, y], i) => {
    if (!i) return [[x, y]];
    const [px, py] = corners[i - 1];
    const parts = Math.max(1, Math.round(Math.abs(x - px) / (rough * 2.4)));
    return Array.from({ length: parts }, (_, k) => {
      const f = (k + 1) / parts;
      const loose = k + 1 < parts ? (rng() - 0.5) * rough : 0;
      return [px + (x - px) * f, py + (y - py) * f + loose];
    });
  });
}

/** A Lancer seen from behind and above, wings swept; `size` is its span. */
export function craft(ctx, x, y, size, bank, { light = '#f4fbff', mid = '#a9c4d6', dark = '#4c6a84', flame = '95 227 255', trail = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank);
  const s = size / 100;
  if (trail) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const g = gradient(ctx, 0, 6 * s, 0, trail, [[0, `rgb(${flame} / 0.8)`], [1, `rgb(${flame} / 0)`]]);
      shape(ctx, [[side * 11 * s, 6 * s], [side * 15 * s, 6 * s], [side * 16 * s, trail], [side * 10 * s, trail]], g);
    }
    ctx.restore();
  }
  shape(ctx, [[-6 * s, -8 * s], [-50 * s, 8 * s], [-46 * s, 11 * s], [-6 * s, 7 * s]].map(([a, b]) => [a, b]), mid);
  shape(ctx, [[6 * s, -8 * s], [50 * s, 8 * s], [46 * s, 11 * s], [6 * s, 7 * s]], dark);
  shape(ctx, [[-6 * s, -8 * s], [-50 * s, 8 * s], [-30 * s, 4 * s], [-6 * s, -3 * s]], light);
  shape(ctx, [[0, -34 * s], [-7 * s, -6 * s], [-8 * s, 9 * s], [0, 12 * s]], light);
  shape(ctx, [[0, -34 * s], [7 * s, -6 * s], [8 * s, 9 * s], [0, 12 * s]], mid);
  shape(ctx, [[0, -20 * s], [-3 * s, -8 * s], [0, -3 * s], [3 * s, -8 * s]], '#163a5c');
  for (const side of [-1, 1]) {
    shape(ctx, [[side * 9 * s, -6 * s], [side * 17 * s, -3 * s], [side * 17 * s, 8 * s], [side * 9 * s, 9 * s]], side < 0 ? mid : dark);
    shape(ctx, [[side * 15 * s, -2 * s], [side * 24 * s, -16 * s], [side * 24 * s, -6 * s], [side * 17 * s, 5 * s]], side < 0 ? light : mid);
    glow(ctx, side * 13 * s, 9 * s, 13 * s, flame, 1);
  }
  ctx.restore();
}

/** Fine grain over a finished layer, only where it was painted. */
export function grain(ctx, rng, w, h, amount = 0.05) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const t = tile.getContext('2d');
  const data = t.createImageData(128, 128);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = data.data[i + 1] = data.data[i + 2] = rng() < 0.5 ? 0 : 255;
    data.data[i + 3] = rng() * 255 * amount;
  }
  t.putImageData(data, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
