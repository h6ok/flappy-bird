/** Catamaran raider that runs ahead and fires over its stern (+z). */
import * as THREE from 'three';
import { GLOW, INK, barrel, block, chargeOrb, glow, hull, lazy, materials, plate, sculpt, slab } from '../kit.js';

const geometry = lazy(() => {
  const pontoon = plate([[-0.55, 2.6], [0.55, 2.6], [0.6, -1.2], [0, -4], [-0.6, -1.2]], 0.9, 0.14);
  const fin = slab([[-1.4, 0], [1.2, 0], [0.4, 3.1], [-0.3, 3.4]], 0.16, 0.05);
  const wake = new THREE.BufferGeometry();
  wake.setAttribute('position', new THREE.Float32BufferAttribute([
    1.3, 0, -3, 2.3, 0, 2, 6.4, 0, 15, 2.3, 0, -1, 1.3, 0, -3, 6.4, 0, 15,
    -1.3, 0, -3, -2.3, 0, 2, -6.4, 0, 15, -2.3, 0, -1, -1.3, 0, -3, -6.4, 0, 15,
    1.2, 0, 2.4, -1.2, 0, 2.4, 0, 0, 10,
  ], 3));
  return {
    body: sculpt()
      .both(pontoon, INK.hull, { at: [1.75, -0.55, 0] })
      .both(plate([[-0.62, 2.7], [0.62, 2.7], [0.66, -1.1], [0, -4.1], [-0.66, -1.1]], 0.16, 0.05), INK.red, { at: [1.75, -0.35, 0] })
      .add(block(3.6, 0.5, 3.4), INK.plate, { at: [0, 0.1, -0.2] })
      .add(slab([[-1.1, 0], [1.1, 0], [0.7, 0.95], [-0.7, 0.95]], 1.9, 0.12), INK.hull, { at: [0, 0.4, -0.5] })
      .add(fin, INK.magenta, { at: [0, 1.2, -1], rot: [0, Math.PI / 2, 0] })
      .done(),
    gun: sculpt()
      .add(slab([[-1, -0.4], [1, -0.4], [0.8, 0.7], [-0.8, 0.7]], 0.5, 0.1), INK.steel)
      .both(barrel(0.2, 0.24, 1.7, 8), INK.dark, { at: [0.5, 0.1, 1] })
      .done(),
    light: sculpt({ shade: false }).add(block(1.1, 0.22, 0.16, 0.05), GLOW.red, { at: [0, 0.35, 0.35] }).done(),
    wake,
  };
});

export function createSkiff() {
  const { body, gun: gunGeometry, light, wake } = geometry();
  const object = new THREE.Group();
  const gun = new THREE.Group();
  gun.position.set(0, 1.35, 0.9);
  const charge = chargeOrb([0, 0.1, 2]);
  gun.add(hull(gunGeometry), glow(light), charge);
  const foam = new THREE.Mesh(wake, materials.foam);
  foam.position.y = -0.85;
  object.add(hull(body), gun, foam);
  return { object, parts: { gun, foam, charge }, steady: [foam] };
}
