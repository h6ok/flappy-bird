/**
 * The pieces of coast. Every model stands at the origin with the waterline at
 * y = 0. `SCENERY` at the end is what the placement code uses; swap an entry
 * there to replace a model.
 */
import * as THREE from 'three';
import { assemble, box, column, flag, hash, part } from '../shaping.js';
import { buoyPair, fishingBoat, sailBoat } from './boats.js';
import { STONE, arcade, campanile, chapel, crane, house, lighthouse, pillarOf, runeStone, stairs, station } from './buildings.js';
import { boulders, land, rock } from './ground.js';
import { LANDMARK_MODELS, airship, balloons } from './landmarks.js';
import { bush, cypress, palm, pine } from './plants.js';

const TAU = Math.PI * 2;

/** Put `count` things on level land whose height is within a band and where `free` allows it. */
function scatter(heightAt, radius, count, [low, high], seed, add, free = () => true) {
  const parts = [];
  for (let i = 0, tries = 0; i < count && tries < count * 14; tries += 1) {
    const angle = hash(seed, tries) * TAU;
    const d = Math.sqrt(hash(seed + 1, tries)) * radius;
    const x = Math.cos(angle) * d;
    const z = Math.sin(angle) * d;
    const y = heightAt(x, z);
    const level = Math.abs(heightAt(x + 1.2, z) - y) < 1.3 && Math.abs(heightAt(x, z + 1.2) - y) < 1.3;
    if (y < low || y > high || !level || !free(x, z)) continue;
    parts.push(...add(x, y - 0.3, z, seed * 31 + tries));
    i += 1;
  }
  return parts;
}

// --- Rocks -----------------------------------------------------------------

const ROCKS = {
  spires: () => [
    ...rock({ height: 27, radius: 5.6, seed: 4, sides: 14, lean: [1.4, 0.6] }),
    ...rock({ x: 7.6, z: 4, height: 15, radius: 3.6, seed: 9, sides: 11, taper: 0.62 }),
    ...rock({ x: -6.4, z: 5, height: 8, radius: 3, seed: 12, sides: 9 }),
    ...boulders(6, 9, 1.5, 3), ...pine(1.4, 27.8, 0.6, 6, 5), ...bush(7.6, 15.6, 4, 1.3, 2),
  ],
  mesa: () => [
    ...rock({ height: 14, radius: 9.5, seed: 21, sides: 17, taper: 0.92, stretch: [1, 1.25], waist: 0.3 }),
    ...rock({ x: 2, z: -3, base: 12, height: 20, radius: 4.4, seed: 23, sides: 12, taper: 0.9 }),
    ...rock({ x: -11, z: 7, height: 10, radius: 2.9, seed: 26, sides: 9, taper: 0.6 }),
    ...boulders(6, 12, 1.7, 8), ...pine(-3, 15, 4, 7, 11), ...bush(3, 15, 5, 1.5, 4), ...bush(2, 21, -3, 1.4, 7),
  ],
  // A slab balanced on a worn neck.
  balanced: () => [
    ...rock({ height: 13, radius: 5, seed: 31, sides: 13, taper: 0.42, cap: false, lean: [0.8, 0] }),
    ...rock({ x: 0.8, base: 12.4, height: 20, radius: 5.4, seed: 33, sides: 13, taper: 0.9, stretch: [1.15, 0.95], layers: 3 }),
    ...rock({ x: 8, z: -5, height: 17, radius: 3.3, seed: 36, sides: 10, lean: [1.2, -0.6] }),
    ...boulders(7, 8.5, 1.6, 13), ...bush(1.5, 20.7, 1, 1.7, 6),
  ],
  archWide: () => [
    ...rock({ x: -12, height: 19, radius: 6.2, seed: 41, sides: 13, lean: [5, 0], taper: 0.86, cap: false }),
    ...rock({ x: 12, height: 18, radius: 5.4, seed: 44, sides: 13, lean: [-5, 0], taper: 0.86, cap: false }),
    ...rock({ base: 15, height: 21.5, radius: 6.4, seed: 46, sides: 17, taper: 1, stretch: [2, 0.9], layers: 3 }),
    ...boulders(8, 15, 1.8, 5), ...pine(-4, 22.4, 0, 7, 3), ...bush(4, 22.3, 0.6, 1.8, 8), ...bush(7, 22, -0.8, 1.3, 9),
  ],
  // Two openings of different height.
  archTwin: () => [
    ...rock({ x: -13, height: 17, radius: 5.2, seed: 51, sides: 12, lean: [3.4, 0], taper: 0.9, cap: false }),
    ...rock({ x: 1, height: 20, radius: 4.4, seed: 53, sides: 12, taper: 0.95, cap: false }),
    ...rock({ x: 13, height: 12, radius: 4.6, seed: 55, sides: 11, lean: [-2.5, 0], taper: 0.85, cap: false }),
    ...rock({ x: -5, base: 14, height: 20.5, radius: 5.4, seed: 57, sides: 15, taper: 1, stretch: [1.8, 0.9], layers: 3 }),
    ...rock({ x: 7, base: 9.6, height: 14.5, radius: 4.4, seed: 58, sides: 13, taper: 1, stretch: [1.7, 0.9], layers: 2 }),
    ...boulders(7, 15, 1.7, 9), ...bush(-6, 21.2, 0, 1.8, 3), ...cypress(-3, 21, 0.6, 6, 4), ...bush(8, 15.2, 0, 1.4, 5),
  ],
  // The span has fallen in.
  archBroken: () => [
    ...rock({ x: -9, height: 23, radius: 6, seed: 61, sides: 14, lean: [4.5, 0], taper: 0.9 }),
    ...rock({ x: 11, height: 16, radius: 5, seed: 63, sides: 12, lean: [-4, 0], taper: 0.86 }),
    ...rock({ x: 2.5, z: 1, base: -4, height: 3.4, radius: 3.6, seed: 65, sides: 9, taper: 0.8, cap: false, stretch: [1.4, 0.9] }),
    ...boulders(9, 9, 2, 17), ...pine(-4.6, 23.8, 0, 7, 9), ...bush(7, 16.8, 0, 1.4, 5),
  ],
};

