/**
 * Bakes ambient occlusion into the `surface` attribute once, when the model is
 * built: the parts are rasterised into a coarse voxel grid, then every vertex
 * looks around in a few directions.
 */
import * as THREE from 'three';

const CELL = 0.05;
const REACH = [0.09, 0.17, 0.3, 0.48];
const RAYS = 26;

/** @param {THREE.Mesh[]} meshes with up-to-date world matrices */
export function bakeOcclusion(meshes) {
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

  for (const p of points) {
    for (let t = 0; t < p.length; t += 9) {
      const longest = Math.max(
        Math.hypot(p[t] - p[t + 3], p[t + 1] - p[t + 4], p[t + 2] - p[t + 5]),
        Math.hypot(p[t] - p[t + 6], p[t + 1] - p[t + 7], p[t + 2] - p[t + 8]),
      );
      const steps = Math.ceil(longest / CELL) + 1;
      for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps - i; j++) {
          const u = i / steps;
          const v = j / steps;
          const w = 1 - u - v;
          solid[index(
            p[t] * w + p[t + 3] * u + p[t + 6] * v,
            p[t + 1] * w + p[t + 4] * u + p[t + 7] * v,
            p[t + 2] * w + p[t + 5] * u + p[t + 8] * v,
          )] = 1;
        }
      }
    }
  }

  // Fibonacci sphere; each vertex uses the half it faces.
  const directions = Array.from({ length: RAYS }, (_, i) => {
    const y = 1 - ((i + 0.5) / RAYS) * 2;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.399963) * r, y, Math.sin(i * 2.399963) * r];
  });
  const rotation = new THREE.Matrix3();
  const normal = new THREE.Vector3();
  meshes.forEach((mesh, m) => {
    const p = points[m];
    const normals = mesh.geometry.getAttribute('normal');
    const surface = mesh.geometry.getAttribute('surface');
    rotation.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < normals.count; i++) {
      normal.fromBufferAttribute(normals, i).applyMatrix3(rotation).normalize();
      // Start just off the surface, so it does not shade itself.
      const x = p[i * 3] + normal.x * CELL * 1.1;
      const y = p[i * 3 + 1] + normal.y * CELL * 1.1;
      const z = p[i * 3 + 2] + normal.z * CELL * 1.1;
      let open = 0;
      let total = 0;
      for (const [dx, dy, dz] of directions) {
        const facing = dx * normal.x + dy * normal.y + dz * normal.z;
        if (facing < 0.25) continue;
        total += facing;
        const hit = REACH.findIndex((r) => solid[index(x + dx * r, y + dy * r, z + dz * r)]);
        open += hit < 0 ? facing : (facing * hit) / REACH.length;
      }
      surface.setZ(i, total > 0 ? open / total : 1);
    }
  });
}
