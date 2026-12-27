/**
 * Bakes ambient occlusion into the `surface` attribute once, when the model is
 * built: the parts are rasterised into a coarse voxel grid, then every vertex
 * looks around in a few directions.
 */
import * as THREE from 'three';
import { inPortions } from '../steps.js';

const CELL = 0.05;
const REACH = [0.09, 0.17, 0.3, 0.48];
const RAYS = 26;
const PORTION = 512; // triangles or vertices handled between two yields

/**
 * @param {THREE.Mesh[]} meshes with up-to-date world matrices
 * @yields wherever it may be interrupted
 */
export function* bakeOcclusion(meshes) {
  const box = new THREE.Box3();
  const points = meshes.map((mesh) => {
    const p = mesh.geometry.getAttribute('position').clone().applyMatrix4(mesh.matrixWorld);
    box.union(new THREE.Box3().setFromBufferAttribute(p));
    return p.array;
  });
  box.expandByScalar(0.6);
  const size = box.getSize(new THREE.Vector3()).divideScalar(CELL).ceil();
  const solid = new Uint8Array(size.x * size.y * size.z);
  const index = (x, y, z) =>
    (Math.floor((z - box.min.z) / CELL) * size.y + Math.floor((y - box.min.y) / CELL)) * size.x + Math.floor((x - box.min.x) / CELL);

  for (const [m, mesh] of meshes.entries()) {
    const p = points[m];
    const corners = mesh.geometry.index.array;
    yield* inPortions(corners.length / 3, PORTION, (from, to) => {
      for (let t = from * 3; t < to * 3; t += 3) {
        const [a, b, c] = [corners[t] * 3, corners[t + 1] * 3, corners[t + 2] * 3];
        const longest = Math.max(
          Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]),
          Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]),
        );
        const steps = Math.ceil(longest / CELL) + 1;
        for (let i = 0; i <= steps; i++) {
          for (let j = 0; j <= steps - i; j++) {
            const u = i / steps;
            const v = j / steps;
            const w = 1 - u - v;
            solid[index(
              p[a] * w + p[b] * u + p[c] * v,
              p[a + 1] * w + p[b + 1] * u + p[c + 1] * v,
              p[a + 2] * w + p[b + 2] * u + p[c + 2] * v,
            )] = 1;
          }
        }
      }
    });
  }

  // Fibonacci sphere; each vertex uses the half it faces.
  const directions = new Float64Array(RAYS * 3);
  for (let i = 0; i < RAYS; i++) {
    const y = 1 - ((i + 0.5) / RAYS) * 2;
    const r = Math.sqrt(1 - y * y);
    directions.set([Math.cos(i * 2.399963) * r, y, Math.sin(i * 2.399963) * r], i * 3);
  }
  /** Share of the sky seen from a point just off the surface, 0..1. */
  const look = (x, y, z, nx, ny, nz) => {
    let open = 0;
    let total = 0;
    for (let i = 0; i < directions.length; i += 3) {
      const dx = directions[i];
      const dy = directions[i + 1];
      const dz = directions[i + 2];
      const facing = dx * nx + dy * ny + dz * nz;
      if (facing < 0.25) continue;
      total += facing;
      let hit = 0;
      while (hit < REACH.length && !solid[index(x + dx * REACH[hit], y + dy * REACH[hit], z + dz * REACH[hit])]) hit++;
      open += (facing * hit) / REACH.length;
    }
    return total > 0 ? open / total : 1;
  };
  const rotation = new THREE.Matrix3();
  const normal = new THREE.Vector3();
  for (const [m, mesh] of meshes.entries()) {
    const p = points[m];
    const normals = mesh.geometry.getAttribute('normal').array;
    const surface = mesh.geometry.getAttribute('surface').array;
    rotation.getNormalMatrix(mesh.matrixWorld);
    yield* inPortions(p.length / 3, PORTION, (from, to) => {
      for (let i = from * 3; i < to * 3; i += 3) {
        normal.fromArray(normals, i).applyMatrix3(rotation).normalize();
        const off = CELL * 1.1; // so it does not shade itself
        surface[(i / 3) * 4 + 2] = look(p[i] + normal.x * off, p[i + 1] + normal.y * off, p[i + 2] + normal.z * off, normal.x, normal.y, normal.z);
      }
    });
  }
}
