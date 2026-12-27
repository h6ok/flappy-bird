/** Agile drone: a hot bloom inside two pinwheels of hooked blades that turn against each other. */
import * as THREE from 'three';
import { GLOW, INK, ball, chargeOrb, glow, hoop, hull, lazy, sculpt, slab, spike, turned } from '../kit.js';

const BLADES = 4;

const geometry = lazy(() => {
  // A hooked blade: wide at the hub, sweeping round to a point.
  const blade = slab([[-0.45, 0.5], [0.55, 0.6], [1.05, 1.5], [1.9, 2.15], [3, 2.2], [1.7, 2.75], [0.4, 2.2], [-0.3, 1.3]], 0.14, 0.07);
  const edge = slab([[0.72, 0.8], [1.15, 1.45], [1.95, 2.02], [3.05, 2.14], [1.9, 2.3], [1, 1.75], [0.55, 1]], 0.26, 0.04);
  const wheel = (color, trim, flip) => {
    const s = sculpt();
    for (let i = 0; i < BLADES; i++) {
      const rot = [0, flip ? Math.PI : 0, (i / BLADES) * Math.PI * 2];
      s.add(blade, color, { rot }).add(edge, trim, { rot });
    }
    return s.add(hoop(0.95, 0.17, 12, 6), INK.steel).done();
  };
  return {
    front: wheel(INK.plate, INK.orange, false),
    back: wheel(INK.hull, INK.magenta, true),
    body: sculpt()
      .add(turned([[0, -2.6], [0.35, -1.9], [0.8, -0.9], [0.9, 0], [0.72, 0.4]], 8), INK.hull, { rot: [Math.PI / 2, 0, 0] })
      .add(spike(0.16, 1.2, 5), INK.steel, { at: [0, 0, 1.3] })
      .done(),
    light: sculpt({ shade: false }).add(ball(0.66, 1), GLOW.magenta, { at: [0, 0, 0.35] }).done(),
  };
});

export function createWeaver() {
  const { front, back, body, light } = geometry();
  const object = new THREE.Group();
  const rotorA = hull(front);
  const rotorB = hull(back);
  rotorA.position.z = 0.1;
  rotorB.position.z = -0.7;
  const charge = chargeOrb([0, 0, 1.5]);
  object.add(hull(body), glow(light), rotorA, rotorB, charge);
  return { object, parts: { rotorA, rotorB, charge } };
}
