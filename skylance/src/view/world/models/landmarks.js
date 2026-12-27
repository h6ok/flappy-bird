/**
 * One great sight for every part of the coast, and what floats in its sky.
 * Models marked `faces` turn their +x side to the rail.
 */
import * as THREE from 'three';
import { WATER, assemble, box, column, flag, hash, pane, part, triangles } from '../shaping.js';
import { STONE, house } from './buildings.js';
import { boulders, land, rock } from './ground.js';
import { bush, cypress, pine } from './plants.js';

const TAU = Math.PI * 2;
const RUNE = 0x4fe8d8;
const WHITE = 0xfff6ea;
const STEEL = 0x55657e;
const place = (parts, x, y, z, turn = 0) => parts.map((p) => p.rotateY(turn).translate(x, y, z));

/** Height of the hub of the wind tower, where the rotor turns. */
export const HUB = { x: 0, y: 50, z: 7 };

/** Open islands: a wind tower on its own rock. The rotor is a model of its own. */
function windTower() {
  const ground = land({ radius: 19, steps: [[0.8, 5], [0.5, 8]], seed: 41, sides: 30, beach: 0.1 });
  const parts = [ground.part, ...boulders(7, 18, 1.8, 4)];
  for (let i = 0; i < 6; i += 1) {
    const [low, high] = [i / 6, (i + 1) / 6];
    const radius = (t) => 5.2 - t * 2.6;
    parts.push(part(column(radius(high), radius(low), 7, 14, 0, 6 + i * 7, 0), i % 3 === 1 ? 0x2f7fb0 : WHITE, { vary: 0.02 }));
    if (i % 2) for (let k = 0; k < 3; k += 1) parts.push(part(pane(0.9, 1.7, 0, 9.5 + i * 7, radius(low) + 0.1, k * 2.1 + i), 0x34506e));
  }
  parts.push(
    part(column(5, 3.2, 1.4, 14, 0, 46, 0), STEEL), part(box(6, 6.4, 10, 0, HUB.y, 0.5), WHITE), part(box(6.6, 1, 10.6, 0, HUB.y + 3.6, 0.5), 0xd9503c),
    part(box(6.1, 1.2, 7, 0, HUB.y - 0.4, -0.4), 0x2f7fb0), part(new THREE.CylinderGeometry(1.3, 1.6, 2.4, 10).rotateX(Math.PI / 2).translate(0, HUB.y, 6), STEEL),
    part(box(0.6, 7, 8, 0, HUB.y + 2, -7.5), 0xf28a5c), part(column(0.1, 0.16, 7, 5, 0, HUB.y + 4, -1), WHITE), flag(6, 3, 0, HUB.y + 9.4, -1, 0xffc64a, 0.4),
    ...house(-10, ground.heightAt(-10, 5) - 0.3, 5, { w: 6, h: 4, d: 5, turn: 0.4, seed: 5 }), ...house(9, ground.heightAt(9, 8) - 0.3, 8, { w: 5, h: 3.4, d: 5, turn: -0.4, seed: 8 }),
    ...cypress(-6, 7.5, 9, 7, 2), ...cypress(10, 5, -4, 6, 5), ...bush(3, 7.5, 10, 1.5, 3), ...bush(-13, 4.6, -3, 1.6, 6),
  );
  return assemble(parts, { cells: 72 });
}

/** Six lattice sails, turning in the plane that faces the traveller. */
function rotor() {
  const parts = [part(new THREE.ConeGeometry(1.7, 2.6, 10).rotateX(Math.PI / 2).translate(0, 0, 1.2), 0xd9503c)];
  for (let i = 0; i < 6; i += 1) {
    const sail = [
      part(box(0.5, 23, 0.5, 0, 11.5, 0), 0x8a6242), part(box(3.8, 16, 0.14, 2.1, 14, 0.1).rotateY(0.18), i % 2 ? 0xf28a5c : WHITE, { vary: 0.03 }),
      ...[7, 11, 15, 19, 21.6].map((y) => part(box(4.1, 0.22, 0.4, 2, y, 0.1).rotateY(0.18), 0x8a6242)),
    ];
    parts.push(...sail.map((p) => p.rotateZ((i / 6) * TAU)));
  }
  return assemble(parts, { shade: 0 });
}