// --- Islands ---------------------------------------------------------------

const withSmoke = (geometry, smoke) => Object.assign(geometry, { userData: { smoke } });

function hut(ground, x, z, turn) {
  const y = ground.heightAt(x, z) + 1.2;
  const parts = [
    part(box(4.4, 0.4, 4, 0, y, 0), 0xb5895a), part(box(3.6, 2.4, 3.2, 0, y + 1.3, 0), 0xe4c48c),
    part(new THREE.ConeGeometry(3.7, 2.4, 6).translate(0, y + 3.6, 0), 0xcda05a, { vary: 0.1 }),
    part(box(1, 1.8, 0.1, 0, y + 1.1, 1.64), 0x7a4e35),
  ];
  for (const [px, pz] of [[-2, -1.8], [2, -1.8], [-2, 1.8], [2, 1.8]]) parts.push(part(box(0.25, 3, 0.25, px, y - 1.2, pz), 0x8a6242));
  return parts.map((p) => p.rotateY(turn).translate(x, 0, z));
}

function palmIsland(seed, detail) {
  const radius = 26;
  const ground = land({ radius, steps: [[0.6, 4], [0.32, 6.6]], seed, sides: detail ? 30 : 18, beach: 0.26, fine: detail ? 1 : 0.6 });
  const clear = (x, z) => Math.hypot(x - 9, z - 11) > 5;
  return withSmoke(assemble([
    ground.part, ...hut(ground, 9, 11, 0.6), ...(detail ? hut(ground, -13, 7, -0.8) : []), ...boulders(detail ? 6 : 3, 25, 1.4, seed),
    ...scatter(ground.heightAt, radius * 0.9, detail ? 12 : 9, [1.6, 9], seed, (x, y, z, s) => palm(x, y, z, 8 + hash(s, 4) * 6, s, detail), clear),
    ...scatter(ground.heightAt, radius * 0.8, detail ? 16 : 5, [2.2, 9], seed + 3, (x, y, z, s) => bush(x, y, z, 0.9 + hash(s) * 1.1, s, detail), clear),
  ]), [[9, ground.heightAt(9, 11) + 6, 11]]);
}

