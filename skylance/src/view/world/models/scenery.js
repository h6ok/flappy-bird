/**
 * Low-poly scenery models. Every factory returns one merged geometry standing at
 * the origin with the waterline at y = 0. `SCENERY` at the end is what the
 * placement code uses; swap an entry there to replace a model.
 */
import * as THREE from 'three';
import { assemble, box, column, hash, noise2, part, roughen } from '../shaping.js';

const SAND = 0xf0d9a8;
const WET = 0xfff3dc;
const GRASS = [0x7ea648, 0x95b455, 0x668f42];
const ROCK = [0xd9b48c, 0xc79c78, 0xe6c9a2];
const PLASTER = [0xfff4e2, 0xfbe3c4, 0xf7d3b4];
const ROOF = [0xd8693f, 0xc9583a, 0xe07c4b];
const STONE = [0xe4d2b4, 0xd3bd9c];
const pick = (list, n) => list[Math.floor(hash(n, 77) * list.length)];

/** Paint land by height and slope: surf, sand, grass on flats, rock on faces. */
const land = (sandTop) => ({ x, y, z }, normal) => {
  if (y < 0.55) return WET;
  if (y < sandTop) return SAND;
  const n = noise2(x * 0.12 + 40, z * 0.12 + 40);
  if (normal.y > 0.66) return GRASS[n < 0.4 ? 2 : n < 0.62 ? 0 : 1];
  return ROCK[Math.floor(noise2(x * 0.1, y * 0.35 + 9) * 2.99)];
};

/**
 * An island as a polar height field.
 * @returns {{ part: THREE.BufferGeometry, heightAt: (x: number, z: number) => number }}
 */
