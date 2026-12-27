/** Pick-up models: a golden repair ring, a crimson bomb and twin emerald laser crystals. */
import * as THREE from 'three';
import { assemble, box, part } from '../shaping.js';

const GOLD = 0xff9408;
const CRIMSON = 0xf01808;
const EMERALD = 0x00c97c;
const STEEL = 0xaab6cc;

function ringModel() {
  const parts = [part(new THREE.TorusGeometry(1.75, 0.24, 6, 28), GOLD, { glow: 0.4 })];
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(part(box(0.9, 0.62, 0.72, 0, 1.75, 0).rotateZ(angle), STEEL, { glow: 0.25 }));
  }
  // The cross of a repair kit in the middle.
  parts.push(part(box(1.5, 0.46, 0.4), 0xffd24a, { glow: 0.9 }), part(box(0.46, 1.5, 0.4), 0xffd24a, { glow: 0.9 }));
  return assemble(parts);
}

function bombModel() {
  const parts = [
    part(new THREE.IcosahedronGeometry(1.05, 1), CRIMSON, { glow: 0.5 }),
    part(new THREE.CylinderGeometry(1.12, 1.12, 0.34, 12), STEEL, { glow: 0.2 }),
    part(new THREE.CylinderGeometry(0.34, 0.5, 0.6, 8).translate(0, 1.2, 0), STEEL, { glow: 0.2 }),
    part(new THREE.IcosahedronGeometry(0.3, 0).translate(0, 1.72, 0), 0xffd070, { glow: 3 }),
  ];
  for (let i = 0; i < 4; i += 1) {
    parts.push(part(box(0.16, 0.95, 0.8, 0, -1.2, 0.72).rotateY((i / 4) * Math.PI * 2), STEEL, { glow: 0.2 }));
  }
  return assemble(parts);
}

function laserModel() {
  const parts = [];
  for (const x of [-0.72, 0.72]) {
    parts.push(part(new THREE.OctahedronGeometry(0.62, 0).scale(0.85, 2.9, 0.85).translate(x, 0, 0), EMERALD, { glow: 0.7, vary: 0.2 }));
  }
  parts.push(
    part(box(2.5, 0.34, 0.5, 0, -0.35, 0), STEEL, { glow: 0.2 }),
    part(box(0.34, 0.9, 0.42, 0, 0, 0), STEEL, { glow: 0.2 }),
  );
  return assemble(parts);
}

/**
 * By item type: `build(materials) => ({ geometry, material })`, the halo colour
 * and how the model turns.
 */
export const ITEMS = {
  ring: { build: (materials) => ({ geometry: ringModel(), material: materials.item }), tone: GOLD, spin: 1.6, swing: true },
  bomb: { build: (materials) => ({ geometry: bombModel(), material: materials.item }), tone: CRIMSON, spin: 2.1 },
  laser: { build: (materials) => ({ geometry: laserModel(), material: materials.item }), tone: EMERALD, spin: 2.6 },
};
