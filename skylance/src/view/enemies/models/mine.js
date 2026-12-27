/** Contact mine: a ball of horns around a hot belt, inside a turning warning ring. */
import * as THREE from 'three';
import { createForge, lazy, spun } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around } from '../shapes.js';

/** Directions through the corners of an icosahedron, as Euler angles for +z. */
function corners() {
  const at = new THREE.IcosahedronGeometry(1).attributes.position;
  const found = new Map();
  for (let i = 0; i < at.count; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(at, i).normalize();
    found.set(n.toArray().map((v) => v.toFixed(2)).join(), n);
  }
  const front = new THREE.Vector3(0, 0, 1);
  return [...found.values()].map((n) => {
    const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(front, n));
    return [x, y, z];
  });
}

export const mine = lazy(() => createForge({ scale: 1.05 })
  .joint('body')
  .joint('core')
  .add('core', (kit) => {
    spun(kit, [[-1, 0, P.night], [-0.94, 0.36, P.night], [-0.7, 0.72, P.night], [-0.36, 0.94, P.plum], [-0.2, 1.0, P.bone], [-0.17, 0.86, P.coal]], { segments: 18 });
    spun(kit, [[0.17, 0.86, P.coal], [0.2, 1.0, P.bone], [0.36, 0.94, P.plum], [0.7, 0.72, P.night], [0.94, 0.36, P.night], [1, 0, P.night]], { segments: 18 });
    around(6, (a) => kit.at({ turn: [0, a, 0] }, () => {
      for (const y of [-1, 1]) kit.at({ move: [0, y * 0.52, 0.86], turn: [y * -0.62, 0, 0] }, () => kit.box(0.1, 0.6, 0.08, P.iron, 0.1));
    }));
    for (const turn of corners()) {
      kit.at({ turn }, () => kit.lathe([[0.86, 0.3, P.copper], [1.02, 0.28, P.copper], [1.05, 0.17, P.crimson], [1.5, 0.09, P.crimson], [1.52, 0.1, P.eye], [1.68, 0, P.eye]], { segments: 9 }));
    }
  })
  .joint('belt', { parent: 'core' })
  .add('belt', (kit) => spun(kit, [[-0.17, 0.9, P.hotDim], [-0.08, 0.98, P.eye], [0.08, 0.98, P.eye], [0.17, 0.9, P.hotDim]], { segments: 18 }))
  .joint('ring')
  .add('ring', (kit) => {
    around(16, (a, i) => {
      if (i % 4 === 3) return;
      kit.at({ turn: [0, 0, a] }, () => kit.at({ move: [0, 2.1, 0] }, () => kit.box(0.74, 0.12, 0.16, i % 4 === 1 ? P.slit : P.bone, 0.14)));
    });
  })
  .build());