function island({ radius, height, seed, beach = 0.16, cliff = 0.5, rings = 9, sides = 22 }) {
  const heightAt = (x, z) => {
    const angle = Math.atan2(z, x);
    const edge = radius * (0.72 + 0.34 * noise2(Math.cos(angle) * 1.4 + seed * 7.3, Math.sin(angle) * 1.4 + seed * 3.1));
    const r = Math.hypot(x, z) / edge; // 1 at the shoreline
    if (r > 1 - beach) return ((1 - r) / beach) * 1.7;
    const t = (1 - beach - r) / (1 - beach);
    const rise = Math.min(1, t / cliff) ** 0.7;
    const bumps = 0.62 + 0.6 * noise2(x * 0.075 + seed * 5, z * 0.075 + seed * 9);
    return 1.7 + height * rise * bumps;
  };
  const positions = [0, heightAt(0, 0), 0];
  const index = [];
  for (let r = 1; r <= rings; r += 1) {
    for (let s = 0; s < sides; s += 1) {
      const angle = ((s + (r % 2) * 0.5) / sides) * Math.PI * 2;
      const d = (r / rings) * radius * 1.14;
      const x = Math.cos(angle) * d;
      const z = Math.sin(angle) * d;
      positions.push(x, Math.max(-2.5, heightAt(x, z)), z);
      const here = 1 + (r - 1) * sides + s;
      const next = 1 + (r - 1) * sides + ((s + 1) % sides);
      if (r === 1) { index.push(0, next, here); continue; }
      const inner = here - sides;
      const innerNext = next - sides;
      if (r % 2) index.push(inner, innerNext, here, innerNext, next, here);
      else index.push(inner, next, here, inner, innerNext, next);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setIndex(index);
  return { part: part(roughen(mesh, 0.35, seed), land(2.4), { seed }), heightAt };
}

function palm(x, y, z, size, seed) {
  const parts = [];
  const lean = (hash(seed, 1) - 0.5) * 0.5;
  const turn = hash(seed, 2) * 6.28;
  let px = x;
  let pz = z;
  const step = size / 4;
  for (let i = 0; i < 4; i += 1) {
    const dx = Math.cos(turn) * lean * step * (i * 0.6 + 0.4);
    const dz = Math.sin(turn) * lean * step * (i * 0.6 + 0.4);
    const trunk = new THREE.CylinderGeometry(size * (0.034 - i * 0.004), size * (0.042 - i * 0.004), step, 5, 1, true);
    trunk.applyMatrix4(new THREE.Matrix4().makeShear(0, dx / step, 0, 0, 0, dz / step).transpose());
    parts.push(part(trunk.translate(px + dx / 2, y + step * (i + 0.5), pz + dz / 2), i % 2 ? 0x9c7350 : 0xb08660));
    px += dx;
    pz += dz;
  }
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + hash(seed, i + 5) * 0.5;
    const length = size * (0.46 + hash(seed, i + 20) * 0.12);
    // A drooping frond: a folded strip that narrows to its tip.
    const frond = new THREE.PlaneGeometry(length * 0.34, length, 2, 3).rotateX(-Math.PI / 2).translate(0, 0, length / 2);
    const { position } = frond.attributes;
    for (let v = 0; v < position.count; v += 1) {
      const t = position.getZ(v) / length;
      const side = position.getX(v) * (0.5 + 2.2 * t * (1 - t)) * (1 - t * 0.6);
      position.setXYZ(v, side, Math.sin(t * 2.3) * length * 0.26 - t * t * length * 0.62 - Math.abs(side) * 0.5, position.getZ(v));
    }
    const double = frond.toNonIndexed();
    const back = double.clone();
    const flip = back.attributes.position;
    for (let v = 0; v < flip.count; v += 3) {
      const [a, b, c] = [flip.getX(v), flip.getY(v), flip.getZ(v)];
      flip.setXYZ(v, flip.getX(v + 1), flip.getY(v + 1), flip.getZ(v + 1));
      flip.setXYZ(v + 1, a, b, c);
    }
    for (const face of [double, back]) {
      parts.push(part(face.rotateY(angle).translate(px, y + size, pz), i % 2 ? 0x5f9a45 : 0x7bb152, { vary: 0.12, seed: seed + i }));
    }
  }
  return parts;
}

function cypress(x, y, z, size, seed) {
  const crown = roughen(new THREE.ConeGeometry(size * 0.15, size, 6, 3), size * 0.018, seed);
  return [part(crown.translate(x, y + size * 0.52, z), pick([0x3f6b41, 0x4c7a45, 0x35603f], seed), { seed })];
}

function bush(x, y, z, size, seed) {
  const ball = roughen(new THREE.IcosahedronGeometry(size, 0).scale(1.15, 0.8, 1), size * 0.12, seed);
  return [part(ball.translate(x, y + size * 0.4, z), pick([0x5f8f45, 0x7fa54c, 0x4f8048], seed), { seed })];
}

function house(x, y, z, w, h, d, turn, seed) {
  const wall = pick(PLASTER, seed);
  const roof = pick(ROOF, seed + 9);
  const pieces = [
    part(box(w, h + 3, d, 0, h / 2 - 1.5, 0), wall),
    part(new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(w * 0.8, h * 0.34, d * 0.8).translate(0, h * 1.17, 0), roof),
  ];
  for (let i = 0; i < 3; i += 1) {
    const wx = (i - 1) * w * 0.3;
    pieces.push(part(box(w * 0.13, h * 0.24, d + 0.16, wx, h * 0.62, 0), i === hash(seed, 3) * 3 | 0 ? 0xffcf7a : 0x587a96, { glow: 0.15 }));
  }
  return pieces.map((p) => p.rotateY(turn).translate(x, y, z));
}

/** Scatter over an island: calls `add(x, y, z, seed)` for spots in a height band. */
function scatter(heightAt, radius, count, [low, high], seed, add) {
  const parts = [];
  for (let i = 0, tries = 0; i < count && tries < count * 14; tries += 1) {
    const angle = hash(seed, tries) * 6.28;
    const d = Math.sqrt(hash(seed + 1, tries)) * radius;
    const x = Math.cos(angle) * d;
    const z = Math.sin(angle) * d;
    const y = heightAt(x, z);
    if (y < low || y > high) continue;
    parts.push(...add(x, y - 0.4, z, seed * 31 + tries));
    i += 1;
  }
  return parts;
}

/** A low sandy island with palms. */
function palmIsland(seed) {
  const radius = 26;
  const { part: ground, heightAt } = island({ radius, height: 6, seed, beach: 0.34, cliff: 0.8, rings: 8, sides: 20 });
  return assemble([
    ground,
    ...scatter(heightAt, radius, 9, [1, 7], seed, (x, y, z, s) => palm(x, y, z, 9 + hash(s, 4) * 6, s)),
    ...scatter(heightAt, radius, 9, [2.2, 9], seed + 3, (x, y, z, s) => bush(x, y, z, 1.2 + hash(s) * 1.4, s)),
  ]);
}

/** White limestone cliffs with a lighthouse. */
function lighthouseCliff(seed) {
  const radius = 34;
  const { part: ground, heightAt } = island({ radius, height: 26, seed, beach: 0.1, cliff: 0.2, rings: 10, sides: 24 });
  const y = heightAt(0, 0) - 1;
  return assemble([
    ground,
    part(column(2.1, 3, 17, 10, 0, y, 0), ({ y: h }) => (Math.floor((h - y) / 3.6) % 2 ? 0xd9553f : 0xfff6ea), { vary: 0.03 }),
    ...[0, 1, 2, 3].map((i) => part(column(2.5 - i * 0.2, 2.65 - i * 0.2, 3.4, 10, 0, y + i * 3.6 + 0.6, 0), i % 2 ? 0xd9553f : 0xfff6ea, { vary: 0.03 })),
    part(column(3, 2.4, 0.8, 10, 0, y + 17, 0), 0x5b6b82),
    part(column(1.5, 1.5, 2.4, 8, 0, y + 17.8, 0), 0xffe2a0, { glow: 2.6 }),
    part(column(0.1, 2.2, 1.8, 10, 0, y + 20.2, 0), 0xc9583a),
    ...house(7, heightAt(7, 4) - 0.6, 4, 7, 4, 5, 0.4, seed),
    ...scatter(heightAt, radius * 0.6, 10, [12, 60], seed, (x, h, z, s) => cypress(x, h, z, 5 + hash(s) * 5, s)),
    ...scatter(heightAt, radius * 0.8, 12, [10, 60], seed + 2, (x, h, z, s) => bush(x, h, z, 1.4 + hash(s) * 1.6, s)),
  ]);
}

/** A terraced fishing village with a bell tower. */
function village(seed) {
  const radius = 38;
  const { part: ground, heightAt } = island({ radius, height: 19, seed, beach: 0.14, cliff: 0.85, rings: 10, sides: 24 });
  const parts = [ground];
  let n = 0;
  for (let ring = 0; ring < 4; ring += 1) {
    const d = 5 + ring * 6.2;
    const count = 4 + ring * 4;
    for (let i = 0; i < count; i += 1, n += 1) {
      if (hash(seed, n) < 0.16) continue;
      const angle = (i / count) * 6.28 + ring * 0.4 + hash(seed + 4, n) * 0.2;
      const x = Math.cos(angle) * d;
      const z = Math.sin(angle) * d;
      const y = heightAt(x, z);
      if (y < 2.4) continue;
      parts.push(...house(x, y, z, 4.2 + hash(n, 1) * 2, 3.4 + hash(n, 2) * 3.6, 4 + hash(n, 3), -angle + Math.PI / 2, seed * 50 + n));
    }
  }
  const top = heightAt(0, 0);
  parts.push(
    part(box(4, 16, 4, 0, top + 6, 0), PLASTER[1]),
    part(box(4.6, 0.8, 4.6, 0, top + 14, 0), 0xe6c9a2),
    part(box(2.2, 2.2, 4.1, 0, top + 11.6, 0), 0x4b5f7c),
    part(new THREE.ConeGeometry(3.1, 4.5, 4).rotateY(Math.PI / 4).translate(0, top + 16.6, 0), ROOF[0]),
    ...scatter(heightAt, radius * 0.85, 12, [2.5, 40], seed + 6, (x, y, z, s) => cypress(x, y, z, 5 + hash(s) * 4, s)),
  );
  return assemble(parts);
}

/** Broken colonnade of a drowned temple. */
function temple(seed) {
  const radius = 25;
  const { part: ground, heightAt } = island({ radius, height: 5, seed, beach: 0.3, cliff: 0.4, rings: 7, sides: 20 });
  const base = heightAt(0, 0) + 0.4;
  const parts = [
    ground,
    part(box(26, 3, 15, 0, base - 0.8, 0), STONE[1]),
    part(box(23, 1, 12.5, 0, base + 1.2, 0), STONE[0]),
  ];
  for (let i = 0; i < 6; i += 1) {
    for (const z of [-4.8, 4.8]) {
      const x = -9.5 + i * 3.8;
      const whole = hash(seed + i, z > 0 ? 1 : 2) > 0.35;
      const height = whole ? 9 : 2.5 + hash(seed, i) * 4;
      parts.push(part(column(0.72, 0.88, height, 8, x, base + 1.7, z), STONE[0]));
      parts.push(part(box(2.1, 0.6, 2.1, x, base + 1.9, z), STONE[1]));
      if (whole) parts.push(part(box(2.2, 0.8, 2.2, x, base + 11, z), STONE[1]));
    }
  }
  parts.push(
    part(box(12, 1.6, 2.4, -4, base + 12.2, 4.8), STONE[0]),
    part(box(8, 1.6, 2.4, 5.5, base + 12.2, -4.8), STONE[0]),
    part(box(2.4, 1.4, 12, -9.5, base + 12.2, 0), STONE[0]),
    part(column(0.8, 0.8, 7, 8).rotateZ(Math.PI / 2 - 0.12).translate(12, base, 9), STONE[0]),
    ...scatter(heightAt, radius, 8, [1.6, 9], seed, (x, y, z, s) => (Math.abs(x) < 14 && Math.abs(z) < 8 ? [] : cypress(x, y, z, 6 + hash(s) * 4, s))),
    ...scatter(heightAt, radius, 8, [1.4, 9], seed + 8, (x, y, z, s) => (Math.abs(x) < 14 && Math.abs(z) < 8 ? [] : bush(x, y, z, 1.4, s))),
  );
  return assemble(parts);
}

function stack(x, z, radius, height, seed) {
  const levels = 7;
  const geometry = new THREE.CylinderGeometry(radius * 0.6, radius, height + 4, 9, levels);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i) + (height + 4) / 2 - 4;
    const t = y / height;
    // Waves cut a waist, strata bulge above it.
    const waist = 0.78 + 0.3 * Math.min(1, Math.abs(t - 0.16) * 4) + 0.2 * (noise2(t * 9, seed * 3) - 0.5);
    const angle = Math.atan2(position.getZ(i), position.getX(i));
    const lump = 0.85 + 0.4 * noise2(Math.cos(angle) * 1.6 + seed * 11, Math.sin(angle) * 1.6 + t * 1.5);
    position.setXYZ(i, position.getX(i) * waist * lump, y, position.getZ(i) * waist * lump);
  }
  return part(roughen(geometry, radius * 0.05, seed).translate(x, 0, z), (c, n) => {
    if (c.y < 0.7) return WET;
    if (n.y > 0.6 && c.y > height * 0.6) return GRASS[seed % 3];
    return ROCK[Math.floor(noise2(c.y * 0.42, seed) * 2.99)];
  }, { seed, vary: 0.08 });
}

