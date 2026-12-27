/** Pick-up models: a golden repair ring, a crimson bomb and twin emerald laser crystals. */
import * as THREE from 'three';
import { assemble, box, column, part } from '../shaping.js';

const GOLD = 0xff9408;
const CRIMSON = 0xf01808;
const EMERALD = 0x00b46a;
/** Deep, because light and glow wash it out. */
const CRYSTAL = 0x009a4e;
const STEEL = 0xaab6cc;
const GRAPHITE = 0x36435a;

/** Repeat parts around the z axis (`axis` 'z') or the y axis. */
const around = (count, build, axis = 'z', offset = 0) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * Math.PI * 2 + offset;
  return build(i).map((p) => (axis === 'z' ? p.rotateZ(angle) : p.rotateY(angle)));
}).flat();

function ringModel() {
  return assemble([
    part(new THREE.TorusGeometry(1.72, 0.24, 8, 36), GOLD, { glow: 0.4, vary: 0.02 }),
    part(new THREE.TorusGeometry(1.34, 0.07, 4, 36), 0xffe08a, { glow: 1.6, vary: 0 }),
    ...around(4, () => [
      part(box(0.86, 0.5, 0.74, 0, 1.76, 0), STEEL, { glow: 0.2 }), part(box(0.5, 0.2, 0.86, 0, 1.9, 0), GRAPHITE), part(box(0.16, 0.5, 0.2, 0, 1.46, 0), STEEL),
    ], 'z', Math.PI / 4),
    // The cross of a repair kit in the middle.
    part(box(1.5, 0.48, 0.4), 0xffd24a, { glow: 0.9 }), part(box(0.48, 1.5, 0.4), 0xffd24a, { glow: 0.9 }),
    part(new THREE.CylinderGeometry(0.34, 0.34, 0.56, 6).rotateX(Math.PI / 2), STEEL),
  ], { shade: 0.35, cells: 24 });
}

function bombModel() {
  return assemble([
    part(new THREE.IcosahedronGeometry(0.98, 2), CRIMSON, { glow: 0.3, vary: 0.02 }),
    // Armour: two caps and an equator with bolts.
    part(new THREE.SphereGeometry(1.1, 14, 3, 0, Math.PI * 2, 0, 0.72), STEEL), part(new THREE.SphereGeometry(1.1, 14, 3, 0, Math.PI * 2, Math.PI - 0.72, 0.72), GRAPHITE),
    part(new THREE.CylinderGeometry(1.14, 1.14, 0.3, 16), STEEL),
    ...around(8, () => [part(box(0.18, 0.18, 0.12, 0, 0, 1.13), 0xffd070, { glow: 1.6 })], 'y'),
    // Cap and lit fuse.
    part(column(0.32, 0.46, 0.34, 8, 0, 1, 0), GRAPHITE), part(column(0.2, 0.2, 0.3, 8, 0, 1.34, 0), STEEL), part(new THREE.OctahedronGeometry(0.34).scale(0.8, 1.3, 0.8).translate(0, 1.95, 0), 0xffd070, { glow: 3 }),
    // Fins in a shroud.
    ...around(4, () => [part(box(0.12, 0.9, 0.9, 0, -1.3, 0.62), STEEL), part(box(0.14, 0.34, 0.92, 0, -1.6, 0.62), CRIMSON, { glow: 0.5 })], 'y', Math.PI / 4),
    part(new THREE.TorusGeometry(1.02, 0.09, 5, 16).rotateX(Math.PI / 2).translate(0, -1.62, 0), STEEL),
  ], { shade: 0.4, cells: 24 });
}

function laserModel() {
  const parts = [];
  for (const x of [-0.8, 0.8]) {
    parts.push(
      part(new THREE.CylinderGeometry(0.42, 0.42, 1.7, 6).translate(x, 0.1, 0), CRYSTAL, { glow: 0.55, vary: 0.35 }),
      part(new THREE.ConeGeometry(0.42, 1.15, 6).translate(x, 1.52, 0), CRYSTAL, { glow: 0.95, vary: 0.35 }),
      part(new THREE.ConeGeometry(0.42, 0.7, 6).rotateX(Math.PI).translate(x, -1.1, 0), CRYSTAL, { glow: 0.4, vary: 0.3 }),
      part(new THREE.CylinderGeometry(0.56, 0.62, 0.5, 6).translate(x, -0.55, 0), GRAPHITE), part(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 6).translate(x, -0.24, 0), STEEL),
      part(box(0.16, 1.5, 0.3, x * 1.72, 0.1, 0).rotateZ(x * -0.08), STEEL),
    );
  }
  parts.push(
    part(box(1.3, 0.34, 0.5, 0, -0.55, 0), STEEL), part(new THREE.CylinderGeometry(0.4, 0.4, 0.62, 8).rotateX(Math.PI / 2).translate(0, -0.55, 0), GRAPHITE),
    part(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 8).rotateX(Math.PI / 2).translate(0, -0.55, 0), 0xb8ffe6, { glow: 1.8 }),
  );
  return assemble(parts, { shade: 0.35, cells: 24 });
}

/**
 * By item type: `build(materials) => ({ geometry, material })`, the halo colour
 * and how the model turns.
 */
export const ITEMS = {
  ring: { build: (materials) => ({ geometry: ringModel(), material: materials.item }), tone: GOLD, spin: 1.6, swing: true },
  bomb: { build: (materials) => ({ geometry: bombModel(), material: materials.item }), tone: CRIMSON, spin: 2.1 },
  laser: { build: (materials) => ({ geometry: laserModel(), material: materials.item }), tone: EMERALD, spin: 1.8, swing: true },
};
