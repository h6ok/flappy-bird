/**
 * What stands in the channel: columns of the drowned city, vents that glow from
 * within, and the bridges between. All fill a box of 2 x 24 x 2 half metres
 * (`SIZE`) that the game stretches to the obstacle. Amber light means solid.
 */
import { overgrow, scatter } from '../growth.js';
import { Sculpture, blend, dice, fbm, mix, noise, smooth, tone } from '../sculpt.js';
import { living } from './corals.js';

const TAU = Math.PI * 2;
/** Half extents the models are built for. */
export const SIZE = { pillar: [2.5, 12, 2.5], beam: [24, 1.4, 1.4] };

const STONE = [tone(0x161d2a), tone(0x3f4d62), tone(0x8496a4)];
const SLIME = tone(0x2f5a4c);
const EMBER = [tone(0xffa63c), tone(0xffd890)];

const boxAt = (x, y, z, hx, hy, hz, round = 0.35) => {
  const [a, b, c] = [Math.abs(x) - hx + round, Math.abs(y) - hy + round, Math.abs(z) - hz + round];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - round;
};

/** Zones: 0 stone, 1 ember. */
function weathered({ x, y, z, n, zone, shade }) {
  const patch = fbm(x * 0.5, y * 0.35 + 3, z * 0.5);
  let c = blend(STONE[0], STONE[1], 0.25 + shade * 0.55 + (patch - 0.5) * 0.8);
  c = blend(c, STONE[2], smooth(0.55, 0.8, patch) * 0.4 + smooth(0.5, 1, n[1]) * 0.25);
  c = blend(c, SLIME, smooth(5, 0, y) * 0.65 + smooth(0.6, 0.35, patch) * 0.3);
  const ember = smooth(0.62, 0.84, zone);
  return { color: blend(c, blend(EMBER[0], EMBER[1], smooth(0.7, 1, zone)), ember), amber: ember };
}
const CORALS = ['teal', 'bone', 'azure', 'lilac'];
/** Coral on it, kept short so that nobody is hit by what he could fly past. */
function settle(near, far, seed, count, high) {
  const spots = scatter(near, { count, seed, size: [0.35, 0.85], low: 0.6, high, gap: 0.9 });
  const paints = CORALS.map((hue) => living(hue, { crust: 0, glow: 0.35 }));
  return { near: overgrow(near, spots, paints, true), far: overgrow(far, spots, paints, false) };
}

/** Drums of a fallen temple, shifted against each other; embers live in the joints. */
function column(cell, seed) {
  const [w, h] = SIZE.pillar;
  const s = new Sculpture({ min: [-w - 0.8, -7.5, -w - 0.8], max: [w + 0.8, h * 2 + 1, w + 0.8], cell });
  const roll = dice(seed);
  const cuts = [-7];
  while (cuts.at(-1) < h * 2 - 5) cuts.push(cuts.at(-1) + roll(3.4, 5));
  cuts.push(h * 2);
  for (let i = 1; i < cuts.length; i += 1) {
    const [low, top] = [cuts[i - 1], cuts[i]];
    const mid = (low + top) / 2;
    const last = i === cuts.length - 1;
    const wide = w * roll(0.86, 0.97);
    const [dx, dz, turn] = [roll(-0.12, 0.12), roll(-0.12, 0.12), roll(-0.09, 0.09)];
    const flutes = i % 2 ? 0.1 : 0.04;
    s.solid([-w - 0.7, low - 0.3, -w - 0.7], [w + 0.7, top + 0.3, w + 0.7], (x, y, z) => {
      const [px, pz] = [x - dx, z - dz];
      const [qx, qz] = [px * Math.cos(turn) - pz * Math.sin(turn), px * Math.sin(turn) + pz * Math.cos(turn)];
      // The last stone is broken off at an angle; one corner keeps the full height.
      const broken = last ? y - (h * 2 - (qx + qz + 2 * w) * 0.42 + (noise(x * 1.1, 5, z * 1.1) - 0.5) * 1.2) : -9;
      const corner = Math.abs(qx) + Math.abs(qz) - wide * 1.62;
      return Math.max(boxAt(qx, y - mid, qz, wide, (top - low) / 2 - 0.16, wide, 0.3), corner * 0.7, broken * 0.8) + Math.max(0, Math.sin((qx + qz) * 5.2)) * flutes;
    });
    // The joint: a collar of light, set back.
    if (i > 2) s.solid([-w, low - 0.6, -w], [w, low + 0.6, w], (x, y, z) => boxAt(x, y - low, z, wide * 0.95, 0.55, wide * 0.95, 0.2), { z: 1 });
  }
  s.blob([0, -5, 0], [w * 1.25, 3.4, w * 1.25], { k: 1 });
  s.swell((x, y, z, zone) => (zone > 0.5 ? 0 : (fbm(x * 0.8, y * 0.8, z * 0.8) - 0.55) * 0.5 - Math.max(0, noise(x * 2.4, y * 2.4, z * 2.4) - 0.62) * 0.8));
  return s.mesh({ paint: weathered, floor: -7, reach: 3 });
}