function lighthouseCliff(seed, detail) {
  const radius = 33;
  const ground = land({ radius, steps: [[0.86, 5], [0.78, 12.5], [0.6, 19], [0.38, 25]], seed, sides: detail ? 44 : 22, beach: 0, tones: 'pale', rough: 0.5, fine: detail ? 1.5 : 0.6 });
  const { heightAt } = ground;
  const clear = (x, z) => Math.hypot(x, z) > 7 && Math.hypot(x - 9, z - 4) > 5;
  return assemble([
    ground.part, ...lighthouse(0, heightAt(0, 0), 0, 17, seed, detail), ...house(9, heightAt(9, 4) - 0.4, 4, { w: 6.5, h: 3.8, d: 5, turn: 0.4, seed: 3, detail }),
    ...station(-15, heightAt(-15, -4), -4, 0.5, detail), ...boulders(detail ? 12 : 6, 32, 2.6, seed), flag(4.4, 2.6, 9, heightAt(9, -8) + 9, -8, 0x2f7fb0, 0.8), part(column(0.12, 0.18, 11, 5, 9, heightAt(9, -8) - 0.6, -8), 0xe9eef6),
    // Buttresses the sea has not worn down yet.
    ...(detail ? [0.5, 1.7, 2.6, 3.9, 5.2] : [0.5, 2.6, 5.2]).flatMap((angle, i) => rock({
      x: Math.cos(angle) * radius * 0.86, z: Math.sin(angle) * radius * 0.86, height: 8 + hash(i, seed) * 6, radius: 4 + hash(i, 3) * 2, seed: 80 + i, sides: detail ? 11 : 7, tones: 'pale',
    })),
    ...scatter(heightAt, radius * 0.8, detail ? 9 : 6, [12, 40], seed, (x, y, z, s) => pine(x, y, z, 6 + hash(s) * 4, s, detail), clear),
    ...scatter(heightAt, radius * 0.8, detail ? 9 : 5, [12, 40], seed + 5, (x, y, z, s) => cypress(x, y, z, 5 + hash(s) * 4, s, detail), clear),
    ...scatter(heightAt, radius * 0.85, detail ? 18 : 0, [12, 40], seed + 2, (x, y, z, s) => bush(x, y, z, 1 + hash(s) * 1.2, s, detail), clear),
  ]);
}

function village(seed, detail) {
  const radius = 38;
  const ground = land({ radius, steps: [[0.78, 5.5], [0.58, 10], [0.39, 14.5], [0.2, 19]], seed, sides: detail ? 34 : 20, beach: 0.1, rough: 0.2, roll: 0.35, fine: detail ? 0.8 : 0.4 });
  const { heightAt } = ground;
  const parts = [ground.part, ...campanile(-3, heightAt(-3, 0), 0, 13, seed, detail), ...chapel(5, heightAt(5, 0) + 0.8, 1, 1.4, detail)];
  const steep = 0.5; // the stairs climb along this angle
  let n = 0;
  // A ring of houses on every terrace, fronts to the sea, with a gap for the stairs.
  [[25.5, 15], [18.4, 11], [11.4, 6]].forEach(([d, count], level) => {
    for (let i = 0; i < count; i += 1, n += 1) {
      const angle = ((i + 0.5) / count) * TAU + level * 0.2;
      if (hash(seed, n) < 0.1 || Math.cos(angle - steep) > 0.985) continue;
      const x = Math.cos(angle) * d;
      const z = Math.sin(angle) * d;
      const size = { w: 4.6 + hash(n, 1) * 2.4, h: 3.2 + Math.round(hash(n, 2) * 2) * 2.2, d: 4.2 + hash(n, 3) };
      parts.push(...house(x, heightAt(x, z), z, { ...size, turn: Math.PI / 2 - angle, seed: seed * 50 + n, detail }));
    }
  });
  const flight = (from, to) => stairs(
    [Math.cos(steep) * from[0], from[1], Math.sin(steep) * from[0]], [Math.cos(steep) * to[0], to[1], Math.sin(steep) * to[0]], 2.6, detail,
  );
  parts.push(...flight([32, 1.6], [26, 6.4]), ...flight([24, 6.4], [19, 11]), ...flight([17, 11], [12, 15.6]));
  parts.push(part(column(0.12, 0.2, 12, 5, -9, heightAt(-9, 6), 6), 0xe9eef6), flag(5.4, 3.2, -9, heightAt(-9, 6) + 10.2, 6, 0xf28a5c, 0.5));
  parts.push(...scatter(heightAt, radius * 0.86, detail ? 14 : 8, [2.4, 40], seed + 6, (x, y, z, s) => cypress(x, y, z, 5 + hash(s) * 4, s, detail)));
  if (detail) parts.push(...scatter(heightAt, radius * 0.9, 22, [2.4, 40], seed + 9, (x, y, z, s) => bush(x, y, z, 0.8 + hash(s) * 0.8, s)));
  return withSmoke(assemble(parts, { cells: 72 }), [[17.6, 16, 5], [-10, 21, -12]]);
}

