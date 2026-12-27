/** Corals, sponges and kelp of the Sunken Reef. Metres; the water stands at y = 0. */
import { Twigs, fork, net, overgrow, scatter } from '../growth.js';
import { Sculpture, blend, cells, dice, fbm, join, mix, noise, smooth, tone } from '../sculpt.js';

const TAU = Math.PI * 2;
const LIME = tone(0xb9a88f);
const SHADE = tone(0x4a3f5c);
const ALGAE = tone(0x5d7f3f);
const CREAM = tone(0xfff0d8);
/**
 * Root, body and tip. Rose is for what stands far off: near the course, magenta
 * marks weak points, amber marks obstacles, and orange-red belongs to the serpent.
 */
export const HUES = {
  rose: [tone(0x86486f), tone(0xc4749a), tone(0xf6cfdc)],
  shell: [tone(0x7d6c7c), tone(0xd2bcb4), tone(0xfff2e4)],
  lilac: [tone(0x54448c), tone(0x9b86d6), tone(0xe6dcff)],
  violet: [tone(0x43308a), tone(0x7c5cc8), tone(0xd0bcff)],
  azure: [tone(0x1d4a80), tone(0x4a8fcb), tone(0xc4ecff)],
  teal: [tone(0x1c5f6a), tone(0x33a39c), tone(0xc4fff0)],
  moss: [tone(0x47663a), tone(0x86a84e), tone(0xe6f2b0)],
  bone: [tone(0x8d7d74), tone(0xcdbba6), tone(0xfff3e0)],
  indigo: [tone(0x26235a), tone(0x4d4aa0), tone(0xb4b6f6)],
};

/** Colour from root to tip, with crusts, growth bands and a wet foot. */
export function living(hue, { crust = 0.5, glow = 0, bands = 0, second = null } = {}) {
  const [low, body, tip] = HUES[hue];
  return ({ x, y, z, n, zone, shade }) => {
    const drift = noise(x * 0.09, y * 0.09 + 4, z * 0.09) * 4;
    const patch = fbm(x * 0.13 + 3 + drift, y * 0.13, z * 0.13 - drift);
    let c = zone < 0.5 ? blend(low, body, zone * 2) : blend(body, tip, zone * 2 - 1);
    if (second) c = blend(c, HUES[second][1], smooth(0.44, 0.64, patch) * (1 - zone) * 0.9);
    if (bands) c = blend(c, CREAM, smooth(0.6, 0.95, Math.sin(y * bands + patch * 9)) * 0.22);
    // Old limestone at the root, algae where light falls near the water.
    const old = smooth(0.62, 0.35, zone) * crust * smooth(0.35, 0.65, noise(x * 0.3, y * 0.3 + 7, z * 0.3));
    c = blend(c, LIME, old);
    c = blend(c, ALGAE, smooth(3.4, 0.8, y) * smooth(-0.6, 0.6, y) * 0.55 * smooth(-0.2, 0.6, n[1]));
    c = blend(c, SHADE, (1 - shade) * 0.25);
    c = c.map((v) => v * (0.84 + patch * 0.32));
    return { color: c, glow: glow * smooth(0.62, 1, zone) };
  };
}

/** Sides of a branch: enough close by, few for the light version. */
const sidesFor = (cell) => (cell < 1.6 ? 6 : 3);

const wander = (seed, size = 1) => (p, t) => p.map((v, i) => v + (noise(t * 3 + seed, i * 9, seed * 0.7) - 0.5) * size);

/** Knobbly limestone standing in the water, the root of most things. */
function foot(s, r, height, seed, { x = 0, z = 0, k = 1.5 } = {}) {
  const roll = dice(seed);
  s.blob([x, -5, z], [r * 1.15, 4.5, r * 1.05], { k, z: 0.1 });
  for (let i = 0; i < 5; i += 1) {
    const a = roll(0, TAU);
    s.blob([x + Math.cos(a) * r * 0.6, roll(-2, height), z + Math.sin(a) * r * 0.6], [r * roll(0.4, 0.62), roll(1.4, 2.6), r * roll(0.35, 0.6)], { k, z: roll(0, 0.3) });
  }
}

