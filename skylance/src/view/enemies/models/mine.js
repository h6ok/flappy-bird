/** Contact mine: a spiked ball with a pulsing belt inside a warning ring. */
import * as THREE from 'three';
import { GLOW, INK, ball, glow, hoop, hull, lazy, sculpt } from '../kit.js';

const geometry = lazy(() => {
  const body = sculpt().add(ball(1.05, 1), INK.hull);
  const up = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const vertices = new THREE.IcosahedronGeometry(1).attributes.position;
  const seen = new Set();
  for (let i = 0; i < vertices.count; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(vertices, i).normalize();
    const key = n.toArray().map((v) => v.toFixed(2)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    angles.setFromQuaternion(turn.setFromUnitVectors(up, n));
    const rot = [angles.x, angles.y, angles.z];
    body.add(new THREE.ConeGeometry(0.24, 0.9, 5), INK.red, { at: n.clone().multiplyScalar(1.35).toArray(), rot });
  }
  return {
    body: body.done(),
    belt: sculpt({ shade: false }).add(hoop(1.04, 0.16, 16, 5), GLOW.red, { rot: [Math.PI / 2, 0, 0] }).done(),
    ring: sculpt({ shade: false }).add(hoop(2.05, 0.07, 20, 4), GLOW.orange).done(),
  };
});

export function createMine() {
  const { body, belt: beltGeometry, ring: ringGeometry } = geometry();
  const object = new THREE.Group();
  const core = new THREE.Group();
  const belt = glow(beltGeometry);
  const ring = glow(ringGeometry);
  core.add(hull(body), belt);
  object.add(core, ring);
  return { object, parts: { core, belt, ring } };
}
