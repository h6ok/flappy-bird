/** Shows the solid obstacles of the rules; the models live in `models/obstacles.js`. */
import * as THREE from 'three';
import { createEntityPool } from '../entities.js';
import { OBSTACLES } from './models/obstacles.js';

/** @param {object[]} known script entries worth preparing, so none is modelled mid-flight */
export function createObstacles(scene, materials, known) {
  const models = new Map();
  function modelFor(o) {
    // Types this view does not know yet still get a solid, fitting shape.
    const type = OBSTACLES[o.type] ? o.type : o.hw > o.hh * 2 ? 'beam' : 'pillar';
    const designs = OBSTACLES[type];
    // The place decides the design: the same tower stands there on every run.
    const design = Math.abs(Math.round((o.at ?? -o.z) / 10 + o.x * 0.7)) % designs.length;
    const key = [type, design, o.y, o.hw, o.hh, o.hd].join();
    if (!models.has(key)) models.set(key, designs[design](o, materials));
    return models.get(key);
  }
  function build(o) {
    const { geometry, material } = modelFor(o);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  const pool = createEntityPool(scene, { create: build });
  return {
    /** Work to spread over the title screen: each builds a sample of a known obstacle. */
    steps: known.slice(1).map((o) => () => build(o)),
    /** Something to compile and upload before the first obstacle appears. */
    samples: known.slice(0, 1).map(build),
    update: (state) => pool.sync(state.obstacles),
  };
}
