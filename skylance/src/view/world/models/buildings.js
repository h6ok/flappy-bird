/** Houses, towers, columns and other things people built. `detail` 0 is for distant copies. */
import * as THREE from 'three';
import { box, column, gable, hash, pane, part } from '../shaping.js';

const TAU = Math.PI * 2;
const PLASTER = [0xfff4e2, 0xfbe0bd, 0xf6cba8, 0xfbeed0, 0xf2b79a];
const ROOF = [0xd8693f, 0xc7553a, 0xe07c4b];
const TRIM = 0xe9d6b6;
const SHUTTER = [0x3f8fa8, 0x4d7f9e, 0x5a9a7a];
const GLASS = 0x34506e;
export const STONE = [0xeadabd, 0xd9c4a0, 0xc7ae8a];
/** Old machinery in the ruins glows teal; amber is reserved for obstacles. */
const RUNE = 0x4fe8d8;
const choose = (list, n) => list[Math.floor(hash(n, 77) * list.length)];
const place = (parts, x, y, z, turn = 0) => parts.map((p) => p.rotateY(turn).translate(x, y, z));

/** A plastered house with a tiled gable, eaves, shutters and a chimney. */
export function house(x, y, z, { w, h, d, turn = 0, seed, detail = 1, foot = 4 }) {
  const wall = choose(PLASTER, seed);
  const roof = choose(ROOF, seed + 9);
  const parts = [
    part(box(w, h + foot, d, 0, (h - foot) / 2, 0), wall, { vary: 0.03 }),
    part(gable(w + 0.8, d * 0.36, d + 1).translate(0, h, 0), roof, { vary: 0.04 }),
  ];
  if (detail) {
    parts.push(part(box(w + 0.7, 0.22, d + 0.9, 0, h, 0), TRIM));
    parts.push(part(box(0.7, 1.7, 0.7, w * 0.28, h + d * 0.3, -d * 0.2), TRIM), part(box(0.95, 0.25, 0.95, w * 0.28, h + d * 0.3 + 0.9, -d * 0.2), roof));
  }
  const shutter = choose(SHUTTER, seed + 3);
  const floors = Math.max(1, Math.round(h / 2.8));
  for (const [face, span, depth] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) {
    // From afar a window is one wider pane, so nothing jumps when the versions swap.
    const count = detail ? Math.max(1, Math.round(span / 2.3)) : Math.min(2, Math.round(span / 2.3));
    for (let f = 0; f < floors; f += 1) {
      for (let i = 0; i < count; i += 1) {
        const wx = ((i + 0.5) / count - 0.5) * span;
        const wy = ((f + 0.55) / floors) * h;
        if (f === 0 && face === 0 && i === 0) {
          parts.push(part(pane(1.2, 2.2, wx, 1.1, depth / 2 + 0.06, face), 0x7a4e35));
          continue;
        }
        const lit = hash(seed, f * 7 + i * 3 + face * 10) > 0.82;
        parts.push(part(pane(detail ? 0.8 : 1.3, 1.15, wx, wy, depth / 2 + (detail ? 0.05 : 0.12), face), lit ? 0xffc66e : GLASS, { glow: lit ? 0.7 : 0 }));
        if (!detail) continue;
        for (const side of [-0.62, 0.62]) parts.push(part(pane(0.4, 1.25, wx + side, wy, depth / 2 + 0.07, face), shutter));
      }
    }
  }
  if (detail && hash(seed, 21) > 0.55) {
    // A balcony or an awning over the street.
    const tone = hash(seed, 22) > 0.5 ? 0xf2f0e6 : 0xe2574c;
    parts.push(part(box(w * 0.6, 0.18, 1.1, w * 0.12, h * 0.52, d / 2 + 0.55), tone));
    parts.push(part(box(w * 0.6, 0.6, 0.1, w * 0.12, h * 0.52 + 0.36, d / 2 + 1.05), 0x4a5a70));
  }
  return place(parts, x, y, z, turn);
}