/** Working quay: warehouses, crane, crates and a harbour light. The water side is +x. */
function harbour(seed, detail) {
  const ground = land({ radius: 27, steps: [[0.9, 6], [0.56, 10]], seed, sides: detail ? 28 : 18, beach: 0, stretch: [0.8, 1.45], fine: detail ? 1 : 0.5 });
  const { heightAt } = ground;
  const parts = [ground.part, part(box(17, 6, 62, 15, -0.4, 0), STONE[1]), part(box(17.8, 0.7, 62.8, 15, 2.6, 0), STONE[0])];
  if (detail) {
    for (let i = 0; i < 11; i += 1) parts.push(part(box(0.7, 4, 1, 23.8, 0.6, -29 + i * 5.8), 0x6a5a52), part(column(0.35, 0.4, 0.9, 6, 22.6, 2.9, -26 + i * 5.2), 0x35455c));
    for (let i = 0; i < 16; i += 1) {
      const tone = [0xe8a13c, 0x4d7f9e, 0xd9503c, 0xb5895a][i % 4];
      parts.push(part(box(1.9, 1.7, 1.9).rotateY(hash(i) * 1.5).translate(18.5 + hash(i, 2) * 3, 3.8, -28 + hash(i, 4) * 56), tone));
    }
  }
  [-22, -9.5, 13].forEach((z, i) => parts.push(...house(11, 2.9, z, { w: 10.5, h: 6.4, d: 8, turn: Math.PI / 2, seed: 70 + i * 3, detail })));
  [[-3, -16, 5.4], [-4, -4, 7.6], [-3, 9, 5.4], [-2, 20, 3.4]].forEach(([x, z, h], i) => {
    parts.push(...house(x, heightAt(x, z), z, { w: 6, h, d: 5, turn: 1.4 + i * 0.12, seed: 91 + i * 3, detail }));
  });
  parts.push(
    ...crane(19, 2.9, 1.5, 17, 1.2, detail), ...lighthouse(20, 2.6, 28, 8, seed, detail),
    ...scatter(heightAt, 26, detail ? 14 : 7, [5.6, 30], seed, (x, y, z, s) => cypress(x, y, z, 5 + hash(s) * 4, s, detail), (x) => x < -5),
    ...scatter(heightAt, 26, detail ? 14 : 0, [5.6, 30], seed + 4, (x, y, z, s) => bush(x, y, z, 1.2, s, detail), (x) => x < 0),
  );
  return withSmoke(assemble(parts, { cells: 72 }), [[11, 14.5, -22], [11, 14.5, 13]]);
}