/** Ruins: a stone guardian, waist deep in the sea, leaning on its lance. */
function guardian() {
  const [light, mid, dark] = [0xcfc0a2, 0xb09c80, 0x84735f];
  const stone = (geometry, tone, seed = 1) => part(geometry, tone, { vary: 0.05, seed, glow: -1 });
  const rune = (geometry) => part(geometry, RUNE, { glow: 1.8, vary: 0 });
  const taper = (top, bottom, h, x, y, z, depth = 0.7, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides).rotateY(Math.PI / sides).scale(1, 1, depth).translate(x, y, z);
  const limb = (from, to, r0, r1, tone, seed) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const bone = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 7);
    bone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    return stone(bone.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), tone, seed);
  };
  // Modelled facing +z, then turned a little towards the rail.
  const body = [
    stone(taper(8.4, 11, 16, 0, 3, 0), mid, 2), stone(taper(9, 8.2, 3, 0, 12, 0, 0.78), dark, 3),
    ...[-6, -2, 2, 6].map((x, i) => stone(box(3.4, 11, 1.2).rotateX(-0.1).translate(x, 5.6, 7.2 - Math.abs(x) * 0.24), i % 2 ? light : mid, i)),
    stone(taper(12.4, 8.4, 15, 0, 21, 0, 0.62), light, 4), stone(taper(9.6, 12.4, 3.4, 0, 30.2, 0, 0.62), mid, 5), stone(taper(3.4, 4.2, 4, 0, 33.4, 0, 0.9), dark, 6),
    // Chest plate with the light of its makers.
    stone(box(9, 8, 2, 0, 23.6, 6.6).rotateX(0.02), mid, 7), rune(new THREE.CircleGeometry(1.7, 6).translate(0, 24, 8.1)),
    rune(box(0.5, 4, 0.3, 0, 20.2, 7.7)), rune(box(3, 0.4, 0.3, -3.8, 24, 7.7)), rune(box(3, 0.4, 0.3, 3.8, 24, 7.7)),
    // Helmet: a tall crest over a narrow visor.
    stone(taper(3.9, 4.6, 8, 0, 38.6, 0, 1), light, 8), stone(taper(1.2, 4, 3.4, 0, 44.2, 0, 1), mid, 9), stone(box(1.3, 7.4, 11, 0, 44.4, -1.2).rotateX(-0.06), mid, 10),
    stone(box(5.4, 1.4, 2, 0, 41, 3.6), dark, 11), stone(box(1.5, 5, 2.2, 0, 37.8, 4), light, 12), rune(box(1.6, 0.8, 0.5, -1.9, 39.6, 4.1)), rune(box(1.6, 0.8, 0.5, 1.9, 39.6, 4.1)),
    // Shoulders; the left arm is broken off.
    stone(new THREE.IcosahedronGeometry(5.4, 1).scale(1.1, 0.9, 1).translate(13, 28.6, 0), mid, 13), stone(new THREE.IcosahedronGeometry(5, 1).scale(1.1, 0.9, 1).translate(-13, 28.4, 0), mid, 14),
    limb([-14, 27, 0], [-16.4, 18, 1], 3.4, 2.8, light, 15), limb([14, 27, 0], [18, 16.5, 4], 3.3, 2.7, light, 16), limb([18, 16.5, 4], [15.4, 21.5, 12], 2.6, 2.2, mid, 17),
    stone(box(4.4, 4.4, 4.4, 15.2, 22.4, 13), light, 18),
    // The lance.
    stone(column(1, 1.2, 62, 7, 15.2, -6, 13), dark, 19), stone(column(2.2, 2.2, 1.6, 7, 15.2, 54, 13), light, 20),
    stone(new THREE.ConeGeometry(2.5, 13, 4).translate(15.2, 62, 13), light, 21), rune(new THREE.OctahedronGeometry(1.5).translate(15.2, 53, 13)),
  ];
  return assemble([
    ...place(body, 0, 0, 0, 0.5), ...boulders(12, 17, 3, 8), ...rock({ x: -17, z: 9, height: 7, radius: 5, seed: 92 }), ...rock({ x: 5, z: -17, height: 11, radius: 6, seed: 94 }),
    ...bush(-13, 32.4, 4, 2, 4), ...bush(10.6, 32.6, -5, 1.7, 7), ...bush(-17, 7.6, 9, 1.8, 9), ...pine(5, 11.6, -17, 8, 3),
  ], { cells: 80 });
}

