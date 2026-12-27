/** Vines that hang down to the sleeping moths of the roost, so that none of them sleeps on air. */
import * as THREE from 'three';
import { SPAWN_AHEAD } from '../../../../config.js';
import { ROOST_AHEAD } from '../../../../sim/valley/groups.js';
import { VALLEY } from '../../../../sim/valley/stage.js';

/** The feet of a moth are this far above its middle, metres. */
const FEET = 1.1;

/** Where the script lets something sleep: metres along the rail, x, y. */
export const SLEEPERS = VALLEY.script.filter(({ path }) => path === 'roost').map(({ at, x, y }) => [at + ROOST_AHEAD, x, y]);

export function createPerches(geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, SLEEPERS.length);
  const helper = new THREE.Object3D();
  SLEEPERS.forEach(([along, x, y], i) => {
    helper.position.set(x, y + FEET, -along);
    helper.rotation.y = i * 2.4;
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  });
  mesh.frustumCulled = false;
  const [first, last] = [SLEEPERS[0][0], SLEEPERS[SLEEPERS.length - 1][0]];
  return {
    object: mesh,
    update(distance) {
      mesh.visible = distance > first - SPAWN_AHEAD && distance < last + 20;
    },
  };
}