/** A cluster of wave-cut sea stacks. */
function seaStacks(seed) {
  return assemble([
    stack(0, 0, 6, 24, seed), stack(8.5, 5, 3.6, 13, seed + 1), stack(-7, 6, 2.8, 8, seed + 2),
    ...bush(0.5, 23.6, 0, 2.2, seed), ...bush(-1.6, 23.4, 1.4, 1.5, seed + 1), ...bush(8.5, 12.8, 5, 1.4, seed + 2),
  ]);
}

/** A natural rock arch. */
function seaArch(seed) {
  const half = new THREE.TorusGeometry(11, 4.2, 7, 11, Math.PI);
  const { position } = half.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const lump = 0.86 + 0.34 * noise2(position.getX(i) * 0.3 + seed, y * 0.3 + seed * 3);
    position.setXYZ(i, position.getX(i) * lump, y * 1.35 * lump + (y > 8 ? 1.5 : 0), position.getZ(i) * 1.25 * lump);
  }
  return assemble([
    part(roughen(half, 0.35, seed), (c, n) => {
      if (n.y > 0.62 && c.y > 13) return GRASS[1];
      return ROCK[Math.floor(noise2(c.y * 0.4, 3) * 2.99)];
    }, { seed, vary: 0.08 }),
    stack(-11, 0, 6.4, 7, seed + 3), stack(11, 0, 6, 6, seed + 4), stack(17, 6, 3, 9, seed + 5),
    ...bush(1, 20.5, 0, 2, seed), ...bush(-3, 19.6, 1, 1.5, seed + 3),
  ]);
}