/** Bell tower with an open belfry. */
export function campanile(x, y, z, height, seed, detail = 1) {
  const wall = PLASTER[1];
  const parts = [
    part(box(4, height + 4, 4, 0, height / 2 - 2, 0), wall, { vary: 0.03 }),
    part(box(4.7, 0.6, 4.7, 0, height, 0), TRIM),
    part(box(4.7, 0.6, 4.7, 0, height + 4, 0), TRIM),
    part(new THREE.ConeGeometry(3.3, 4.6, 4).rotateY(Math.PI / 4).translate(0, height + 6.5, 0), ROOF[0]),
  ];
  for (const [px, pz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) parts.push(part(box(0.8, 3.6, 0.8, px, height + 2, pz), wall));
  if (detail) {
    parts.push(part(column(0.45, 0.95, 1.5, 8, 0, height + 1.4, 0), 0xc9953f));
    for (let i = 0; i < 4; i += 1) {
      parts.push(part(pane(0.8, 2, 0, height * 0.72, 2.06, i * Math.PI / 2), GLASS));
      parts.push(part(new THREE.CircleGeometry(1.05, 12).translate(0, height * 0.46, 2.07).rotateY(i * Math.PI / 2), 0xf8f3e4, { glow: 0.2 }));
      parts.push(part(pane(0.14, 0.9, 0, height * 0.46 + 0.3, 2.1, i * Math.PI / 2), 0x35455c));
    }
    parts.push(part(column(0.05, 0.08, 1.8, 4, 0, height + 8.6, 0), 0x5b6b82));
  }
  return place(parts, x, y, z, hash(seed) * 0.4);
}

/** Chapel with a blue dome. */
export function chapel(x, y, z, turn, detail = 1) {
  const parts = [
    part(box(6, 9, 8, 0, 1, 0), PLASTER[0], { vary: 0.02 }),
    part(column(2.6, 2.7, 1.4, 12, 0, 5.4, 0), PLASTER[0]),
    part(new THREE.SphereGeometry(2.7, detail ? 14 : 8, detail ? 6 : 4, 0, TAU, 0, Math.PI / 2).translate(0, 6.7, 0), 0x2f86b8, { vary: 0.03 }),
    part(column(0.3, 0.4, 0.9, 6, 0, 9.3, 0), PLASTER[0]),
  ];
  if (detail) {
    parts.push(part(box(6.5, 0.4, 8.5, 0, 5.4, 0), TRIM), part(pane(1.5, 2.8, 0, 1.4, 4.06), 0x7a4e35), part(new THREE.CircleGeometry(0.75, 10).translate(0, 4, 4.06), GLASS));
    for (const side of [-1, 1]) for (const wz of [-2.2, 0.4, 2.6]) parts.push(part(pane(0.7, 1.9, side * wz, 3, 3.06, side * Math.PI / 2), GLASS));
  }
  return place(parts, x, y, z, turn);
}

/** Lighthouse with bands, gallery and lantern. */
export function lighthouse(x, y, z, height, seed, detail = 1) {
  const sides = detail ? 14 : 8;
  const parts = [part(column(3.7, 4.1, 3.2, sides, 0, -2, 0), STONE[1])];
  const bands = 5;
  const radius = (t) => 3 - t * 1.05;
  for (let i = 0; i < bands; i += 1) {
    parts.push(part(column(radius((i + 1) / bands), radius(i / bands), height / bands, sides, 0, 1.2 + (i * height) / bands, 0), i % 2 ? 0xd9503c : 0xfff6ea, { vary: 0.03 }));
  }
  const top = height + 1.2;
  parts.push(
    part(column(3.1, 2.2, 0.8, sides, 0, top, 0), 0x55657e),
    part(column(1.45, 1.45, 2.4, 8, 0, top + 0.8, 0), 0xffe0a0, { glow: 2.4 }),
    part(new THREE.ConeGeometry(2.4, 1.9, sides).translate(0, top + 4.1, 0), 0xc94f38),
  );
  if (detail) {
    for (let i = 0; i < 10; i += 1) parts.push(part(box(0.1, 1.1, 0.1, Math.cos((i / 10) * TAU) * 2.9, top + 1.3, Math.sin((i / 10) * TAU) * 2.9), 0xe9eef6));
    parts.push(part(new THREE.TorusGeometry(2.9, 0.07, 4, 20).rotateX(Math.PI / 2).translate(0, top + 1.85, 0), 0xe9eef6));
    for (let i = 0; i < 8; i += 1) parts.push(part(box(0.12, 2.4, 0.12, Math.cos((i / 8) * TAU) * 1.5, top + 2, Math.sin((i / 8) * TAU) * 1.5), 0x3f4e66));
    parts.push(part(column(0.06, 0.1, 1.6, 4, 0, top + 4.9, 0), 0x55657e), part(pane(1.3, 2.4, 0, 1.4, 4.02), 0x7a4e35));
    for (let i = 1; i < 4; i += 1) parts.push(part(pane(0.6, 1, 0, 1.2 + (i * height) / 4.4, radius(i / 4.4) + 0.12, i * 1.3), GLASS));
  }
  return place(parts, x, y, z, hash(seed) * TAU);
}

/** Fluted column; `broken` ends in a slanted stump. */
export function pillarOf(x, y, z, height, { radius = 0.85, broken = false, detail = 1 } = {}) {
  const sides = detail ? 12 : 6;
  const shaft = new THREE.CylinderGeometry(radius * 0.82, radius, height, sides);
  const { position } = shaft.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const angle = Math.atan2(position.getZ(i), position.getX(i));
    const flute = detail && Math.round((angle / TAU) * sides + sides) % 2 ? 0.88 : 1;
    const cut = broken && position.getY(i) > 0 ? (position.getX(i) + position.getZ(i) * 0.6) * 0.9 : 0;
    position.setXYZ(i, position.getX(i) * flute, position.getY(i) + cut, position.getZ(i) * flute);
  }
  const parts = [part(shaft.translate(x, y + height / 2 + 0.5, z), STONE[0], { seed: Math.abs(x * 13 + z) | 0 }), part(box(radius * 2.5, 0.5, radius * 2.5, x, y + 0.25, z), STONE[1])];
  if (!broken) {
    parts.push(part(column(radius * 1.25, radius * 0.85, 0.5, sides, x, y + height + 0.5, z), STONE[1]), part(box(radius * 2.6, 0.45, radius * 2.6, x, y + height + 1.2, z), STONE[0]));
  }
  return parts;
}

