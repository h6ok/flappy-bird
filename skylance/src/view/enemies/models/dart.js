/** Light fighter: gull wings with hot leading edges and a forked tail. */
import * as THREE from 'three';
import { GLOW, INK, barrel, block, chargeOrb, glow, hull, lazy, plate, sculpt, spike } from '../kit.js';

const geometry = lazy(() => {
  const wing = plate([[0.3, 1], [2.5, -0.5], [2.9, -1.5], [2.1, -1.2], [0.4, -1.1]], 0.16);
  const edge = plate([[0.3, 1.16], [2.55, -0.34], [2.95, -1.4], [2.5, -0.62], [0.4, 0.8]], 0.24, 0.05);
  const tip = plate([[0, 0.5], [1.5, -0.9], [1.7, -1.7], [0.1, -0.9]], 0.12, 0.05);
  return {
    body: sculpt()
      .add(spike(0.62, 2.6, 6), INK.hull, { at: [0, 0, 1.5], scale: [1, 0.8, 1] })
      .add(barrel(0.62, 0.42, 1.9, 6), INK.plate, { at: [0, 0, -0.7], scale: [1, 0.85, 1] })
      .add(block(0.5, 0.36, 1.5), INK.dark, { at: [0, 0.46, -0.3], rot: [0.12, 0, 0] })
      .both(wing, INK.plate, { rot: [0, 0, 0.34] })
      .both(edge, INK.red, { rot: [0, 0, 0.34] })
      .both(tip, INK.red, { at: [2.55, 0.92, 0], rot: [0, 0, -0.75], scale: 0.85 })
      .both(plate([[0, 0], [0.35, -1.7], [0.05, -1.5]], 0.1, 0.04), INK.steel, { at: [0.3, 0.2, -1], rot: [0, 0, 1] })
      .both(barrel(0.12, 0.15, 1.3, 6), INK.steel, { at: [1.15, 0.22, 0.75] })
      .done(),
    light: sculpt({ shade: false })
      .add(block(0.62, 0.17, 0.4, 0.05), GLOW.orange, { at: [0, 0.3, 1.02], rot: [0.28, 0, 0] })
      .add(barrel(0.3, 0.36, 0.2, 8), GLOW.orange, { at: [0, 0, -1.7] })
      .done(),
  };
});

export function createDart() {
  const object = new THREE.Group();
  const { body, light } = geometry();
  const charge = chargeOrb([0, 0, 2.9]);
  object.add(hull(body), glow(light), charge);
  return { object, parts: { charge } };
}
