/** Rammer: a long lance with three fins and an oversized burner. */
import * as THREE from 'three';
import { GLOW, INK, barrel, chargeOrb, glow, hoop, hull, lazy, plate, sculpt, spike } from '../kit.js';

const geometry = lazy(() => {
  const body = sculpt()
    .add(spike(0.6, 3.6, 6), INK.bone, { at: [0, 0, 3.4] })
    .add(barrel(0.6, 0.9, 1.4, 6), INK.red, { at: [0, 0, 0.9] })
    .add(barrel(0.9, 0.75, 2.4, 6), INK.hull, { at: [0, 0, -1] })
    .add(barrel(1.05, 0.95, 0.5, 9), INK.steel, { at: [0, 0, -2.4] });
  const fin = plate([[0.5, 0.6], [2.9, -1.9], [3.1, -3.3], [2.3, -2.5], [0.6, -1.9]], 0.18);
  const edge = plate([[0.5, 0.75], [2.95, -1.75], [3.15, -3.2], [2.7, -2], [0.6, 0.3]], 0.26, 0.05);
  for (let i = 0; i < 3; i++) {
    const rot = [0, 0, Math.PI / 2 + (i * Math.PI * 2) / 3];
    body.add(fin, INK.hull, { rot }).add(edge, INK.orange, { rot });
  }
  return {
    body: body.done(),
    light: sculpt({ shade: false })
      .add(hoop(0.66, 0.09, 12, 5), GLOW.red, { at: [0, 0, 1.6] })
      .add(barrel(0.8, 0.8, 0.12, 9), GLOW.orange, { at: [0, 0, -2.62] })
      .done(),
    flame: sculpt({ shade: false })
      .add(spike(0.7, 3.4, 7), GLOW.orange, { at: [0, 0, -1.7], rot: [Math.PI, 0, 0] })
      .add(spike(0.42, 2.2, 7), GLOW.white, { at: [0, 0, -1.2], rot: [Math.PI, 0, 0], scale: [1.25, 1.25, 1] })
      .done(),
  };
});

export function createInterceptor() {
  const { body, light, flame: flameGeometry } = geometry();
  const object = new THREE.Group();
  const flame = glow(flameGeometry);
  flame.position.z = -2.6;
  const charge = chargeOrb([0, 0, 5.2]);
  object.add(hull(body), glow(light), flame, charge);
  return { object, parts: { flame, charge }, steady: [flame] };
}
