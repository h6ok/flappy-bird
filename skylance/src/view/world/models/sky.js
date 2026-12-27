/** Shapes of the slow background layers: clouds and distant mountains. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise2, roughen } from '../shaping.js';

/** Copy of a ball without the triangles that lie inside other balls. */
function exposed(ball, others) {
  const { position, normal } = ball.attributes;
  const inside = (i) => others.some(({ x, y, z, reach }) => (position.getX(i) - x) ** 2 + (position.getY(i) - y) ** 2 + (position.getZ(i) - z) ** 2 < reach);
  const positions = [];
  const normals = [];
  for (let i = 0; i < position.count; i += 3) {
    if (inside(i) && inside(i + 1) && inside(i + 2)) continue;
    positions.push(...position.array.subarray(i * 3, i * 3 + 9));
    normals.push(...normal.array.subarray(i * 3, i * 3 + 9));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return out;
}

/** A cumulus: overlapping puffs on a flat base. */
export function cloudGeometry(rng) {
  const puffs = [];
  const balls = [];
  const puff = (x, y, z, size) => {
    balls.push({ x, y, z, reach: (size * 0.96) ** 2 });
    puffs.push(new THREE.IcosahedronGeometry(size, size > 0.36 ? 2 : 1).translate(x, y, z));
  };
  for (let i = 0; i < 7; i += 1) {
    const x = (i / 6 - 0.5) * 2;
    const size = (1 - x * x * 0.62) * (0.4 + rng() * 0.16);
    puff(x * 1.3, size * (0.3 + rng() * 0.3), (rng() - 0.5) * 0.7, size);
  }
  // Heaped tops, off centre.
  for (let i = 0; i < 4; i += 1) {
    const size = 0.24 + rng() * 0.2;
    puff((rng() - 0.6) * 1.1, 0.52 + rng() * 0.42, 0.15 + rng() * 0.4, size);
  }
  // Faces buried in a neighbour are never seen.
  const cloud = mergeGeometries(puffs.map((ball, i) => exposed(ball, balls.filter((_, k) => k !== i))));
  const { position, normal } = cloud.attributes;
  for (let i = 0; i < position.count; i += 1) {
    if (position.getY(i) > 0.04) continue;
    position.setY(i, 0.04 + position.getY(i) * 0.12);
    normal.setXYZ(i, 0, -1, 0);
  }
  return cloud;
}

/** A jagged island ridge, one unit wide. */
export function mountainGeometry() {
  const geometry = new THREE.PlaneGeometry(2, 1.1, 22, 9).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i) * 1.8;
    const fall = Math.max(0, 1 - Math.hypot(x, z * 0.95));
    const ridge = 1 - Math.abs(noise2(x * 3.1 + 9, z * 3.1 + 4) * 2 - 1);
    position.setY(i, fall ** 0.85 * (0.35 + 0.6 * ridge + 0.25 * noise2(x * 8, z * 8)) - 0.03);
  }
  const flat = roughen(geometry, 0.02).toNonIndexed();
  flat.computeVertexNormals();
  flat.deleteAttribute('uv');
  return flat;
}
