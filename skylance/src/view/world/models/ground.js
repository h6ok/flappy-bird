/** Rock and land: stratified stacks, arches, islands and cliff walls. */
import * as THREE from 'three';
import { ROCK, hash, noise2, part, roughen } from '../shaping.js';

const TAU = Math.PI * 2;
const tone = new THREE.Color();
const other = new THREE.Color();
const FOAM = 0xfff6e4;
const DAMP = 0x8d6f58;
const SAND = [0xf2dcae, 0xe9cd98];
const GRASS = [0x6f9d3d, 0x86ae48, 0x9dbf57, 0x5b8a3a];
const SOIL = 0xa9764a;
const STRATA = {
  warm: [0xe3bd92, 0xcf9d72, 0xf0d2a8, 0xbd8661, 0xdcae82],
  pale: [0xefe0c6, 0xdcc6a4, 0xf8eed8, 0xc9ae8b, 0xe6d3b2],
};

/** Paint by layer height and slope: surf, damp rock, strata, grass on flats, sand on beaches. */
export function paintLand({ seed = 1, sand = 0, grassFrom = 3, tones = 'warm' } = {}) {
  const strata = STRATA[tones];
  return ({ x, y, z }, normal) => {
    if (y < 0.5) return FOAM;
    if (normal.y > 0.5 && y < sand) return SAND[noise2(x * 0.2 + seed, z * 0.2) > 0.5 ? 1 : 0];
    if (normal.y > 0.7 && y > grassFrom) return GRASS[Math.floor(noise2(x * 0.16 + seed * 3, z * 0.16 + 7) * 3.99)];
    if (y < 1.7) return DAMP;
    if (normal.y > 0.35 && y > grassFrom && noise2(x * 0.3, z * 0.3 + seed) > 0.55) return SOIL;
    // Beds blend into each other, so the edge of one never cuts a row of faces into patches.
    const level = y * 0.42 + noise2(x * 0.03 + seed, z * 0.03) * 1.2;
    const layer = Math.floor(level);
    const bed = (n) => strata[Math.floor(hash(n, seed) * strata.length)];
    return tone.set(bed(layer)).lerp(other.set(bed(layer + 1)), THREE.MathUtils.smoothstep(level - layer, 0.3, 0.9));
  };
}

/** Irregular coast line: radius factor per angle, chiselled into bays and points. */
export const coastline = (seed, rough = 0.34) => (angle) =>
  1 - rough / 2 + rough * noise2(Math.cos(angle) * 1.7 + seed * 7.3 + 20, Math.sin(angle) * 1.7 + seed * 3.1 + 20)
  + rough * 0.3 * (noise2(Math.cos(angle) * 5 + seed, Math.sin(angle) * 5 + 40) - 0.5);

/**
 * A closed shape from stacked rings, listed from the bottom edge to the top.
 * @param {{ r: number, y: number, x?: number, z?: number, jag?: number }[]} list
 *   `jag` lets every point of the ring hang down by up to that much
 * @param {{ sides: number, seed: number, outline?: (angle: number) => number,
 *   lift?: (angle: number, y: number, r: number) => number, stretch?: [number, number], rough?: number }} options
 */
