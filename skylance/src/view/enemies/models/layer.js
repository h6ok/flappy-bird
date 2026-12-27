/** Mine layer: a wide, drooping ray with racks of mines under its wings. */
import * as THREE from 'three';
import { GLOW, INK, ball, barrel, block, chargeOrb, glow, hull, lazy, plate, sculpt, slab } from '../kit.js';

const geometry = lazy(() => {
  const s = sculpt()
    .add(plate([[-1.5, 2.6], [-0.7, 3.4], [0.7, 3.4], [1.5, 2.6], [1.9, -1.8], [0.6, -3.2], [-0.6, -3.2], [-1.9, -1.8]], 1.3, 0.35), INK.hull)
    .add(plate([[-0.8, 2.3], [0.8, 2.3], [1, -1.6], [-1, -1.6]], 0.3), INK.plate, { at: [0, 0.98, 0] })
    .both(plate([[1.4, 2.4], [4.6, 0.6], [4.8, -1.4], [1.6, -1.9]], 0.5, 0.16), INK.plate, { rot: [0, 0, -0.16] })
    .both(plate([[0, 0.6], [2.5, -1], [2.3, -2.2], [0, -1.4]], 0.36, 0.1), INK.hull, { at: [4.6, -0.75, 0], rot: [0, 0, -0.62] })
    .both(plate([[1.4, 2.56], [4.7, 0.75], [4.75, 0.3], [1.5, 2]], 0.62, 0.06), INK.orange, { rot: [0, 0, -0.16] })
    .both(barrel(0.16, 0.24, 3.4, 6), INK.steel, { at: [0.9, 0.2, -4] })
    .both(slab([[-0.1, 0], [0.5, 0], [0.8, 1.6], [0.4, 1.6]], 1, 0.06), INK.orange, { at: [0.8, 0.2, -5.2] });
  for (const x of [2.1, 3.3, 4.4]) {
    s.both(ball(0.46, 1), INK.dark, { at: [x, -1.05 - x * 0.14, 0.1] });
    s.both(block(0.16, 0.6, 0.5, 0.03), INK.steel, { at: [x, -0.6 - x * 0.14, 0.1] });
  }
  const light = sculpt({ shade: false })
    .both(block(0.5, 0.26, 0.2, 0.06), GLOW.orange, { at: [0.75, 0.25, 3.62] })
    .add(block(1.5, 0.16, 2.6, 0.05), GLOW.red, { at: [0, -1.05, 0] });
  for (const x of [2.1, 3.3, 4.4]) light.both(ball(0.2, 0), GLOW.red, { at: [x, -1.05 - x * 0.14, 0.52] });
  return { body: s.done(), light: light.done() };
});

export function createLayer() {
  const { body, light } = geometry();
  const object = new THREE.Group();
  const charge = chargeOrb([0, -1.4, 0]);
  object.add(hull(body), glow(light), charge);
  return { object, parts: { charge } };
}
