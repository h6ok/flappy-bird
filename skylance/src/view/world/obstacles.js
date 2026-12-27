/** Shows the solid obstacles of the rules; the models live in `models/obstacles.js`. */
import * as THREE from 'three';
import { createEntityPool } from '../entities.js';
import { OBSTACLES } from './models/obstacles.js';

/** Metres from which a design's light version is drawn, if it has one. */
const LIGHT_FROM = 72;

export function createObstacles(scene, materials) {
  /**
   * The models for one stage, built when first needed.
   * @param {object[]} known script entries worth preparing, so none is modelled mid-flight
   * @param {typeof OBSTACLES} [own] the stage's own designs; types it lacks keep the usual ones
   */
  function stock(known, own = {}) {
    const models = new Map();
    const kinds = { ...OBSTACLES, ...own };
    function modelFor(o) {
      // Types this view does not know yet still get a solid, fitting shape.
      const type = kinds[o.type] ? o.type : o.hw > o.hh * 2 ? 'beam' : 'pillar';
      const designs = kinds[type];
      // The place decides the design: the same tower stands there on every run.
      const design = Math.abs(Math.round((o.at ?? -o.z) / 10 + o.x * 0.7)) % designs.length;
      const key = [type, design, o.y, o.hw, o.hh, o.hd].join();
      if (!models.has(key)) models.set(key, designs[design](o, materials));
      return models.get(key);
    }
    function build(o) {
      const { geometry, far, material, order = 0 } = modelFor(o);
      const [near, light] = [geometry, far].map((shape) => {
        if (!shape) return null;
        const mesh = new THREE.Mesh(shape, material);
        mesh.renderOrder = order;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      });
      return light ? new THREE.LOD().addLevel(near, 0).addLevel(light, LIGHT_FROM) : near;
    }
    return {
      build,
      /** Work to spread over the title screen: each builds a sample of a known obstacle. */
      steps: known.slice(1).map((o) => () => build(o)),
      /** Something to compile and upload before the first obstacle appears. */
      samples: known.slice(0, 1).map(build),
      dispose() {
        for (const { geometry, far } of models.values()) {
          geometry.dispose();
          far?.dispose();
        }
      },
    };
  }
  let current = null;
  const pool = createEntityPool(scene, { create: (o) => current.build(o) });
  return {
    stock,
    /** Take models from this stock from now on; whatever still stands is taken down. */
    use(next) {
      current = next;
      pool.sync([]);
    },
    update: (state) => pool.sync(state.obstacles),
  };
}
