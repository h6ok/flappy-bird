/** Emplacement on a stepped sea mount; the head tracks the ship. Origin is 1.6 m above the water. */
import * as THREE from 'three';
import { GLOW, INK, barrel, block, chargeOrb, glow, hoop, hull, lazy, sculpt, slab, turned } from '../kit.js';

const geometry = lazy(() => {
  const mount = sculpt()
    .add(turned([[3.3, -3.4], [3, -1.5], [2.4, -1.1], [2.3, -0.4], [1.5, -0.1], [1.35, 0.5], [0, 0.5]], 8), INK.stone)
    .add(hoop(2.42, 0.17, 8, 4), INK.orange, { at: [0, -0.72, 0], rot: [Math.PI / 2, 0, Math.PI / 8] });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    mount.add(block(0.7, 1.9, 0.9), INK.stoneLight, { at: [Math.cos(a) * 2.6, -1, Math.sin(a) * 2.6], rot: [0, -a + Math.PI / 2, 0] });
  }
  return {
    mount: mount.done(),
    head: sculpt()
      .add(slab([[-1.7, -0.7], [1.7, -0.7], [2, 0.1], [1.1, 1], [-1.1, 1], [-2, 0.1]], 1.7, 0.16), INK.hull)
      .add(block(1.5, 0.3, 1.9), INK.red, { at: [0, 1.12, -0.1] })
      .both(barrel(0.26, 0.34, 3, 8), INK.steel, { at: [1.25, 0, 2] })
      .both(barrel(0.38, 0.38, 0.6, 8), INK.red, { at: [1.25, 0, 3.2] })
      .both(slab([[0, -0.8], [0.7, -0.4], [0.5, 1.4], [0, 1]], 1.3, 0.08), INK.plate, { at: [2, 0, -0.2] })
      .done(),
    light: sculpt({ shade: false })
      .add(block(1.15, 0.34, 0.2, 0.06), GLOW.red, { at: [0, 0.35, 1.02] })
      .done(),
  };
});

export function createTurret() {
  const { mount, head: headGeometry, light } = geometry();
  const object = new THREE.Group();
  const head = new THREE.Group();
  head.position.y = 1.2;
  const charge = chargeOrb([0, 0, 3.7]);
  head.add(hull(headGeometry), glow(light), charge);
  object.add(hull(mount), head);
  return { object, parts: { head, charge } };
}