/** A flight of steps from (x0, y0, z0) up to (x1, y1, z1). */
export function stairs([x0, y0, z0], [x1, y1, z1], width, detail = 1) {
  const count = Math.max(2, Math.round(Math.abs(y1 - y0) / (detail ? 0.75 : 2)));
  const turn = Math.atan2(x1 - x0, z1 - z0);
  const run = Math.hypot(x1 - x0, z1 - z0) / count;
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const y = y0 + (y1 - y0) * ((i + 1) / count);
    return part(box(width, 1.6, run * 1.15).rotateY(turn).translate(x0 + (x1 - x0) * t, y - 0.8, z0 + (z1 - z0) * t), i % 2 ? STONE[0] : STONE[1], { vary: 0.02 });
  });
}

/** Round arches in a row along z, open below; `ruin` is the share of fallen piers. */
export function arcade({ bays, bay, height, depth, seed, ruin = 0, detail = 1 }) {
  const parts = [];
  const spring = height * 0.58;
  const radius = bay * 0.36;
  for (let i = 0; i <= bays; i += 1) {
    const fallen = hash(i, seed) < ruin;
    const pier = fallen ? spring * (0.35 + hash(i, seed + 1) * 0.4) : spring;
    parts.push(part(box(depth, pier + 4, bay - radius * 2, 0, (pier - 4) / 2, i * bay), STONE[i % 2], { seed: i }));
    if (detail) parts.push(part(box(depth * 1.18, 0.7, bay - radius * 2 + 0.5, 0, pier, i * bay), STONE[2]), part(box(depth * 1.25, 2.4, bay - radius * 2 + 0.9, 0, 0.6, i * bay), STONE[2]));
    if (i === bays || fallen || hash(i + 1, seed) < ruin) continue;
    // The wall above the opening, as an extruded outline with a round bite.
    const shape = new THREE.Shape();
    shape.moveTo(-bay / 2, 0);
    shape.lineTo(-radius, 0);
    const cuts = detail ? 8 : 5;
    for (let c = 1; c <= cuts; c += 1) shape.lineTo(-Math.cos((c / cuts) * Math.PI) * radius, Math.sin((c / cuts) * Math.PI) * radius);
    shape.lineTo(bay / 2, 0);
    shape.lineTo(bay / 2, height - spring);
    shape.lineTo(-bay / 2, height - spring);
    const bite = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
    parts.push(part(bite.translate(0, spring, (i + 0.5) * bay), STONE[0], { seed: i + 3 }));
    parts.push(part(box(depth * 1.2, 0.7, bay, 0, height, (i + 0.5) * bay), STONE[1]));
    if (detail) parts.push(part(box(depth * 1.1, 1.5, 0.9, 0, spring + radius + 0.5, (i + 0.5) * bay), STONE[2]));
  }
  return parts.map((p) => p.translate(0, 0, (-bays * bay) / 2));
}