const rugged = (amount, scale, seed = 0) => (x, y, z) => (fbm(x * scale + seed, y * scale, z * scale) - 0.5) * amount;
/** Pits and polyps. */
const pitted = (amount, scale) => (x, y, z) => (0.5 - cells(x * scale, y * scale, z * scale)) * amount;

/** Flat corals growing out of a limb. */
function shelf(s, x, y, z, r, { thick = 0.5, tilt = 0, k = 0.8 } = {}) {
  const edge = (px, _, pz) => smooth(0.55, 1, Math.hypot(px - x, pz - z) / r);
  s.blob([x, y + tilt, z], [r, thick, r * 0.86], { k, z: edge });
  s.blob([x, y - thick * 0.9, z], [r * 0.5, thick * 1.5, r * 0.45], { k, z: 0.3 });
}

/** Arch from foot to foot along x. */
function archway({ half, crown, thick, seed, cell, hue, second, depth = 0.5, glow = 0.6, fringe = 0, crests = 0 }) {
  const s = new Sculpture({ min: [-half - thick * 3, -8, -thick * 3.2], max: [half + thick * 3, crown + thick * 2.4 + (crests ? 4 : 0), thick * 3.2], cell });
  const roll = dice(seed);
  const bend = wander(seed, thick * 1.6);
  for (const strand of [0, 1, 2]) {
    const turn = (strand / 3) * TAU;
    const points = Array.from({ length: 19 }, (_, i) => {
      const t = i / 18;
      const a = Math.PI * t;
      const twist = turn + t * 5;
      const wide = thick * depth;
      return bend([
        -Math.cos(a) * half + Math.cos(twist) * wide, -7 + (crown + 7) * Math.sin(a) ** 0.72 + Math.sin(twist) * wide * 0.7, Math.sin(twist) * wide,
      ], t);
    });
    s.tube(points, (t) => thick * (0.62 + 0.55 * Math.abs(t * 2 - 1) ** 2.2), { k: thick * 0.7, za: 0.2 + strand * 0.12 });
  }
  for (const side of [-1, 1]) foot(s, thick * 1.7, 2, seed + side, { x: side * half });
  // Shelves on the shoulders, stubs along the back.
  for (let i = 0; i < 13; i += 1) {
    const t = roll(0.06, 0.94);
    const a = Math.PI * t;
    const [x, y] = [-Math.cos(a) * half, -7 + (crown + 7) * Math.sin(a) ** 0.72];
    const r = thick * roll(0.55, 1.15);
    if (y > 3) shelf(s, x + roll(-1, 1), y + thick * roll(-0.2, 0.8), roll(-1, 1) * thick * 0.9, r, { thick: 0.32 + r * 0.05 });
  }
  const over = (t) => {
    const a = Math.PI * t;
    return [-Math.cos(a) * half, -7 + (crown + 7) * Math.sin(a) ** 0.72];
  };
  // Sponges hang from the vault, corals stand on it.
  for (let i = 0; i < fringe; i += 1) {
    const [x, y] = over(roll(0.2, 0.8));
    const z = roll(-1, 1) * thick * 0.8;
    const long = roll(2.5, 8);
    const r = roll(0.45, 1);
    s.limb([x, y - thick * 0.7, z], [x + roll(-0.6, 0.6), y - thick * 1.2 - long, z], r * 1.2, r * 0.5, { k: 1.2, za: 0.45, zb: 0.98 });
  }
  const twigs = new Twigs(sidesFor(cell));
  for (let i = 0; i < crests; i += 1) {
    const [x, y] = over(roll(0.14, 0.86));
    fork(twigs, [x, y + thick * 0.55, roll(-1, 1) * thick * 0.6], [x / half * 0.6, 0.8, roll(-0.4, 0.4)], thick * 0.5, 0.75, 2, roll, { spread: 0.7, lift: 0.35 });
  }
  s.swell(rugged(thick * 0.75, 0.22, seed));
  s.swell(rugged(thick * 0.22, 0.62, seed + 4));
  if (cell < 1) s.swell(pitted(0.34, 0.75));
  const paint = living(hue, { second, glow, bands: 0.9 });
  return join(s.mesh({ paint, floor: -7 }), twigs.mesh(living(second, { glow, crust: 0 })));
}