/** Hull, gondola and fins of an airship, nose towards +z, centred on the hull. */
function airshipParts(length, tones) {
  const [main, second, accent] = tones;
  const radius = length * 0.17;
  const parts = [];
  const profile = [0.06, 0.55, 0.86, 1, 1, 0.92, 0.72, 0.42, 0.08];
  const sides = 14;
  for (let i = 1; i < profile.length; i += 1) {
    const slice = new THREE.CylinderGeometry(profile[i] * radius, profile[i - 1] * radius, length / 8, sides, 1, true);
    slice.translate(0, (i - 4.5) * (length / 8), 0).rotateX(-Math.PI / 2);
    parts.push(part(slice, i === 3 || i === 6 ? second : main, { vary: 0.02 }));
  }
  for (let i = 0; i < 4; i += 1) parts.push(part(box(0.3, length * 0.2, length * 0.17, 0, radius * 0.95, length * 0.36).rotateZ((i * Math.PI) / 2), accent));
  parts.push(
    part(box(radius * 0.7, radius * 0.5, length * 0.34, 0, -radius * 1.2, -length * 0.04), 0xf4ead6), part(box(radius * 0.76, radius * 0.14, length * 0.36, 0, -radius * 0.98, -length * 0.04), accent),
    part(box(radius * 0.74, radius * 0.16, length * 0.3, 0, -radius * 1.2, -length * 0.04), 0xffd08a, { glow: 0.8 }),
  );
  for (const side of [-1, 1]) {
    parts.push(part(new THREE.CylinderGeometry(radius * 0.2, radius * 0.26, length * 0.13, 8).rotateX(Math.PI / 2).translate(side * radius * 0.95, -radius * 0.8, length * 0.1), STEEL));
    parts.push(part(new THREE.CylinderGeometry(radius * 0.4, radius * 0.4, 0.2, 10).rotateX(Math.PI / 2).translate(side * radius * 0.95, -radius * 0.8, length * 0.175), 0xdfe8f2));
  }
  parts.push(flag(length * 0.22, length * 0.09, 0, -radius * 1.55, 0, accent, -Math.PI / 2));
  return parts;
}

export const airship = () => assemble(airshipParts(34, [WHITE, 0x2f7fb0, 0xf28a5c]), { shade: 0.5, cells: 36 });

/** Three hot-air balloons at different heights. */
export function balloons() {
  const parts = [];
  [[0, 0, 0, 7, 0xd9503c], [17, 10, -13, 5.6, 0x2f7fb0], [-13, 15, -22, 5, 0xe8a13c]].forEach(([x, y, z, r, tone]) => {
    const envelope = new THREE.SphereGeometry(r, 12, 8);
    const { position } = envelope.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const low = Math.max(0, -position.getY(i) / r);
      position.setXYZ(i, position.getX(i) * (1 - low * 0.2), position.getY(i) * (1 + low * 0.3), position.getZ(i) * (1 - low * 0.2));
    }
    parts.push(part(envelope.translate(x, y, z), (c) => (Math.floor(((Math.atan2(c.z - z, c.x - x) / TAU + 1) * 12)) % 2 ? tone : WHITE), { vary: 0.02 }));
    parts.push(part(box(r * 0.34, r * 0.3, r * 0.34, x, y - r * 1.9, z), 0x9a6a3c), part(new THREE.OctahedronGeometry(r * 0.1).translate(x, y - r * 1.5, z), 0xffc66e, { glow: 2.4 }));
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(part(box(0.08, r * 0.7, 0.08, x + px * r * 0.15, y - r * 1.5, z + pz * r * 0.15), 0x6a5a52));
  });
  return assemble(parts, { shade: 0 });
}

/** Harbour: a docking tower with an airship moored to its arm. The dock looks at +x. */
function skyport() {
  const parts = [...rock({ height: 7, radius: 13, seed: 101, sides: 18, taper: 0.95, tones: 'pale', cap: false }), part(column(11.5, 12, 1.4, 16, 0, 6.6, 0), STONE[0])];
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * TAU + Math.PI / 4;
    const leg = new THREE.CylinderGeometry(0.9, 1.4, 48, 6).rotateX(0.105).translate(0, 31, 6);
    parts.push(part(leg.rotateY(angle), WHITE));
    for (let k = 0; k < 5; k += 1) {
      const y = 11 + k * 9;
      const wide = 11 - k * 1.55;
      parts.push(part(box(wide, 0.7, 0.7, 0, y, wide * 0.52).rotateY(angle + Math.PI / 4), STEEL));
      parts.push(part(box(wide * 1.25, 0.35, 0.35).rotateZ(k % 2 ? 0.74 : -0.74).translate(0, y + 4.4, wide * 0.48).rotateY(angle + Math.PI / 4), STEEL));
    }
  }
  parts.push(
    part(column(2, 2, 46, 8, 0, 8, 0), 0xd9503c), part(column(8.4, 5, 2.6, 16, 0, 52.4, 0), WHITE), part(column(7.4, 7.4, 3, 16, 0, 55, 0), 0x34506e), part(column(7.6, 7.6, 0.5, 16, 0, 56.4, 0), 0xffd08a, { glow: 1 }),
    part(column(5.4, 8.8, 2, 16, 0, 58, 0), 0xd9503c), part(column(0.3, 0.7, 13, 6, 0, 60, 0), WHITE), part(new THREE.OctahedronGeometry(0.9).translate(0, 74, 0), 0xff5040, { glow: 2.6 }),
    flag(7, 3.6, 0, 70, 0, 0x2f7fb0, 0.6),
    // Mooring arm.
    part(box(12, 1, 2, 11, 53.4, 0), STEEL), part(box(1, 4, 1, 16.4, 51.6, 0), 0xf0b13c), ...place(airshipParts(40, [0xf6cba8, 0xd9503c, 0x2f7fb0]), 17.5, 42.6, 2),
  );
  for (let i = 0; i < 6; i += 1) parts.push(part(box(2.2, 2, 2.2).rotateY(i).translate(Math.cos(i * 1.1) * 9, 9, Math.sin(i * 1.1) * 9), i % 2 ? 0xe8a13c : 0x4d7f9e));
  return assemble([...parts, ...boulders(9, 14, 2, 6)], { cells: 80 });
}

