/** Tumbling hull chunks: one instanced mesh, a fixed ring of slots. */
import * as THREE from 'three';
import { random } from './timing.js';

export const DEBRIS_BUDGET = 120;
const GRAVITY = 22;

/** @param {(x: number, z: number, size: number) => void} onSplash a chunk hit the water */
export function createDebris(scene, onSplash) {
  // A sheared wedge reads as torn plating from every side.
  const geometry = new THREE.TetrahedronGeometry(1).scale(1, 0.45, 0.8);
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.6, metalness: 0.2 });
  const mesh = new THREE.InstancedMesh(geometry, material, DEBRIS_BUDGET);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const slots = Array.from({ length: DEBRIS_BUDGET }, () => ({
    life: 0, size: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, angle: 0, axis: new THREE.Vector3(0, 1, 0),
  }));
  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  slots.forEach((_, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, colour);
  });
  mesh.visible = false;
  scene.add(mesh);
  let next = 0;

  return {
    spawn(x, y, z, vx, vy, vz, size, hex) {
      const s = slots[next];
      s.life = random(0.9, 1.9);
      s.size = size;
      s.x = x; s.y = y; s.z = z;
      s.vx = vx; s.vy = vy; s.vz = vz;
      s.spin = random(4, 14);
      s.angle = random(0, 6);
      s.axis.set(random(-1, 1), random(-1, 1), random(-1, 1)).normalize();
      mesh.setColorAt(next, colour.setHex(hex));
      mesh.instanceColor.needsUpdate = true;
      next = (next + 1) % DEBRIS_BUDGET;
    },
    clear() {
      for (const s of slots) s.life = 0;
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < DEBRIS_BUDGET; i++) {
        const s = slots[i];
        if (s.size === 0) continue;
        s.life -= dt;
        s.vy -= GRAVITY * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.angle += s.spin * dt;
        if (s.y < 0 && s.life > 0) {
          if (s.size > 0.35) onSplash(s.x, s.z, s.size);
          s.life = 0;
        }
        const shown = s.life > 0 ? s.size * Math.min(1, s.life * 3) : 0;
        if (shown === 0) s.size = 0;
        mesh.setMatrixAt(i, matrix.compose(position.set(s.x, s.y, s.z), rotation.setFromAxisAngle(s.axis, s.angle), scale.setScalar(shown)));
        any = true;
      }
      mesh.visible = any;
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