/** Stacked tables on a leaning stem. */
function tables({ height, radius, seed, cell, hue, second }) {
  const s = new Sculpture({ min: [-radius * 1.5, -8, -radius * 1.5], max: [radius * 1.5, height + 2.5, radius * 1.5], cell });
  const roll = dice(seed);
  const bend = wander(seed, radius * 0.7);
  const stem = Array.from({ length: 9 }, (_, i) => bend([0, mix(-6, height - 0.6, i / 8), 0], i / 8));
  s.tube(stem, (t) => mix(radius * 0.32, radius * 0.13, t), { k: 1.6, za: 0.15, zb: 0.4 });
  foot(s, radius * 0.6, 1.5, seed);
  const levels = Math.round(height / 4);
  for (let i = 0; i < levels; i += 1) {
    const t = (i + 0.8) / levels;
    const [x, y, z] = stem[Math.min(8, Math.round(t * 8))];
    const a = i * 2.4 + roll(0, 0.6);
    const r = radius * mix(1, 0.62, t) * roll(0.72, 1.05);
    const off = r * 0.42;
    shelf(s, x + Math.cos(a) * off, mix(2.4, height, t) + (i === levels - 1 ? 0 : y * 0), z + Math.sin(a) * off, r, { thick: 0.42 + r * 0.045, k: 1.1 });
    s.limb([x, mix(2.4, height, t) - 2, z], [x + Math.cos(a) * off * 1.3, mix(2.4, height, t), z + Math.sin(a) * off * 1.3], 0.7, 0.45, { k: 1, za: 0.3 });
  }
  s.swell(rugged(1.1, 0.3, seed));
  if (cell < 0.8) s.swell(pitted(0.22, 1.1));
  return s.mesh({ paint: living(hue, { second, glow: 0.75 }), floor: -7 });
}

/** Sponges like organ pipes, open and lit from inside. */
function organ({ count, height, radius, spread, seed, cell, hue, second }) {
  const reach = spread + radius * 2.5;
  const s = new Sculpture({ min: [-reach, -8, -reach], max: [reach, height + 2, reach], cell });
  const roll = dice(seed);
  foot(s, spread * 0.8, 2, seed);
  const pipes = Array.from({ length: count }, (_, i) => {
    const a = i * 2.39996;
    const far = Math.sqrt((i + 0.3) / count);
    const x = Math.cos(a) * far * spread;
    const z = Math.sin(a) * far * spread;
    const h = height * mix(1, 0.34, far) * roll(0.8, 1.05);
    const r = radius * roll(0.66, 1.05);
    return { base: [x * 0.6, -4, z * 0.6], mid: [x * 0.8 + roll(-0.6, 0.6), h * 0.55, z * 0.8 + roll(-0.6, 0.6)], top: [x * 1.12, h, z * 1.12], r };
  });
  for (const { base, mid, top, r } of pipes) {
    s.limb(base, mid, r * 0.72, r * 0.8, { k: 0.9, za: 0.1, zb: 0.4 });
    s.limb(mid, top, r * 0.8, r * 1.12, { k: 0.9, za: 0.4, zb: 0.78 });
  }
  s.swell((x, y, z) => Math.sin(Math.atan2(z, x) * 9 + y * 0.5) * 0.1 + (noise(x * 0.6, y * 0.35, z * 0.6) - 0.5) * 0.7);
  for (const { mid, top, r } of pipes) {
    const up = top.map((v, i) => v + (v - mid[i]) * 0.4);
    s.carve(mid.map((v, i) => mix(v, top[i], 0.35)), up, r * 0.3, r * 1.02, cell, 1);
  }
  return s.mesh({ paint: living(hue, { second, glow: 1, bands: 1.4, crust: 0.25 }), floor: -7 });
}

function thicket({ height, seed, cell, hue, stems = 6, forks = 4, r = 0.95, spread = 0.75, base = 5 }) {
  const wide = height * 0.95;
  const s = new Sculpture({ min: [-wide, -8, -wide], max: [wide, height * 1.35, wide], cell });
  const roll = dice(seed);
  if (base) foot(s, base, 1.5, seed);
  const twigs = new Twigs(sidesFor(cell));
  for (let i = 0; i < stems; i += 1) {
    const a = (i / stems) * TAU + roll(0, 0.7);
    const lean = roll(0.25, 0.75);
    const l = Math.hypot(lean, 1);
    fork(twigs, [Math.cos(a) * base * 0.4, 0, Math.sin(a) * base * 0.4], [(Math.cos(a) * lean) / l, 1 / l, (Math.sin(a) * lean) / l], height * 0.3 * roll(0.85, 1.2), r, forks, roll, { spread, lift: 0.28 });
  }
  const paint = living(hue, { glow: 0.9, crust: 0.35 });
  return join(s.mesh({ paint, floor: -7 }), twigs.mesh(paint));
}