export function rings(list, { sides, seed, outline = () => 1, stretch = [1, 1], lift = (_, y) => y, rough = 0.12 }) {
  const positions = [];
  const index = [];
  let quads = 0;
  list.forEach(({ r, y, x = 0, z = 0, jag = 0 }, i) => {
    for (let s = 0; s < sides; s += 1) {
      const angle = ((s + (hash(s, seed) - 0.5) * 0.5) / sides) * TAU;
      const d = r * outline(angle) * (1 + (hash(s + i * 31, seed + 5) - 0.5) * rough);
      positions.push(x + Math.cos(angle) * d * stretch[0], lift(angle, y, r) - hash(s * 3 + i, seed + 9) * jag, z + Math.sin(angle) * d * stretch[1]);
      if (!i) continue;
      const here = i * sides + s;
      const next = i * sides + ((s + 1) % sides);
      const [low, lowNext] = [here - sides, next - sides];
      if (r < 0.01) {
        index.push(low, here, lowNext);
        continue;
      }
      quads += 1;
      if ((s + i) % 2) index.push(low, here, lowNext, here, next, lowNext);
      else index.push(low, here, next, low, next, lowNext);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.userData.quads = quads; // the closing fan comes last
  return geometry;
}

/** Add rings where the profile crosses the given heights, so paint changes along clean lines. */
function cutAt(list, heights) {
  const out = [list[0]];
  for (let i = 1; i < list.length; i += 1) {
    const [low, high] = [list[i - 1], list[i]];
    for (const y of heights) {
      if (low.y >= y - 0.15 || high.y <= y + 0.15) continue;
      const t = (y - low.y) / (high.y - low.y);
      const mix = (key) => (low[key] ?? 0) + ((high[key] ?? 0) - (low[key] ?? 0)) * t;
      out.push({ r: mix('r'), y, x: mix('x'), z: mix('z') });
    }
    out.push(high);
  }
  return out;
}

/** Turf that bulges over an edge and hangs down in tongues. */
function turf(x, y, z, r, options) {
  return part(rings([
    { r: r * 0.94, y: y - 0.5, jag: 2, x, z }, { r: r * 1.1, y: y - 0.1, jag: 0.5, x, z },
    { r: r * 0.95, y: y + 0.55, x, z }, { r: r * 0.5, y: y + 1.1, x, z }, { r: 0, y: y + 1.3, x, z },
  ], options), (c, n) => (n.y > 0.55 ? GRASS[Math.floor(noise2(c.x * 0.5, c.z * 0.5) * 3.99)] : GRASS[3]), { seed: options.seed });
}

/**
 * A wave-cut rock column of hard and soft layers with ledges between them.
 * @param {{ x?: number, z?: number, base?: number, height: number, radius: number, seed: number,
 *   sides?: number, taper?: number, lean?: [number, number], stretch?: [number, number],
 *   cap?: boolean, tones?: string, waist?: number, layers?: number }} options
 */
export function rock({
  x = 0, z = 0, base = -3, height, radius, seed, sides = 13, taper = 0.72, lean = [0, 0],
  stretch = [1, 1], cap = true, tones = 'warm', waist = 0.22, layers = Math.round(height / 3.2) + 2,
}) {
  const list = [];
  const outline = coastline(seed, 0.5);
  const span = height - base;
  let y = base;
  let last = 1;
  for (let i = 0; i < layers; i += 1) {
    const top = i === layers - 1 ? height : base + span * ((i + 0.75 + hash(i, seed) * 0.5) / layers);
    const t = (y + top) / 2 / height;
    const eaten = base < 0 ? waist * Math.max(0, 1 - Math.abs(y - 1.5) / 5) : 0;
    const size = radius * (1 + (taper - 1) * Math.max(0, t)) * (1 - eaten) * (0.86 + hash(i, seed + 2) * 0.26);
    const shift = (h) => ({ x: x + lean[0] * Math.max(0, h / height), z: z + lean[1] * Math.max(0, h / height) });
    list.push({ r: size * 0.95, y: y + 0.12, ...shift(y) }, { r: size, y: top - 0.25, jag: 0.3, ...shift(top) });
    y = top;
    last = size;
  }
  const end = { x: x + lean[0], z: z + lean[1] };
  list.push({ r: last * 0.86, y: height, ...end }, { r: last * 0.4, y: height + 0.3, ...end }, { r: 0, y: height + 0.4, ...end });
  const options = { sides, seed, outline, stretch };
  const pieces = [part(roughen(rings(cutAt(list, [0.5, 1.7]), options), radius * 0.02, seed), paintLand({ seed, grassFrom: 1e3, tones }), { seed, vary: 0.05, glow: ROCK })];
  if (cap) pieces.push(turf(end.x, height, end.z, last * 0.96, options));
  return pieces;
}

/** Boulders awash around the foot of something. */
export function boulders(count, spread, size, seed) {
  return Array.from({ length: count }, (_, i) => {
    const angle = hash(i, seed) * TAU;
    const d = spread * (0.85 + hash(i, seed + 1) * 0.4);
    const r = size * (0.5 + hash(i, seed + 2));
    const stone = roughen(new THREE.IcosahedronGeometry(r, 0).scale(1.2, 0.85, 1), r * 0.16, seed + i);
    return part(stone.translate(Math.cos(angle) * d, r * 0.15, Math.sin(angle) * d), paintLand({ seed: i, grassFrom: 1e3 }), { seed: i, glow: ROCK });
  });
}

/**
 * Terraced land. `steps` lists plateaus from the shore inwards as
 * [radius fraction, height]; walls between them are broken into strata.
 * @returns {{ part: THREE.BufferGeometry, heightAt: (x: number, z: number) => number }}
 */
export function land({ radius, steps, seed, sides = 30, beach = 0.12, stretch = [1, 1], tones = 'warm', rough = 0.34, roll = 0.8, fine = 1 }) {
  const outline = coastline(seed, rough);
  // Terraces rise and dip along the coast instead of running level.
  const lift = (angle, y, r) => (y < 3 ? y : 3 + (y - 3) * (1 + roll * Math.min(1, (r / radius) * 2) * (noise2(Math.cos(angle) * 1.3 + seed * 5 + 30, Math.sin(angle) * 1.3 + seed + 30) - 0.5)));
  const sandy = beach > 0;
  const list = sandy
    ? [{ r: 1.05, y: -2.4 }, { r: 1, y: 0.1 }, { r: 1 - beach * 0.4, y: 1 }, { r: 1 - beach, y: 1.9 }]
    : [{ r: 1.02, y: -3 }, { r: 1, y: 0.6 }];
  steps.forEach(([r, y], i) => {
    const from = list[list.length - 1];
    const rise = y - from.y;
    const foot = Math.min(from.r - 0.012, r + 0.055);
    const cuts = Math.max(1, Math.round((rise / 4.2) * fine));
    if (from.r - foot > 0.03) list.push({ r: foot, y: from.y + 0.5 });
    // Each stratum steps in a little and overhangs the one below.
    for (let c = 0; c < cuts; c += 1) {
      const [a, b] = [c / cuts, (c + 1) / cuts];
      const low = from.y + 0.5 + (rise - 0.5) * a;
      const high = from.y + 0.5 + (rise - 0.5) * b;
      if (c % 2) list.push({ r: foot + (r - foot) * a - 0.006, y: low + 0.1 });
      list.push({ r: foot + (r - foot) * b + 0.008 * hash(c, seed + i), y: high, jag: 0.5 });
    }
    list.push({ r: r - 0.03, y: y + 0.35 });
  });
  const { r, y } = list[list.length - 1];
  if (fine >= 1) list.push({ r: r * 0.72, y: y + 0.5 }, { r: r * 0.42, y: y + 0.9 });
  else list.push({ r: r * 0.5, y: y + 0.8 });
  list.push({ r: 0, y: y + 1.1 });

  const heightAt = (px, pz) => {
    const angle = Math.atan2(pz / stretch[1], px / stretch[0]);
    const f = Math.hypot(px / stretch[0], pz / stretch[1]) / (radius * outline(angle));
    for (let i = 1; i < list.length; i += 1) {
      const [low, high] = [list[i - 1], list[i]];
      if (f <= low.r && f >= high.r) return lift(angle, low.y + ((low.r - f) / (low.r - high.r || 1)) * (high.y - low.y), f * radius);
    }
    return f > 1 ? -3 : lift(angle, y, 0);
  };
  const shape = rings(cutAt(list, sandy ? [] : [1.7]).map((ring) => ({ ...ring, r: ring.r * radius })), { sides, seed, outline, stretch, lift, rough: 0.05 });
  const paint = paintLand({ seed, sand: sandy ? 2.7 : 0, grassFrom: 2.7, tones });
  return { part: part(shape, paint, { seed, vary: 0.04, glow: ROCK }), heightAt };
}