function temple(seed, detail) {
  const radius = 25;
  const ground = land({ radius, steps: [[0.72, 4]], seed, sides: detail ? 30 : 18, beach: 0.2, fine: detail ? 1 : 0.6 });
  const { heightAt } = ground;
  const base = 4.4;
  const floor = base + 1.8;
  const top = floor + 10.9;
  const parts = [ground.part];
  for (let i = 0; i < 3; i += 1) parts.push(part(box(27 - i * 1.8, 2.6 - i * 0.2, 15.6 - i * 1.8, 0, base - 0.6 + i * 0.62, 0), STONE[i % 2 ? 1 : 0], { seed: i }));
  for (let i = 0; i < 7; i += 1) {
    for (const z of [-4.9, 4.9]) {
      const whole = i < 3 || hash(seed + i, z > 0 ? 1 : 2) > 0.5;
      parts.push(...pillarOf(-10.2 + i * 3.4, floor, z, whole ? 9 : 2 + hash(seed, i + (z > 0 ? 9 : 0)) * 4, { broken: !whole, detail }));
    }
  }
  // What is left of the gable, over the standing end.
  const gableShape = new THREE.Shape([[-6.6, 0], [6.6, 0], [1.2, 3.4], [-0.6, 3.6]].map(([a, b]) => new THREE.Vector2(a, b)));
  parts.push(
    part(new THREE.ExtrudeGeometry(gableShape, { depth: 1.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-12, top + 1.3, 0), STONE[1]),
    part(box(9.4, 1.7, 2.3, -7.6, top, 4.9), STONE[0]), part(box(9.4, 1.7, 2.3, -7.6, top, -4.9), STONE[0]), part(box(2.4, 1.7, 12, -11, top, 0), STONE[0]),
    part(box(10, 0.5, 2.8, -7.4, top + 1.1, 4.9), STONE[1]), part(box(10, 0.5, 2.8, -7.4, top + 1.1, -4.9), STONE[1]),
    ...runeStone(3.4, floor, 0, 10, 0.2, detail),
    part(column(0.85, 0.85, 6, detail ? 10 : 6).rotateZ(Math.PI / 2 - 0.1).translate(10, base + 1, 10), STONE[0]),
    part(column(0.85, 0.85, 2.4, detail ? 10 : 6).rotateX(1.3).translate(15, heightAt(15, 4) + 0.7, 4), STONE[1]),
  );
  const clear = (x, z) => Math.abs(x) > 14.5 || Math.abs(z) > 9.5;
  parts.push(
    ...stairs([-2, 3.4, 14], [-2, floor, 7], 6, detail), ...boulders(detail ? 6 : 3, 24, 1.5, seed),
    ...scatter(heightAt, radius, detail ? 9 : 6, [1.6, 9], seed, (x, y, z, s) => cypress(x, y, z, 6 + hash(s) * 4, s, detail), clear),
    ...scatter(heightAt, radius, detail ? 5 : 3, [1.6, 9], seed + 3, (x, y, z, s) => pine(x, y, z, 7, s, detail), clear),
    ...scatter(heightAt, radius, detail ? 14 : 0, [1.4, 9], seed + 8, (x, y, z, s) => bush(x, y, z, 1.1, s, detail), clear),
  );
  return assemble(parts, { cells: 60 });
}

/** Drowned aqueduct running along the rail. */
const aqueduct = (detail) => assemble([
  ...arcade({ bays: 6, bay: 11, height: 19, depth: 3.6, seed: 8, ruin: 0.24, detail }),
  ...runeStone(-9, 0, -14, 15, 1.2, detail), ...boulders(detail ? 8 : 4, 14, 2.2, 6),
  ...rock({ x: -7, z: 20, height: 9, radius: 5, seed: 71, sides: detail ? 12 : 8 }),
  ...(detail ? [...bush(-7, 9.6, 20, 1.6, 3), ...bush(0, 19.2, 4, 1.1, 5)] : []),
], { cells: 60 });

/** Tall cliff along the rail; `build` adds what stands on it. */
function wall(seed, steps, detail, build) {
  const ground = land({
    radius: 30, steps, seed, sides: detail ? 50 : 22, beach: 0, stretch: [0.62, 1.35], rough: 0.4, fine: detail ? 1.3 : 0.45,
  });
  const { heightAt } = ground;
  return assemble([
    ground.part, ...build(heightAt), ...boulders(detail ? 12 : 5, 24, 2.8, seed),
    ...rock({ x: 19, z: 24, height: 13, radius: 4.2, seed: seed + 4, sides: detail ? 12 : 8 }),
    ...scatter(heightAt, 34, detail ? 14 : 8, [13, 60], seed, (x, y, z, s) => pine(x, y, z, 6 + hash(s) * 5, s, detail)),
    ...scatter(heightAt, 34, detail ? 26 : 0, [13, 60], seed + 7, (x, y, z, s) => bush(x, y, z, 1.1 + hash(s), s, detail)),
  ], { cells: 60 });
}

/**
 * Models by name: `{ build, far, faces }`. `build()` makes the geometry, `far()`
 * a lighter version for distant copies; both run when first needed. `faces`
 * marks models whose +x side has to look at the rail. They are drawn instanced.
 * `geometry.userData.smoke` lists chimney tops.
 */
const single = (build, options) => ({ build: () => build(1), ...options });
const layered = (build, options) => ({ build: () => build(1), far: () => build(0), ...options });
const rocks = (name) => single(() => assemble(ROCKS[name]()));

export const SCENERY = {
  spires: rocks('spires'),
  mesa: rocks('mesa'),
  balanced: rocks('balanced'),
  archWide: rocks('archWide'),
  archTwin: rocks('archTwin'),
  archBroken: rocks('archBroken'),
  palms: layered((detail) => palmIsland(3, detail)),
  cliff: layered((detail) => lighthouseCliff(5, detail)),
  village: layered((detail) => village(8, detail)),
  harbour: layered((detail) => harbour(6, detail), { faces: true }),
  temple: layered((detail) => temple(2, detail)),
  aqueduct: layered(aqueduct, { faces: true }),
  wallA: layered((detail) => wall(15, [[0.93, 14], [0.72, 27], [0.48, 37]], detail, (at) => runeStone(10, at(10, -6), -6, 11, Math.PI / 2, detail)), { faces: true }),
  wallB: layered((detail) => wall(24, [[0.93, 21], [0.62, 32]], detail, (at) => station(6, at(6, 6), 6, 1.4, detail)), { faces: true }),
  sailBoat: single(sailBoat),
  fishingBoat: single(fishingBoat),
  buoys: layered(buoyPair),
  airship: single(airship),
  balloons: single(balloons),
  ...Object.fromEntries(Object.entries(LANDMARK_MODELS).map(([name, { build, ...options }]) => [name, single(build, options)])),
};