/** A sea fan: a net of branches in one plane. */
function fan({ height, seed, cell, hue, thick = 0.42, base = 2.6 }) {
  const s = new Sculpture({ min: [-height * 0.85, base ? -8 : -1, -3], max: [height * 0.85, height * 1.16, 3], cell });
  const roll = dice(seed);
  if (base) foot(s, base, 1.2, seed, { k: 1 });
  const fine = cell < (base ? 0.7 : 0.3);
  const twigs = new Twigs(fine ? 4 : 3);
  net(twigs, [0, -0.6, 0], [0, 1, 0], [1, 0, 0], height, thick * 1.7, base ? (fine ? 7 : 5) : (fine ? 5 : 3), roll);
  // The net is not quite flat.
  for (const { at } of twigs.points) at[2] += Math.sin(at[0] * 0.35 + at[1] * 0.2) * height * 0.045;
  const paint = living(hue, { glow: 0.8, crust: 0.1 });
  const web = twigs.mesh(paint);
  return base ? join(s.mesh({ paint, floor: -7 }), web) : web;
}

/** Winding ridges, as on a brain coral. */
const winding = (scale, seed) => (x, y, z) => Math.abs(Math.sin(fbm(x * scale + seed, y * scale, z * scale) * 34));

function brain({ radius, height, seed, cell, hue, second, crownFans = 0, scale = 0.075, deep = 0.75 }) {
  const s = new Sculpture({ min: [-radius * 1.4, -8, -radius * 1.4], max: [radius * 1.4, height + (crownFans ? 9 : 2), radius * 1.4], cell });
  const roll = dice(seed);
  foot(s, radius * 0.75, 0, seed, { k: 2 });
  s.blob([0, height * 0.18, 0], [radius, height * 0.82, radius * 0.92], { k: 2, z: 0.5 });
  for (let i = 0; i < 4; i += 1) {
    const a = roll(0, TAU);
    const r = radius * roll(0.35, 0.55);
    s.blob([Math.cos(a) * radius * 0.72, r * 0.35, Math.sin(a) * radius * 0.72], [r, r * 0.8, r], { k: 1.2, z: 0.5 });
  }
  const ridge = winding(scale, seed);
  s.swell((x, y, z, zone) => (zone > 0.3 ? ridge(x, y, z) * deep : 0) + rugged(1.6, 0.1, seed)(x, y, z));
  const twigs = new Twigs(sidesFor(cell));
  for (let i = 0; i < crownFans; i += 1) {
    const a = roll(0, TAU);
    const p = [Math.cos(a) * radius * 0.45, height * 0.86, Math.sin(a) * radius * 0.45];
    fork(twigs, p, [0, 1, 0], 2.3, 0.42, 3, roll, { spread: 0.7, lift: 0.4, k: 0.3 });
  }
  const skin = living(hue, { second, crust: 0.35 });
  const [low] = HUES[hue];
  return join(twigs.mesh(living(second ?? hue, { crust: 0, glow: 0.8 })), s.mesh({
    floor: -7,
    paint: (p) => {
      const { color } = skin(p);
      const valley = p.zone > 0.3 ? 1 - smooth(0.1, 0.6, ridge(p.x, p.y, p.z)) : 0;
      return { color: blend(color, low.map((v) => v * 0.6), valley * 0.85), glow: valley * 0.6 * smooth(-1, 2, p.y) };
    },
  }));
}