/** Channel marker with a lamp. */
function buoy(tone) {
  return assemble([
    part(column(1, 1.3, 1.3, 10, 0, -0.4, 0), 0xfff2e0),
    part(column(0.35, 0.95, 2.6, 6, 0, 0.9, 0), tone),
    part(column(0.55, 0.55, 0.3, 8, 0, 3.5, 0), 0x46566e),
    part(new THREE.IcosahedronGeometry(0.42, 1).translate(0, 4.15, 0), tone, { glow: 3 }),
  ]);
}

/** A small lateen sail boat. */
function sailBoat() {
  const hull = new THREE.CylinderGeometry(1.5, 0.7, 1.5, 8, 1).scale(1, 1, 3).translate(0, 0.6, 0);
  const sail = (x0, w, h) => {
    const g = new THREE.BufferGeometry();
    const p = [0.05, 1.8, x0, 0.05, 1.8 + h, x0 + w * 0.12, 0.9, 1.9, x0 + w];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...p.slice(0, 3), ...p.slice(6, 9), ...p.slice(3, 6)], 3));
    return g;
  };
  return assemble([
    part(hull, ({ y }) => (y > 1.3 ? 0xc99a63 : y > 0.6 ? 0x2f6f9f : 0xfff4e2)),
    part(column(0.09, 0.12, 9, 5, 0, 1, -0.3), 0x8a6242),
    part(sail(0, 4, 7.6), 0xfff6e6),
    part(sail(-0.8, -3, 5.6), 0xf0a070),
  ]);
}

/**
 * Model factories by name: `(materials) => ({ geometry, material })`. They are
 * drawn instanced, so a model may use several materials through geometry groups.
 */
const solid = (geometry) => (materials) => ({ geometry: geometry(), material: materials.scenery });
export const SCENERY = {
  palms: solid(() => palmIsland(3)),
  cliff: solid(() => lighthouseCliff(5)),
  village: solid(() => village(8)),
  temple: solid(() => temple(2)),
  stacksA: solid(() => seaStacks(4)),
  stacksB: solid(() => seaStacks(13)),
  arch: solid(() => seaArch(6)),
  boat: solid(sailBoat),
  buoyLeft: solid(() => buoy(0xff5a3c)),
  buoyRight: solid(() => buoy(0x3fe0a0)),
};
