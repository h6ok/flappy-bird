/** Smoke, sparks, spray and debris for enemy craft: one instanced draw call. */
import * as THREE from 'three';

const CAPACITY = 140;

export function createPuffs(scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshBasicMaterial(),
    CAPACITY,
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const puffs = Array.from({ length: CAPACITY }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, grow: 0, age: 1, life: 1, gravity: 0, spin: 0,
  }));
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < CAPACITY; i++) mesh.setColorAt(i, color.setHex(0xffffff));
  mesh.count = CAPACITY;
  scene.add(mesh);
  let next = 0;

  /** @param {{ size?: number, grow?: number, life?: number, gravity?: number, color?: number }} look */
  function puff(x, y, z, vx, vy, vz, { size = 0.5, grow = 0, life = 0.6, gravity = 0, color: hex = 0x4a4654 }) {
    const i = next;
    next = (next + 1) % CAPACITY;
    Object.assign(puffs[i], { x, y, z, vx, vy, vz, size: size * (0.7 + ((i * 5) % 7) * 0.1), grow, life, gravity, age: 0, spin: i * 1.7 });
    mesh.setColorAt(i, color.setHex(hex));
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    puff,
    /** Debris and fire flying apart. */
    burst({ x, y, z }, count, speed, look) {
      for (let i = 0; i < count; i++) {
        const a = i * 2.4;
        const h = 1 - (2 * (i + 0.5)) / count;
        const r = Math.sqrt(1 - h * h);
        const v = speed * (0.6 + ((i * 7) % 5) * 0.12);
        puff(x, y, z, Math.cos(a) * r * v, h * v, Math.sin(a) * r * v, look);
      }
    },
    update(dt) {
      for (let i = 0; i < CAPACITY; i++) {
        const p = puffs[i];
        p.age += dt;
        const u = Math.min(1, p.age / p.life);
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const size = u >= 1 ? 0 : (p.size + p.grow * u) * (1 - u * u);
        matrix.compose(position.set(p.x, p.y, p.z), rotation.setFromEuler(euler.set(p.spin + p.age * 3, p.spin, 0)), scale.setScalar(size));
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