/** A long bank of old reef, for the lanes behind. */
function bank({ long, height, seed, cell, hue, second }) {
  const s = new Sculpture({ min: [-long / 2 - 8, -8, -16], max: [long / 2 + 8, height * 1.3, 16], cell });
  const roll = dice(seed);
  const n = Math.round(long / 7);
  for (let i = 0; i < n; i += 1) {
    const x = mix(-long / 2, long / 2, (i + 0.5) / n);
    const h = height * (0.45 + 0.6 * noise(i * 0.55 + seed, 3, 1)) * smooth(0, 0.22, Math.min(i + 0.6, n - i - 0.4) / n);
    s.blob([x, h * 0.32 - 1, roll(-2.5, 2.5)], [roll(6, 9), h * 0.68 + 1.5, roll(5, 9)], { k: 2.4, z: roll(0.1, 0.45) });
    if (roll() < 0.85) shelf(s, x + roll(-3, 3), h * roll(0.4, 0.95), roll(-8, 8), roll(3, 6), { thick: 0.7, k: 1.4 });
    if (roll() < 0.6) s.carve([x, h * 0.35, -20], [x + roll(-5, 5), h * 0.45, 20], roll(1, 2.4), roll(1, 2.4), 1.6);
  }
  const twigs = new Twigs(sidesFor(cell));
  for (let i = 0; i < 6; i += 1) {
    const x = roll(-0.4, 0.4) * long;
    fork(twigs, [x, height * 0.55, roll(-3, 3)], [0, 1, 0], height * 0.17, 0.7, 3, roll, { spread: 0.7, lift: 0.4 });
  }
  s.swell(rugged(3, 0.15, seed));
  if (cell < 1) s.swell(pitted(0.5, 0.55));
  return join(s.mesh({ paint: living(hue, { second, glow: 0.5, crust: 0.7 }), floor: -7 }), twigs.mesh(living(second, { glow: 0.5, crust: 0 })));
}

/** Stems of kelp wound around each other, held up by their own floats. */
function kelp({ height, stems, seed, cell, blades, spread = 2.4 }) {
  const reach = spread * 2.4;
  const s = new Sculpture({ min: [-reach, -8, -reach], max: [reach, height + 1, reach], cell });
  const roll = dice(seed);
  const [dark, green, pale] = [tone(0x3d4a1c), tone(0x7d8f2e), tone(0xc9cf6a)];
  const paths = Array.from({ length: stems }, (_, i) => (t) => {
    const a = (i / stems) * TAU + t * 4.4 + seed;
    const wide = spread * (0.35 + 0.65 * Math.abs(Math.sin(t * 4 + i))) * (1 - t * 0.35);
    return [Math.cos(a) * wide, mix(-7, height * mix(0.82, 1, ((i * 7) % 5) / 4), t), Math.sin(a) * wide];
  });
  for (const path of paths) {
    s.tube(Array.from({ length: 25 }, (_, i) => path(i / 24)), (t) => mix(0.62, 0.24, t), { k: 0.3, za: 0.2, zb: 0.5 });
  }
  s.blob([0, -6, 0], [spread * 1.7, 2.6, spread * 1.7], { k: 1.4 });
  // Leaves sit on their floats, which light up at night.
  const leaves = [];
  for (let i = 0; i < blades; i += 1) {
    const path = paths[i % stems];
    const t = mix(0.16, 0.99, (i + roll()) / blades);
    const at = path(t);
    const a = roll(0, TAU);
    const out = [Math.cos(a), 0, Math.sin(a)];
    const bulb = at.map((v, c) => v + out[c] * 0.75 + (c === 1 ? 0.3 : 0));
    s.limb(at, bulb, 0.14, 0.2, { k: 0.1, za: 0.5, zb: 0.8 });
    s.blob(bulb, [0.42, 0.52, 0.42], { k: 0.1, z: 1 });
    leaves.push({ bulb, out, long: roll(4.2, 7.4) * (cell > 0.5 ? 1.15 : 1), wide: roll(0.42, 0.72) * (cell > 0.5 ? 1.8 : 1), t });
  }
  const parts = cell > 0.5 ? 2 : 4;
  for (const { bulb, out, long, wide, t } of leaves) {
    const points = [];
    const across = [];
    for (let i = 0; i <= parts; i += 1) {
      const u = i / parts;
      const hang = 0.75 * u - 1.35 * u * u;
      points.push([bulb[0] + out[0] * long * u * 0.85, bulb[1] + long * hang * 0.62, bulb[2] + out[2] * long * u * 0.85]);
      const w = wide * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)) ** 0.7;
      const roll2 = Math.sin(u * 6 + t * 20) * 0.5;
      across.push([-out[2] * w, w * roll2, out[0] * w]);
    }
    const base = smooth(-4, height, bulb[1]);
    s.ribbon(points, across, {
      paint: (u, side) => blend(blend(dark, green, 0.35 + u * 0.7), pale, u * 0.45 + side * 0.06 + noise(t * 30, u * 3, 1) * 0.2),
      sway: (u) => Math.min(1, base * 0.55 + u * 0.42),
    });
  }
  return s.mesh({
    floor: -7.4, reach: 3,
    paint: ({ x, y, z, zone }) => ({
      color: zone > 0.9 ? blend(green, pale, 0.8) : blend(dark, green, zone * 1.3 + noise(x, y * 0.4, z) * 0.35),
      glow: smooth(0.9, 0.98, zone), sway: smooth(-4, height, y) * 0.55,
    }),
  });
}