/** Slab of an older people, its carved lines still alight. */
export function runeStone(x, y, z, height, turn, detail = 1) {
  const w = height * 0.26;
  const parts = [
    part(new THREE.CylinderGeometry(w * 0.5, w * 0.74, height, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.6).translate(0, height / 2 - 1, 0), 0x6d7f95),
    part(new THREE.ConeGeometry(w * 0.5, w * 0.7, 4).rotateY(Math.PI / 4).scale(1, 1, 0.6).translate(0, height - 1 + w * 0.35, 0), 0x8798ad),
  ];
  if (detail) {
    for (const face of [0, Math.PI]) {
      for (let i = 0; i < 4; i += 1) {
        const t = 0.2 + i * 0.17;
        parts.push(part(pane(w * (i % 2 ? 0.22 : 0.5), height * 0.035, 0, height * t, w * (0.35 - t * 0.09) + 0.12, face), RUNE, { glow: 1.6, vary: 0 }));
      }
      parts.push(part(pane(height * 0.028, height * 0.5, 0, height * 0.46, w * 0.31 + 0.1, face), RUNE, { glow: 1.6, vary: 0 }));
    }
  }
  return place(parts, x, y, z, turn);
}

/** Harbour crane: lattice mast, jib and counterweight. */
export function crane(x, y, z, size, turn, detail = 1) {
  const yellow = 0xf0b13c;
  const steel = 0x51647f;
  const parts = [
    part(box(4, 1.2, 4, 0, 0.6, 0), steel),
    part(box(3, 2.6, 3.4, 0, size * 0.62 + 1.4, 0.4), 0xf4f0e6),
    part(pane(2.2, 1.2, 0, size * 0.62 + 1.7, 2.12), GLASS),
    part(box(1, 1, size * 1.15, 0, size * 0.62 + 3.4, size * 0.34), yellow),
    part(box(2.4, 2, 2.4, 0, size * 0.62 + 3, -size * 0.26), steel),
    part(box(0.12, size * 0.42, 0.12, 0, size * 0.62 + 3.2 - size * 0.21, size * 0.82), 0x2b3648),
    part(box(1.4, 1.1, 1.4, 0, size * 0.2 + 2.6, size * 0.82), 0xd9503c),
  ];
  for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) parts.push(part(box(0.4, size * 0.62, 0.4, px, size * 0.31 + 0.6, pz), yellow));
  if (detail) {
    for (let i = 0; i < 4; i += 1) {
      for (const face of [0, Math.PI / 2]) {
        for (const side of [-1.2, 1.2]) parts.push(part(box(3, 0.22, 0.22).rotateZ(i % 2 ? 0.75 : -0.75).translate(0, size * (0.1 + i * 0.145) + 0.6, side).rotateY(face), yellow));
      }
    }
    const stay = new THREE.CylinderGeometry(0.09, 0.09, size * 0.86, 4).rotateX(Math.PI / 2 + 0.24).translate(0, size * 0.62 + 5.4, size * 0.4);
    parts.push(part(stay, 0x2b3648), part(box(0.6, 4, 0.6, 0, size * 0.62 + 5.4, 0), yellow));
  }
  return place(parts, x, y, z, turn);
}

/** Radar mast on a small station: the coast is watched. */
export function station(x, y, z, turn, detail = 1) {
  const dish = new THREE.SphereGeometry(2.6, detail ? 14 : 8, 4, 0, TAU, 0, 0.95).rotateX(Math.PI).translate(0, 2, 0).rotateX(0.95);
  const parts = [
    part(box(6, 4.4, 5, 0, 1, 0), 0xf1f4f8), part(box(6.5, 0.5, 5.5, 0, 3.3, 0), 0x44587a), part(column(0.35, 0.6, 5, 6, 1.4, 3.4, 0), 0x8fa0b8),
    part(dish.translate(1.4, 8.6, 0), 0xf7f9fc), part(box(5, 0.5, 0.08, 0, 1.4, 2.54), 0x2f6bb0),
  ];
  if (detail) {
    parts.push(part(pane(1.1, 2.2, -1.8, 0.4, 2.56), 0x44587a), part(column(0.06, 0.1, 6, 4, -2, 3.5, -1), 0x8fa0b8), part(new THREE.OctahedronGeometry(0.28).translate(-2, 9.6, -1), 0xff5040, { glow: 2.4 }));
  }
  return place(parts, x, y, z, turn);
}