/** Narrows: a river falls over the cliff in two steps. The falls look at +x. */
function falls() {
  const ground = land({ radius: 31, steps: [[0.9, 26], [0.72, 40], [0.42, 50]], seed: 63, sides: 46, beach: 0, stretch: [0.6, 1.35], rough: 0.24, roll: 0.3, fine: 1.2 });
  const parts = [ground.part, ...boulders(16, 25, 3.4, 9)];
  /** A bent sheet of water from the lip at height `top` down to `low`. */
  const sheet = (x, z, wide, top, low, reach) => {
    const out = [];
    const steps = 5;
    const at = (i) => [x + reach * Math.sqrt(i / steps), top + (low - top) * (i / steps) ** 1.25];
    for (let i = 0; i < steps; i += 1) {
      const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
      for (let k = 0; k < 4; k += 1) {
        const [z0, z1] = [z + (k / 4 - 0.5) * wide, z + ((k + 1) / 4 - 0.5) * wide];
        const bulge = (n) => 1.4 * Math.sin((n / 4) * Math.PI);
        const [a, b, c, d] = [[x0 + bulge(k), y0, z0], [x0 + bulge(k + 1), y0, z1], [x1 + bulge(k + 1), y1, z1], [x1 + bulge(k), y1, z0]];
        out.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    return part(triangles(out), 0x9fdcea, { glow: WATER, vary: 0.02 });
  };
  parts.push(sheet(14, 0, 13, 41.5, 27, 5), sheet(19, 1, 17, 27.4, -1, 6), part(box(9, 1.2, 12, 12, 41, 0), 0x9fdcea, { glow: WATER }));
  // Rock on both sides of the notch and spray at its foot.
  parts.push(...rock({ x: 16, z: -12, height: 47, radius: 7.4, seed: 111, sides: 14, taper: 0.8 }), ...rock({ x: 17, z: 13, height: 43, radius: 7.6, seed: 113, sides: 14, taper: 0.78 }));
  for (let i = 0; i < 12; i += 1) parts.push(part(new THREE.IcosahedronGeometry(1.8 + hash(i, 5) * 1.8, 1).scale(1, 0.7, 1).translate(26 + hash(i, 6) * 3, 0.5, -8 + i * 1.6), 0xffffff, { vary: 0.02, glow: 0.12 }));
  parts.push(...pine(16, 47.6, -12, 9, 4), ...pine(17, 43.6, 14, 8, 6), ...pine(2, ground.heightAt(2, 22), 22, 9, 8), ...pine(3, ground.heightAt(3, -24), -24, 10, 9), ...bush(18, 43.8, 9, 2, 3), ...bush(14, 47.8, -8, 2, 5));
  return assemble(parts, { cells: 84 });
}

/** Storm gate: a clawed tower, one on each side, that leans over the water. */
function gate() {
  const [hull, plate, edge] = [0x2f3650, 0x46506e, 0x6b7796];
  const HOT = 0xff3f7a;
  const parts = [];
  const steps = 11;
  // Spine: rises straight, then bends towards the rail (+x).
  const at = (t) => [-2 + 19 * t ** 3.2, t * 92 - 4];
  for (let i = 0; i < steps; i += 1) {
    const [t0, t1] = [i / steps, (i + 1) / steps];
    const [[x0, y0], [x1, y1]] = [at(t0), at(t1)];
    const lean = Math.atan2(x1 - x0, y1 - y0);
    const long = Math.hypot(x1 - x0, y1 - y0);
    const size = 13 * (1 - ((t0 + t1) / 2) * 0.72);
    const put = (geometry, tone, options) => parts.push(part(geometry.rotateZ(-lean).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), tone, options));
    put(box(size, long * 0.96, size * 1.25), i % 2 ? hull : plate, { seed: i });
    put(box(size * 0.5, long * 0.8, size * 1.45), plate, { seed: i + 3 });
    put(box(size * 1.16, long * 0.22, size * 1.36, 0, long * 0.34, 0), edge, { seed: i + 7 });
    // Burning seam on the side of the rail, and spikes on the other.
    put(box(0.6, long * 0.62, size * 0.22, size * 0.5 + 0.1, 0, 0), HOT, { glow: 2.2, vary: 0 });
    for (const side of [-1, 1]) put(box(size * 0.16, long * 0.5, 0.5, 0, 0, side * size * 0.73), HOT, { glow: 1.6, vary: 0 });
    if (i > 1 && i % 2) put(new THREE.ConeGeometry(size * 0.26, size * 1.1, 4).rotateZ(Math.PI / 2.6).translate(-size * 0.85, long * 0.1, 0), edge);
  }
  const [tx, ty] = at(1);
  parts.push(part(new THREE.ConeGeometry(2.6, 13, 4).rotateZ(-1.15).translate(tx + 5, ty + 2.4, 0), edge), part(new THREE.OctahedronGeometry(2.2).translate(tx + 1, ty - 4, 0), HOT, { glow: 3 }));
  // Foot: a ring of plates on black rock.
  for (let i = 0; i < 8; i += 1) parts.push(part(box(6.4, 7, 2, 0, 1.6, 12.4).rotateX(-0.12).rotateY((i / 8) * TAU), i % 2 ? plate : hull, { seed: i }));
  parts.push(...boulders(10, 16, 3, 21));
  return assemble(parts, { cells: 84 });
}

/** Lightning between the tips of a pair of gates, spanning x = -1..1; only lit while it strikes. */
function arc() {
  const out = [];
  const cuts = 18;
  const y = (i, seed) => Math.sin((i / cuts) * Math.PI) * -7 + (i % cuts ? (hash(i, seed) - 0.5) * 9 : 0);
  for (const seed of [3, 8]) {
    for (let i = 0; i < cuts; i += 1) {
      const [a, b] = [[(i / cuts) * 2 - 1, y(i, seed)], [((i + 1) / cuts) * 2 - 1, y(i + 1, seed)]];
      const w = seed === 3 ? 0.55 : 0.25;
      out.push(a[0], a[1] - w, 0, b[0], b[1] - w, 0, b[0], b[1] + w, 0, a[0], a[1] - w, 0, b[0], b[1] + w, 0, a[0], a[1] + w, 0);
    }
  }
  return assemble([part(triangles(out), 0xffb0d8, { glow: 6, vary: 0 })], { shade: 0 });
}

/** Three friendly craft in line abreast, far away, each drawing a fading trail; flying to +x. */
export function patrol() {
  const parts = [];
  [[0, 0, 0], [-15, -2, 11], [-17, 2, -12]].forEach(([x, y, z]) => {
    const craft = [
      part(new THREE.ConeGeometry(1.1, 9, 5).rotateZ(-Math.PI / 2), WHITE), part(triangles([1, 0, 0, -4, 0, -6.5, -3, 0, 0, 1, 0, 0, -3, 0, 0, -4, 0, 6.5, 1, -0.1, 0, -3, -0.1, 0, -4, -0.1, -6.5, 1, -0.1, 0, -4, -0.1, 6.5, -3, -0.1, 0]), 0xe8eef6),
      part(box(2.4, 2.6, 0.25, -3.6, 1.2, 0), 0xf28a5c), part(new THREE.OctahedronGeometry(0.9).scale(1.6, 1, 1).translate(-4.8, 0, 0), 0x9fe8ff, { glow: 3 }),
      ...[-6, 6].map((side) => part(triangles([-4, 0.22, side, -4, -0.22, side, -62, 0, side, -4, -0.22, side, -4, 0.22, side, -62, 0, side]), WHITE, { glow: 0.5 })),
    ];
    parts.push(...craft.map((p) => p.translate(x, y, z)));
  });
  return assemble(parts, { shade: 0 });
}

export const LANDMARK_MODELS = {
  windTower: { build: windTower },
  rotor: { build: rotor },
  guardian: { build: guardian },
  skyport: { build: skyport, faces: true },
  falls: { build: falls, faces: true },
  gate: { build: gate, faces: true },
  arc: { build: arc },
  patrol: { build: patrol },
};