/** The oldest coral of the reef: a tree as wide as a square, which lets its light go at night. */
function mother({ cell, seed = 77 }) {
  const s = new Sculpture({ min: [-46, -8, -46], max: [46, 80, 46], cell });
  const roll = dice(seed);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + roll(0, 0.4);
    const wide = roll(12, 19);
    s.tube([[Math.cos(a) * wide, -7, Math.sin(a) * wide], [Math.cos(a) * wide * 0.55, 1.5, Math.sin(a) * wide * 0.55], [Math.cos(a + 0.5) * 5, 12, Math.sin(a + 0.5) * 5], [Math.cos(a + 1.3) * 4, 26, Math.sin(a + 1.3) * 4], [Math.cos(a + 2) * 6, 37, Math.sin(a + 2) * 6]], (t) => mix(3.8, 2.4, t), { k: 2.6, za: 0, zb: 0.35 });
  }
  const canopy = [];
  for (let i = 0; i < 11; i += 1) {
    const a = i * 2.39996;
    const far = Math.sqrt((i + 0.4) / 11);
    const knee = [Math.cos(a) * (7 + far * 9), 44 + (1 - far) * 9, Math.sin(a) * (7 + far * 9)];
    const tip = [Math.cos(a) * far * 33, 53 + (1 - far * far) * 17, Math.sin(a) * far * 33];
    s.tube([[Math.cos(a) * 4, 33, Math.sin(a) * 4], knee, tip], (t) => mix(2.7, 1.1, t), { k: 2, za: 0.3, zb: 0.6 });
    canopy.push([tip, mix(11.5, 7.5, far)]);
    for (let j = 0; j < 3; j += 1) {
      const b = a + (j - 1) * 0.55;
      const side = [Math.cos(b) * far * 36 + roll(-2, 2), tip[1] - roll(2, 8), Math.sin(b) * far * 36 + roll(-2, 2)];
      s.tube([knee, side], (t) => mix(1.5, 0.7, t), { k: 1.4, za: 0.4, zb: 0.7 });
      canopy.push([side, roll(4.5, 7)]);
    }
  }
  for (const [[x, y, z], r] of canopy) shelf(s, x, y, z, r, { thick: 0.9 + r * 0.05, k: 1.5 });
  s.swell(rugged(2.2, 0.13, seed));
  s.swell(pitted(0.5, 0.42));
  // Curtains of threads under the tables.
  for (const [[x, y, z], r] of canopy) {
    for (let i = 0; i < 7; i += 1) {
      const a = roll(0, TAU);
      const d = r * roll(0.45, 0.92);
      const p = [x + Math.cos(a) * d, y - 0.7, z + Math.sin(a) * d];
      const long = roll(5, 14);
      const turn = roll(0, TAU);
      const w = 0.17;
      s.ribbon(Array.from({ length: 6 }, (_, k) => [p[0] + Math.sin(k * 0.9 + turn) * 0.4, p[1] - (long * k) / 5, p[2]]), Array.from({ length: 6 }, (_, k) => [Math.cos(turn) * w * (1 - k / 7), 0, Math.sin(turn) * w * (1 - k / 7)]), {
        paint: () => HUES.violet[2], sway: (t) => 0.1 + t * 0.55, glow: (t) => 0.35 + t * 0.6,
      });
    }
  }
  return s.mesh({ paint: living('violet', { second: 'azure', glow: 1, bands: 0.4, crust: 0.6 }), floor: -7, reach: 11 });
}

