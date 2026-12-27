/**
 * Obstacle models, centred on the collision box and filling it: `hw`, `hh`, `hd`
 * are its half extents. Amber bands mark everything that is solid.
 */
import * as THREE from 'three';
import { assemble, box, hash, part } from '../shaping.js';

const LIGHT = 0x8794ab;
const MID = 0x5d6d88;
const DARK = 0x2c374d;
const AMBER = 0xff9a2e;

/** A square block with cut corners, `w` x `h` x `d` in full size. */
function block(w, h, d, y, cut = 0.16) {
  const x = w / 2;
  const z = d / 2;
  const c = Math.min(w, d) * cut;
  const shape = new THREE.Shape([
    [-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c],
  ].map(([px, pz]) => new THREE.Vector2(px, pz)));
  return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - h / 2, 0);
}

/** Tall ruin column: plinth, stacked drums, light bands and a capital. */
function pillar(hw, hh, hd) {
  const [w, h, d] = [hw * 2, hh * 2, hd * 2];
  const parts = [];
  const base = Math.min(3, h * 0.16);
  const cap = Math.min(2.4, h * 0.12);
  // The foot goes below the waterline.
  parts.push(part(block(w, base + 3, d, -hh + base / 2 - 1.5, 0.1), MID));
  parts.push(part(block(w, cap * 0.55, d, hh - cap * 0.275, 0.1), LIGHT));
  parts.push(part(block(w * 0.94, cap * 0.45, d * 0.94, hh - cap * 0.775, 0.14), DARK));
  const from = -hh + base;
  const span = h - base - cap;
  const drums = Math.max(2, Math.round(span / 3.4));
  const size = span / drums;
  for (let i = 0; i < drums; i += 1) {
    const y = from + (i + 0.5) * size;
    const slim = 0.9 + hash(i, drums) * 0.06;
    parts.push(part(block(w * slim, size - 0.28, d * slim, y, 0.2), i % 2 ? LIGHT : 0x74839c, { seed: i + 3 }));
    // Bands sit in the joints and shine on all sides.
    const lit = i === 1 || i === drums - 1;
    parts.push(part(block(w * (lit ? 0.955 : 0.84), 0.4, d * (lit ? 0.955 : 0.84), y - size / 2, 0.2), lit ? AMBER : DARK, { glow: lit ? 2.4 : 0, vary: 0 }));
    // Fluting on the broad faces.
    for (const side of [-0.22, 0.22]) {
      parts.push(part(box(w * 0.05, size * 0.6, d * slim + 0.04, w * side * 0.8, y, 0), DARK));
      parts.push(part(box(w * slim + 0.04, size * 0.6, d * 0.05, 0, y, d * side * 0.8), DARK));
    }
  }
  return assemble(parts);
}

/** Bridge across the whole corridor, with light strips on both edges. */
function beam(hw, hh, hd) {
  const [w, h, d] = [hw * 2, hh * 2, hd * 2];
  const parts = [part(box(w, h * 0.62, d * 0.9, 0, 0, 0), 0x6b7a94)];
  parts.push(part(box(w, h * 0.17, d, 0, hh - h * 0.085, 0), LIGHT));
  parts.push(part(box(w, h * 0.17, d, 0, -hh + h * 0.085, 0), LIGHT));
  const segments = Math.max(3, Math.round(w / 6));
  for (let i = 0; i <= segments; i += 1) {
    const x = Math.max(-hw + 0.45, Math.min(hw - 0.45, -hw + (i / segments) * w));
    parts.push(part(box(0.9, h * 0.68, d * 0.99, x, 0, 0), MID));
    if (i === segments) continue;
    parts.push(part(box(w / segments - 2.2, h * 0.2, d * 0.94, -hw + ((i + 0.5) / segments) * w, 0, 0), AMBER, { glow: 2.4, vary: 0 }));
  }
  return parts;
}

/** Towers that carry a beam; they stand outside the flight corridor. */
function beamWithTowers(hw, hh, hd, y) {
  const parts = beam(hw, hh, hd);
  for (const side of [-1, 1]) {
    const tower = [
      part(block(6, y + hh + 6, 6, (hh + 6 - y) / 2 - 1), MID),
      part(block(7, 1.2, 7, hh + 5), LIGHT),
      part(block(5, 2.4, 5, hh + 6.6), 0x74839c),
      part(block(7, 2.4, 7, -y + 0.6), LIGHT),
      part(new THREE.ConeGeometry(4, 3.4, 4).rotateY(Math.PI / 4).translate(0, hh + 9.4, 0), 0x3c4a66),
    ];
    parts.push(...tower.map((p) => p.translate(side * (hw + 2.4), 0, 0)));
  }
  return assemble(parts);
}

/** Model factories by obstacle type: `(obstacle, materials) => ({ geometry, material })`. */
export const OBSTACLES = {
  pillar: ({ hw, hh, hd }, materials) => ({ geometry: pillar(hw, hh, hd), material: materials.obstacle }),
  beam: ({ hw, hh, hd, y }, materials) => ({ geometry: beamWithTowers(hw, hh, hd, y), material: materials.obstacle }),
};
