import { expect, test } from 'vitest';
import * as THREE from 'three';
import { buildAirframe } from './airframe.js';
import { buildGlass } from './cockpit.js';
import { finish } from '../steps.js';
import { bakeOcclusion } from './occlusion.js';
import { buildFlap, buildWing } from './wing.js';

const triangles = (geometry) => geometry.index.count / 3;

test('the craft stays within its triangle budget', () => {
  const total = triangles(finish(buildAirframe())) + triangles(finish(buildGlass())) + 2 * (triangles(finish(buildWing())) + triangles(finish(buildFlap())));
  expect(total).toBeLessThan(40000);
});

test('equal vertices are shared', () => {
  const geometry = finish(buildAirframe());
  expect(geometry.getAttribute('position').count).toBeLessThan(geometry.index.count / 2);
});

test('every vertex attribute is finite and normals are unit length', () => {
  const geometry = finish(buildAirframe());
  for (const { array } of Object.values(geometry.attributes)) expect(array.every(Number.isFinite)).toBe(true);
  const normal = geometry.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) expect(v.fromBufferAttribute(normal, i).length()).toBeCloseTo(1, 3);
});

test('the left wing mirrors the right one, with faces still turned outwards', () => {
  const volume = (geometry) => {
    const p = geometry.toNonIndexed().getAttribute('position');
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let sum = 0;
    for (let i = 0; i < p.count; i += 3) sum += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
    return sum;
  };
  const [right, left] = [finish(buildWing()), finish(buildWing({ mirror: true }))];
  expect(volume(right)).toBeGreaterThan(0);
  expect(volume(left)).toBeCloseTo(volume(right), 5);
});

test('sheltered surfaces are baked darker than open ones', () => {
  const mesh = new THREE.Mesh(finish(buildAirframe()));
  mesh.updateMatrixWorld(true);
  finish(bakeOcclusion([mesh]));
  const surface = mesh.geometry.getAttribute('surface');
  const values = Array.from({ length: surface.count }, (_, i) => surface.getZ(i));
  expect(values.some((v) => v < 0.4)).toBe(true);
  expect(values.some((v) => v === 1)).toBe(true);
});