/** Small ones that live below the water, resting on y = 0. */
const small = {
  mound: (cell) => {
    const s = new Sculpture({ min: [-3, -1.5, -3], max: [3, 3, 3], cell });
    s.blob([0, 0, 0], [2.2, 1.9, 2.1], { z: 0.5 }).blob([1.3, -0.1, 0.8], [1.1, 1, 1.1], { z: 0.5, k: 0.4 });
    const ridge = winding(0.3, 4);
    s.swell((x, y, z) => ridge(x, y, z) * 0.18);
    return s.mesh({ floor: -1, paint: (p) => ({ color: blend(HUES.moss[1], HUES.moss[0], 1 - smooth(0.1, 0.6, ridge(p.x, p.y, p.z))), glow: 0.35 * (1 - smooth(0.1, 0.5, ridge(p.x, p.y, p.z))) }) });
  },
  bush: (cell) => {
    const s = new Twigs(cell < 0.5 ? 5 : 3);
    const roll = dice(12);
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.05;
      fork(s, [0, -0.6, 0], [Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6], 1.1, 0.26, cell < 0.5 ? 3 : 2, roll, { spread: 0.7, lift: 0.3, k: 0.12 });
    }
    return s.mesh(living('azure', { glow: 0.9, crust: 0 }));
  },
  table: (cell) => {
    const s = new Sculpture({ min: [-3.8, -1.5, -3.8], max: [3.8, 3, 3.8], cell });
    s.limb([0, -1.5, 0], [0.3, 1.2, 0.1], 0.8, 0.5, { za: 0.1 });
    shelf(s, 0.4, 1.5, 0.1, 3, { thick: 0.34, k: 0.5 });
    shelf(s, -0.9, 0.5, -0.8, 1.9, { thick: 0.3, k: 0.4 });
    s.swell(pitted(0.18, 1.7));
    return s.mesh({ floor: -1, paint: living('violet', { glow: 0.7, crust: 0 }) });
  },
  pipes: (cell) => {
    const s = new Sculpture({ min: [-2.6, -1.5, -2.6], max: [2.6, 4.4, 2.6], cell });
    const roll = dice(5);
    const list = Array.from({ length: 7 }, (_, i) => ({ x: Math.cos(i * 2.4) * Math.sqrt(i) * 0.6, z: Math.sin(i * 2.4) * Math.sqrt(i) * 0.6, h: roll(1.6, 3.6) }));
    for (const { x, z, h } of list) s.limb([x * 0.7, -1, z * 0.7], [x * 1.2, h, z * 1.2], 0.34, 0.56, { za: 0.2, zb: 0.8, k: 0.2 });
    for (const { x, z, h } of list) s.carve([x, h * 0.5, z], [x * 1.25, h + 0.5, z * 1.25], 0.16, 0.42, 0.15, 1);
    return s.mesh({ floor: -1, paint: living('teal', { glow: 1, crust: 0 }) });
  },
  fan: (cell) => fan({ height: 3.4, seed: 9, cell, hue: 'lilac', thick: 0.1, base: 0 }),
  stone: (cell) => {
    const s = new Sculpture({ min: [-4, -2, -4], max: [4, 3, 4], cell });
    s.blob([0, 0, 0], [2.8, 1.5, 2.2], { z: 0.2 }).blob([-1.2, 0.5, 0.9], [1.4, 1.1, 1.3], { z: 0.3, k: 0.6 });
    s.swell(rugged(1.1, 0.7, 3));
    return s.mesh({ floor: -1.2, paint: living('bone', { crust: 0.4, second: 'indigo' }) });
  },
};

