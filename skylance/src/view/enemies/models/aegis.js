/** Shield bearer: a slim craft that hides behind a wall of hexagonal panes. */
import * as THREE from 'three';
import { GLOW, INK, barrel, block, chargeOrb, glow, hull, lazy, materials, plate, sculpt, spike } from '../kit.js';

const hexagon = (radius) => new THREE.CylinderGeometry(radius, radius, 0.12, 6).rotateX(Math.PI / 2);
const CELLS = [[0, 0]];
for (let i = 0; i < 6; i++) CELLS.push([Math.cos((i / 6) * Math.PI * 2) * 2.05, Math.sin((i / 6) * Math.PI * 2) * 2.05]);
/** The panes curve back towards the craft. */
const bow = (x, y) => 2.9 - Math.hypot(x, y) * 0.32;

const geometry = lazy(() => {
  const panes = sculpt({ shade: false });
  const frame = sculpt({ shade: false });
  for (const [x, y] of CELLS) {
    const rot = [y * 0.14, -x * 0.14, 0];
    panes.add(hexagon(1.02), GLOW.magenta, { at: [x, y, bow(x, y)], rot });
    frame.add(new THREE.TorusGeometry(1.1, 0.075, 4, 6).rotateZ(Math.PI / 6), GLOW.magenta, { at: [x, y, bow(x, y)], rot });
  }
  return {
    panes: panes.done(),
    frame: frame.done(),
    body: sculpt()
      .add(spike(0.75, 2.2, 6), INK.plate, { at: [0, 0, 1.1] })
      .add(barrel(0.75, 0.5, 2.6, 6), INK.hull, { at: [0, 0, -1.2] })
      .both(plate([[0.4, 0.3], [2.2, -0.9], [2.4, -2.2], [0.4, -1.8]], 0.2), INK.hull, { rot: [0, 0, 0.5] })
      .both(plate([[0.4, 0.3], [1.9, -0.9], [2.1, -2.2], [0.4, -1.8]], 0.2), INK.plate, { rot: [0, 0, -0.5] })
      .both(barrel(0.1, 0.14, 2.8, 5), INK.magenta, { at: [0.95, 0.5, 1.2], rot: [-0.1, 0.22, 0] })
      .both(barrel(0.1, 0.14, 2.8, 5), INK.magenta, { at: [0.95, -0.5, 1.2], rot: [0.1, 0.22, 0] })
      .done(),
    light: sculpt({ shade: false })
      .add(block(0.7, 0.2, 0.3, 0.05), GLOW.red, { at: [0, 0.38, 0.95] })
      .add(barrel(0.3, 0.4, 0.2, 8), GLOW.magenta, { at: [0, 0, -2.6] })
      .done(),
  };
});

export function createAegis() {
  const { panes, frame, body, light } = geometry();
  const object = new THREE.Group();
  const shield = new THREE.Group();
  const glass = new THREE.Mesh(panes, materials.shield);
  shield.add(glass, glow(frame));
  const charge = chargeOrb([0, 0, 2.3]);
  object.add(hull(body), glow(light), shield, charge);
  return { object, parts: { shield, glass, charge }, steady: [glass] };
}
