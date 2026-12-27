/** Trees and shrubs. `detail` 0 gives the version for distant copies. */
import * as THREE from 'three';
import { hash, part, roughen, triangles } from '../shaping.js';

const TAU = Math.PI * 2;
const choose = (list, n) => list[Math.floor(hash(n, 77) * list.length)];

/** One frond: a folded, drooping blade with notched edges, visible from both sides. */
function frond(length, droop, detail) {
  const steps = detail ? 4 : 2;
  const out = [];
  const spine = (t) => [Math.sin(t * 2.2) * length * 0.24 - t * t * length * droop, t * length * (1 - t * 0.12)];
  const width = (t) => length * 0.17 * Math.max(0, Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI)) ** 0.7;
  for (let i = 0; i < steps; i += 1) {
    const [t0, t1] = [i / steps, (i + 1) / steps];
    const [y0, z0] = spine(t0);
    const [y1, z1] = spine(t1);
    const w0 = width(t0);
    const w1 = i === steps - 1 ? 0 : width(t1);
    for (const side of [-1, 1]) {
      const a = [0, y0, z0];
      const b = [0, y1, z1];
      const c = [side * w0, y0 - w0 * 0.55, z0 + length * 0.05];
      const d = [side * w1, y1 - w1 * 0.55, z1 + length * 0.03];
      for (const face of [[a, c, b], [b, c, d]]) out.push(...face.flat(), ...[face[0], face[2], face[1]].flat());
    }
  }
  return triangles(out);
}

export function palm(x, y, z, size, seed, detail = 1) {
  const parts = [];
  const lean = 0.1 + hash(seed, 1) * 0.28;
  const turn = hash(seed, 2) * TAU;
  const joints = detail ? 5 : 2;
  const at = (t) => [x + Math.cos(turn) * lean * size * t * t, y + size * t, z + Math.sin(turn) * lean * size * t * t];
  for (let i = 0; i < joints; i += 1) {
    const [a, b] = [at(i / joints), at((i + 1) / joints)];
    const [low, high] = [size * (0.05 - (i / joints) * 0.022), size * (0.042 - (i / joints) * 0.022)];
    const trunk = new THREE.CylinderGeometry(high * 1.12, low, size / joints, detail ? 6 : 4, 1, true);
    const { position } = trunk.attributes;
    for (let v = 0; v < position.count; v += 1) {
      const end = position.getY(v) > 0 ? b : a;
      position.setXYZ(v, position.getX(v) + end[0], end[1], position.getZ(v) + end[2]);
    }
    parts.push(part(trunk, i % 2 ? 0x9a7049 : 0xb4875b));
  }
  const top = at(1);
  const count = detail ? 9 : 6;
  for (let i = 0; i < count; i += 1) {
    const young = i % 3 === 2;
    const blade = frond(size * (0.5 + hash(seed, i + 20) * 0.12), young ? 0.3 : 0.68 + hash(seed, i) * 0.2, detail)
      .rotateY((i / count) * TAU + hash(seed, i + 5) * 0.4).translate(...top);
    parts.push(part(blade, young ? 0x9ac25c : i % 2 ? 0x5c9742 : 0x74ac4c, { vary: 0.1, seed: seed + i }));
  }
  if (detail) {
    for (let i = 0; i < 3; i += 1) {
      const nut = new THREE.OctahedronGeometry(size * 0.035).translate(top[0] + Math.cos(i * 2.1) * size * 0.05, top[1] - size * 0.03, top[2] + Math.sin(i * 2.1) * size * 0.05);
      parts.push(part(nut, 0x7a4f2c));
    }
  }
  return parts;
}

/** A slim cypress of two or three stacked flames. */
export function cypress(x, y, z, size, seed, detail = 1) {
  const tone = choose([0x3b6a43, 0x4a7a48, 0x2f5c3d], seed);
  const tiers = detail ? 3 : 1;
  const parts = [];
  for (let i = 0; i < tiers; i += 1) {
    const t = i / tiers;
    const height = size * (detail ? 0.56 : 1);
    const cone = new THREE.ConeGeometry(size * 0.15 * (1 - t * 0.45), height, detail ? 7 : 5, 1);
    parts.push(part(roughen(cone, size * 0.012, seed + i).translate(x, y + size * (detail ? 0.33 + t * 0.62 : 0.52), z), tone, { seed: seed + i, vary: 0.12 }));
  }
  if (detail) parts.push(part(new THREE.CylinderGeometry(size * 0.02, size * 0.03, size * 0.14, 5).translate(x, y + size * 0.04, z), 0x7a5a3c));
  return parts;
}

/** An umbrella pine: bent trunk under flat green clouds. */
export function pine(x, y, z, size, seed, detail = 1) {
  const bend = (hash(seed, 3) - 0.5) * size * 0.4;
  const trunk = new THREE.CylinderGeometry(size * 0.025, size * 0.05, size * 0.75, 5, 1);
  const { position } = trunk.attributes;
  for (let v = 0; v < position.count; v += 1) if (position.getY(v) > 0) position.setX(v, position.getX(v) + bend);
  const parts = [part(trunk.translate(x, y + size * 0.36, z), 0x93603f)];
  for (let i = 0; i < (detail ? 3 : 2); i += 1) {
    const r = size * (i ? 0.2 : 0.32);
    const cloud = roughen(new THREE.IcosahedronGeometry(r, detail).scale(1.25, 0.5, 1.15), r * 0.07, seed + i);
    const angle = i * 2.3 + seed;
    const off = i ? size * 0.24 : 0;
    parts.push(part(cloud.translate(x + bend + Math.cos(angle) * off, y + size * (0.8 - (i ? 0.1 * hash(seed, i) : 0)), z + Math.sin(angle) * off), (_, n) => (n.y > 0.2 ? 0x6fa04a : 0x3f7043), { seed: seed + i, vary: 0.1 }));
  }
  return parts;
}

export function bush(x, y, z, size, seed, detail = 1) {
  const tone = choose([0x5c8f42, 0x7da84a, 0x4b7d45], seed);
  const parts = [];
  for (let i = 0; i < (detail ? 3 : 1); i += 1) {
    const r = size * (i ? 0.62 : 1);
    const ball = roughen(new THREE.IcosahedronGeometry(r, 0).scale(1.15, 0.8, 1.05), r * 0.12, seed + i);
    parts.push(part(ball.translate(x + (i ? Math.cos(i * 2 + seed) * size * 0.95 : 0), y + r * 0.4, z + (i ? Math.sin(i * 2 + seed) * size * 0.95 : 0)), tone, { seed: seed + i, vary: 0.1 }));
  }
  // Blossom on some of them.
  if (detail && hash(seed, 8) > 0.6) {
    for (let i = 0; i < 4; i += 1) {
      parts.push(part(new THREE.OctahedronGeometry(size * 0.17).translate(x + (hash(seed, i) - 0.5) * size * 1.6, y + size * 1.02, z + (hash(seed, i + 9) - 0.5) * size * 1.6), 0xf06a9a));
    }
  }
  return parts;
}
