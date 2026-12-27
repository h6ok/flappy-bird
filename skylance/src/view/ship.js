/** The player's craft. */
import * as THREE from 'three';
import { PLAYER } from '../config.js';

export function createShip(scene) {
  const hull = new THREE.MeshStandardMaterial({ color: 0xe8edf5, flatShading: true, metalness: 0.3, roughness: 0.45 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x2f6bff, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: 0x7fe3ff });
  const ship = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4, 6).rotateX(-Math.PI / 2), hull);
  const wingShape = new THREE.Shape([[0, -0.6], [2.8, 0.9], [2.8, 1.5], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wingGeometry = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: false }).rotateX(Math.PI / 2);
  const right = new THREE.Mesh(wingGeometry, accent);
  const left = right.clone();
  left.scale.x = -1;
  const engine = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), glow);
  engine.position.z = 2;
  ship.add(body, right, left, engine);
  scene.add(ship);

  return {
    object: ship,
    update(state, _dt, time) {
      const p = state.player;
      ship.visible = state.status !== 'over' && (p.invulnerable === 0 || Math.floor(time * 20) % 2 === 0);
      ship.position.set(p.x, p.y, p.z);
      const roll = p.rollT > 0 ? p.rollDir * (1 - p.rollT / PLAYER.rollTime) * Math.PI * 4 : 0;
      ship.rotation.set(p.pitch, -p.yaw, -p.yaw * 1.4 - roll, 'YXZ');
      engine.scale.setScalar(p.boosting ? 1.8 : p.braking ? 0.6 : 1 + Math.sin(time * 40) * 0.08);
    },
    onEvent(_event) {},
  };
}
