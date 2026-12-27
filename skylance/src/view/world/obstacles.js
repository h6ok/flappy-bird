/** Shows the solid obstacles of the rules; the models live in `models/obstacles.js`. */
import * as THREE from 'three';
import { createEntityPool } from '../entities.js';
import { OBSTACLES } from './models/obstacles.js';

/** @param {object[]} known obstacles worth preparing, so none is modelled mid-flight */
export function createObstacles(scene, materials, known) {
  const models = new Map();
  function modelFor(o) {
    // Types this view does not know yet still get a solid, fitting shape.
    const type = OBSTACLES[o.type] ? o.type : o.hw > o.hh * 2 ? 'beam' : 'pillar';
    const key = [type, o.y, o.hw, o.hh, o.hd].join();
    if (!models.has(key)) models.set(key, OBSTACLES[type](o, materials));
    return models.get(key);
  }
  function build(o) {
    const { geometry, material } = modelFor(o);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  known.forEach(modelFor);
  const pool = createEntityPool(scene, { create: build });
  return {
    /** Something to compile and upload before the first obstacle appears. */
    samples: known.map(build),
    update: (state) => pool.sync(state.obstacles),
  };
}
