/** Enemy craft, keyed by the types in sim/enemies.js. */
import * as THREE from 'three';
import { createEntityPool } from './entities.js';

const COLORS = { dart: 0xd8433b, weaver: 0xe08b2d, turret: 0x6b4fa0, gunship: 0x8c2f39, warden: 0x3d3550 };

export function createEnemyViews(scene) {
  const geometry = new THREE.OctahedronGeometry(1);
  const pool = createEntityPool(scene, {
    create(enemy) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: COLORS[enemy.type], flatShading: true }));
      mesh.scale.setScalar(enemy.radius);
      return mesh;
    },
    update(view, enemy, time) {
      view.material.emissive.setHex(enemy.hitFlash > 0 ? 0xffffff : 0x000000);
      view.rotation.y = time + enemy.phase;
    },
    remove: (view) => view.material.dispose(),
  });
  return {
    update: (state, _dt, time) => pool.sync(state.enemies, time),
    onEvent(_event) {},
  };
}