/** A vent built up from the deep: chimneys grown together, glowing through their cracks. */
function vent(cell, seed) {
  const [w, h] = SIZE.pillar;
  const s = new Sculpture({ min: [-w - 0.8, -7.5, -w - 0.8], max: [w + 0.8, h * 2 + 1, w + 0.8], cell });
  const roll = dice(seed);
  s.solid([-w, -7.5, -w], [w, h * 2, w], (x, y, z) => boxAt(x, y - h + 3, z, w * 0.72, h + 1.2, w * 0.72, 1));
  const pipes = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + roll(0, 0.5);
    const top = i === 0 ? h * 2 - 0.2 : h * 2 * roll(0.62, 0.93);
    const r = w * roll(0.3, 0.42);
    const far = w - r;
    const at = (t) => [Math.cos(a + t * 0.8) * far, mix(-7, top, t), Math.sin(a + t * 0.8) * far];
    s.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => r * mix(1.12, 0.8, t), { k: 0.8 });
    return { at, r, top };
  });
  s.solid([-w, h * 2 - 4, -w], [w, h * 2, w], (x, y, z) => boxAt(x, y - h * 2 + 2.4, z, w * 0.62, 1.9, w * 0.62, 0.8), { k: 0.8 });
  s.blob([0, -5, 0], [w * 1.3, 3.6, w * 1.3], { k: 1.4 });
  s.swell((x, y, z) => (fbm(x * 0.7 + seed, y * 0.45, z * 0.7) - 0.5) * 0.9 + (0.5 - Math.abs(Math.sin(y * 1.9 + noise(x, y * 0.3, z) * 5))) * 0.16);
  // Open mouths, and cracks that run up between the chimneys.
  for (const { at, r } of pipes) s.carve(at(0.93), at(1.08), r * 0.3, r * 0.66, 0.2, 1);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.5;
    const from = roll(1.5, 4);
    for (let y = from; y < h * 2 - 4; y += 2.6) {
      const wind = (v) => a + Math.sin(v * 0.42 + i * 2) * 0.32;
      const p = (v, out) => [Math.cos(wind(v)) * out, v, Math.sin(wind(v)) * out];
      if (roll() < 0.84) s.carve(p(y, w * 0.98), p(y + 2.2, w * 0.98), 0.24, 0.16, 0.1, 1);
    }
  }
  return s.mesh({ paint: weathered, floor: -7, reach: 3 });
}

/** A bridge of the drowned city: slabs with a row of embers below the coping. */
function lintel(cell) {
  const [w, h, d] = SIZE.beam;
  const s = new Sculpture({ min: [-w - 1, -h - 0.8, -d - 0.8], max: [w + 1, h + 0.8, d + 0.8], cell });
  const roll = dice(41);
  const bays = 10;
  for (let i = 0; i < bays; i += 1) {
    const x0 = mix(-w, w, (i + 0.5) / bays);
    const [dy, dz] = [roll(-0.06, 0.06), roll(-0.06, 0.06)];
    const half = w / bays - 0.1;
    s.solid([x0 - half - 0.5, -h - 0.4, -d - 0.5], [x0 + half + 0.5, h + 0.4, d + 0.5], (x, y, z) => Math.min(
      boxAt(x - x0, y - h * 0.62 - dy, z - dz, half, h * 0.36, d * 0.98, 0.2),
      boxAt(x - x0, y + h * 0.62 - dy, z - dz, half, h * 0.36, d * 0.98, 0.2),
      boxAt(x - x0, y, z, half * 0.28, h * 0.9, d * 0.92, 0.2),
    ));
    s.solid([x0 - half, -h, -d], [x0 + half, h, d], (x, y, z) => boxAt(x - x0, y, z, half * 0.96, h * 0.34, d * 0.78, 0.15), { z: 1 });
  }
  s.swell((x, y, z, zone) => (zone > 0.5 ? 0 : (fbm(x * 0.8, y * 0.9, z * 0.9) - 0.55) * 0.42));
  return s.mesh({ paint: weathered, reach: 2.4 });
}

/** name: [near, far] models that share their growth */
export function buildRuins() {
  const make = (build, near, far, seed, count, high) => settle(build(near, seed), build(far, seed), seed, count, high);
  return {
    columnA: make(column, 0.36, 0.75, 5, 26, 21),
    columnB: make(column, 0.36, 0.75, 23, 26, 21),
    ventA: make(vent, 0.36, 0.75, 7, 24, 20),
    ventB: make(vent, 0.36, 0.75, 31, 24, 20),
    lintel: settle(lintel(0.34), lintel(0.62), 3, 34, 9),
  };
}
