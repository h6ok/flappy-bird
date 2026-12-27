/** Shots, explosions and other short-lived effects. */
import * as THREE from 'three';
import { createEntityPool } from './entities.js';

export function createEffects(scene) {
  const direction = new THREE.Vector3();
  const forward = new THREE.Vector3(0, 0, 1);
  const bolt = new THREE.BoxGeometry(0.16, 0.16, 4);
  const orb = new THREE.SphereGeometry(0.7, 12, 8);
  const materials = {
    laser: new THREE.MeshBasicMaterial({ color: 0x8dffb0 }),
    charge: new THREE.MeshBasicMaterial({ color: 0xb6ff6a }),
    enemy: new THREE.MeshBasicMaterial({ color: 0xff5c8a }),
  };
  const shots = createEntityPool(scene, {
    create: (s) => new THREE.Mesh(s.kind === 'charge' ? orb : bolt, materials[s.kind]),
    update(view, s) {
      view.quaternion.setFromUnitVectors(forward, direction.set(s.vx, s.vy, s.vz).normalize());
    },
  });
  const enemyShots = createEntityPool(scene, { create: () => new THREE.Mesh(orb, materials.enemy) });

  const blasts = [];
  const blastGeometry = new THREE.IcosahedronGeometry(1, 1);
  function blast({ x, y, z }, radius, color, life = 0.45) {
    const mesh = new THREE.Mesh(blastGeometry, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    blasts.push({ mesh, radius, life, age: 0 });
  }

  return {
    update(state, dt) {
      shots.sync(state.shots);
      enemyShots.sync(state.enemyShots);
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.age += dt;
        const t = b.age / b.life;
        if (t >= 1) {
          scene.remove(b.mesh);
          b.mesh.material.dispose();
          blasts.splice(i, 1);
        } else {
          b.mesh.scale.setScalar(b.radius * (0.3 + 0.7 * Math.sqrt(t)));
          b.mesh.material.opacity = 1 - t;
        }
      }
    },
    onEvent(event) {
      if (event.type === 'enemyDown') blast(event, event.radius * 2, 0xffb347);
      else if (event.type === 'chargeBlast') blast(event, event.radius, 0xb6ff6a);
      else if (event.type === 'bomb') blast(event, event.radius, 0xfff2c0, 0.9);
      else if (event.type === 'spark' || event.type === 'enemyHit') blast(event, 1, 0xffffff, 0.12);
      else if (event.type === 'playerHit') blast(event, 2.5, 0xff5c5c, 0.25);
      else if (event.type === 'playerDown') blast(event, 7, 0xff8a3c, 0.9);
    },
  };
}
