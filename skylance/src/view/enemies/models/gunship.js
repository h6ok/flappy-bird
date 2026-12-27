/** Heavy assault craft: twin ducted fans, slab armour and a chin battery. */
import * as THREE from 'three';
import { GLOW, INK, barrel, block, chargeOrb, glow, hoop, hull, lazy, plate, sculpt, slab } from '../kit.js';

const geometry = lazy(() => {
  const blades = sculpt();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    blades.add(block(0.42, 1.35, 0.1, 0.03), INK.steel, { at: [-Math.sin(a) * 0.85, Math.cos(a) * 0.85, 0], rot: [0, 0.5, a] });
  }
  blades.add(barrel(0.2, 0.4, 0.6, 8), INK.orange, { at: [0, 0, 0.1] });
  return {
    body: sculpt()
      .add(slab([[-1.9, -1], [1.9, -1], [2.5, 0.1], [1.5, 1.35], [-1.5, 1.35], [-2.5, 0.1]], 4.6, 0.3), INK.hull, { at: [0, 0, -0.6] })
      .add(slab([[-1.3, -0.7], [1.3, -0.7], [1.6, 0], [0.8, 0.7], [-0.8, 0.7], [-1.6, 0]], 1.6, 0.25), INK.plate, { at: [0, -0.05, 2.4] })
      .add(plate([[-0.55, 2], [0.55, 2], [1.1, -2.6], [-1.1, -2.6]], 0.3), INK.red, { at: [0, 1.75, -0.4] })
      .both(block(2.2, 0.7, 1.7), INK.plate, { at: [3.2, 0.25, -0.5], rot: [0, 0, -0.12] })
      .both(hoop(1.72, 0.42, 12, 6), INK.hull, { at: [5.4, 0, -0.2] })
      .both(hoop(1.8, 0.16, 12, 5), INK.red, { at: [5.4, 0, 0.3] })
      .both(slab([[-0.2, 0], [0.7, 0], [1.6, 2.4], [1, 2.4]], 1.5, 0.08), INK.red, { at: [1.6, 1.3, -2], rot: [0, 0, 0.1] })
      .add(block(2.5, 0.8, 1.6), INK.dark, { at: [0, -1.55, 1.2] })
      .both(barrel(0.26, 0.32, 2.4, 8), INK.steel, { at: [0.85, -1.6, 2.8] })
      .add(barrel(0.26, 0.32, 2.8, 8), INK.steel, { at: [0, -1.6, 2.9] })
      .done(),
    light: sculpt({ shade: false })
      .add(block(1.7, 0.28, 0.2, 0.06), GLOW.red, { at: [0, 0.36, 3.38] })
      .both(block(0.4, 0.4, 0.15, 0.05), GLOW.orange, { at: [2.1, 0.35, 1.86] })
      .both(barrel(0.5, 0.6, 0.2, 8), GLOW.orange, { at: [1, 0, -3.2] })
      .done(),
    blades: blades.done(),
  };
});

export function createGunship() {
  const { body, light, blades } = geometry();
  const object = new THREE.Group();
  const [fanLeft, fanRight] = [-5.4, 5.4].map((x) => {
    const fan = hull(blades);
    fan.position.set(x, 0, -0.2);
    return fan;
  });
  const charge = chargeOrb([0, -1.6, 4.5]);
  object.add(hull(body), glow(light), fanLeft, fanRight, charge);
  return { object, parts: { fanLeft, fanRight, charge } };
}
