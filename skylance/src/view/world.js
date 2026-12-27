/** Sky, light, ground, obstacles and items. */
import * as THREE from 'three';
import { createEntityPool } from './entities.js';

const HORIZON = 0x9fd4e8;

export function createWorld(scene) {
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 90, 330);
  scene.add(new THREE.HemisphereLight(0xdff4ff, 0x3a5c50, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1d0, 2.4);
  sun.position.set(-40, 60, 20);
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2c7f94, flatShading: true, roughness: 0.6 }),
  );
  scene.add(ground);

  const stone = new THREE.MeshStandardMaterial({ color: 0x8a93a3, flatShading: true });
  const box = new THREE.BoxGeometry(2, 2, 2);
  const obstacles = createEntityPool(scene, {
    create(o) {
      const mesh = new THREE.Mesh(box, stone);
      mesh.scale.set(o.hw, o.hh, o.hd);
      return mesh;
    },
  });

  const itemColors = { ring: 0xffd76a, bomb: 0xff6a5a, laser: 0x6affd0 };
  const ringGeometry = new THREE.TorusGeometry(1.5, 0.28, 8, 24);
  const items = createEntityPool(scene, {
    create: (item) =>
      new THREE.Mesh(ringGeometry, new THREE.MeshStandardMaterial({
        color: itemColors[item.type], emissive: itemColors[item.type], emissiveIntensity: 0.7,
      })),
    update(view, _item, time) { view.rotation.y = time * 2.5; },
    remove: (view) => view.material.dispose(),
  });

  return {
    /** @param {object} state game state @param {number} _dt @param {number} time seconds */
    update(state, _dt, time) {
      const { z } = state.player;
      ground.position.z = Math.round(z / 10) * 10 - 300;
      sun.position.z = z + 20;
      sun.target.position.z = z - 30;
      obstacles.sync(state.obstacles);
      items.sync(state.items, time);
    },
    onEvent(_event) {},
  };
}