/** name: [build(detail), finest cell near, coarser factor of the light version] */
export const CORALS = {
  archWide: [(cell) => archway({ half: 23, crown: 27, thick: 4.4, seed: 3, cell, hue: 'shell', second: 'lilac', fringe: 7, crests: 6 }), 0.75, 2.6],
  archTall: [(cell) => archway({ half: 14, crown: 34, thick: 4, seed: 8, cell, hue: 'lilac', second: 'shell', depth: 0.8, crests: 5 }), 0.75, 2.6],
  // Spans the whole channel, far above any flight.
  nave: [(cell) => archway({ half: 43, crown: 55, thick: 5.6, seed: 14, cell, hue: 'lilac', second: 'azure', depth: 0.95, glow: 1, fringe: 22, crests: 12 }), 1.3, 2.2],
  tables: [(cell) => tables({ height: 25, radius: 8.6, seed: 4, cell, hue: 'azure', second: 'shell' }), 0.56, 2.8],
  tablesTall: [(cell) => tables({ height: 36, radius: 10, seed: 21, cell, hue: 'violet', second: 'teal' }), 0.62, 2.7],
  organ: [(cell) => organ({ count: 9, height: 23, radius: 2.5, spread: 6, seed: 6, cell, hue: 'teal', second: 'violet' }), 0.55, 2.6],
  organTall: [(cell) => organ({ count: 6, height: 38, radius: 3.4, spread: 7, seed: 16, cell, hue: 'indigo', second: 'lilac' }), 0.6, 2.5],
  thicket: [(cell) => thicket({ height: 14, seed: 2, cell, hue: 'shell' }), 0.48, 2.6],
  fan: [(cell) => fan({ height: 17, seed: 5, cell, hue: 'violet' }), 0.4, 2.6],
  brain: [(cell) => brain({ radius: 12, height: 13, seed: 7, cell, hue: 'moss', second: 'teal', crownFans: 5 }), 0.62, 2.8],
  brainSmall: [(cell) => brain({ radius: 7, height: 8, seed: 19, cell, hue: 'azure', scale: 0.11, deep: 0.55 }), 0.48, 2.8],
  bankA: [(cell) => bank({ long: 74, height: 24, seed: 5, cell, hue: 'bone', second: 'rose' }), 1, 3],
  bankB: [(cell) => bank({ long: 86, height: 33, seed: 9, cell, hue: 'indigo', second: 'rose' }), 1.1, 3],
  kelp: [(cell) => kelp({ height: 44, stems: 5, seed: 1, cell, blades: 84 }), 0.34, 2.4],
  kelpHigh: [(cell) => kelp({ height: 62, stems: 7, seed: 5, cell, blades: 120, spread: 3.4 }), 0.38, 2.4],
  mother: [(cell) => mother({ cell }), 1, 2.3],
  ...Object.fromEntries(Object.entries(small).map(([name, build]) => [`${name}Low`, [build, name === 'fan' ? 0.17 : 0.28, 2]])),
};

/** What grows on the large ones: how much, how large in metres, in which hues. */
const COVER = {
  archWide: { count: 63, size: [1, 3], hues: ['lilac', 'teal', 'bone', 'azure'] },
  archTall: { count: 56, size: [1, 2.8], hues: ['shell', 'azure', 'teal'] },
  nave: { count: 56, size: [1.4, 4.2], hues: ['azure', 'shell', 'lilac'] },
  tables: { count: 24, size: [0.8, 1.9], hues: ['shell', 'lilac', 'moss'] },
  tablesTall: { count: 31, size: [0.9, 2.2], hues: ['teal', 'azure', 'bone'] },
  organ: { count: 15, size: [0.8, 1.8], high: 9, hues: ['shell', 'violet', 'moss'] },
  organTall: { count: 21, size: [0.9, 2.2], high: 14, hues: ['azure', 'shell', 'teal'] },
  brain: { count: 14, size: [0.8, 2], hues: ['azure', 'shell', 'lilac'] },
  bankA: { count: 49, size: [1.4, 4], hues: ['lilac', 'azure', 'moss'] },
  bankB: { count: 49, size: [1.6, 4.4], hues: ['teal', 'lilac', 'bone'] },
  mother: { count: 63, size: [1.4, 4], hues: ['azure', 'lilac', 'teal'] },
  bow: { count: 32, size: [0.9, 2.4], hues: ['teal', 'lilac', 'shell'] },
  stern: { count: 32, size: [0.9, 2.4], hues: ['azure', 'shell', 'teal'] },
  galleon: { count: 24, size: [0.6, 1.6], hues: ['teal', 'shell', 'lilac'] },
};

/** Cover a model, and its light version at the same places. */
export function cover(name, near, far) {
  const wanted = COVER[name];
  if (!wanted) return { near, far };
  const { hues, count, size, high } = wanted;
  const spots = scatter(near, { count, size, high, seed: name.length * 31 + count, gap: size[1] * 0.75 });
  const paints = hues.map((hue) => living(hue, { crust: 0, glow: 0.85 }));
  return { near: overgrow(near, spots, paints, true), far: overgrow(far, spots, paints, false) };
}
