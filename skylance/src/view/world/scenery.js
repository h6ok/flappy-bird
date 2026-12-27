/**
 * Coast that streams past outside the flight corridor. Each lane is an endless,
 * repeatable sequence: slot `k` always holds the same model at the same rail
 * distance, and only the slots in view are placed.
 */
import * as THREE from 'three';
import { SCENERY } from './models/scenery.js';
import { hash } from './shaping.js';

const AHEAD = 560; // fully hazed by then
const BEHIND = 45;

/** x is the distance of the model's centre from the rail. */
const LANES = [
  { spacing: 58, x: [40, 60], scale: [0.7, 1.15], models: ['stacksA', 'arch', 'stacksB', 'palmsSmall', 'stacksA'], gap: 0.2 },
  { spacing: 88, x: [92, 128], scale: [0.95, 1.3], models: ['palms', 'village', 'temple', 'cliff', 'palms', 'temple'], gap: 0.05 },
  { spacing: 130, x: [195, 260], scale: [1.7, 2.5], models: ['cliff', 'village', 'palms'], gap: 0.1 },
  { spacing: 74, x: [30, 74], scale: [0.8, 1.2], models: ['boat'], gap: 0.45 },
];
const BUOY_SPACING = 40;
const BUOY_X = 22;
/** Most copies of one model in view. */
const CAPACITY = 24;

export function createScenery(materials) {
  const meshes = {};
  for (const [name, build] of Object.entries(SCENERY)) {
    const { geometry, material } = build(materials);
    const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    meshes[name] = mesh;
  }
  const all = Object.values(meshes);
  const helper = new THREE.Object3D();
  let placedAt = null;

  function put(name, x, z, scale, turn, y = 0, stretch = 1) {
    const mesh = meshes[name];
    if (mesh.count >= mesh.instanceMatrix.count) return;
    helper.position.set(x, y, z);
    helper.rotation.y = turn;
    helper.scale.set(scale, scale * stretch, scale);
    helper.updateMatrix();
    mesh.setMatrixAt(mesh.count, helper.matrix);
    mesh.count += 1;
  }

  function place(distance) {
    for (const mesh of all) mesh.count = 0;
    LANES.forEach(({ spacing, x, scale, models, gap }, lane) => {
      const first = Math.floor((distance - BEHIND) / spacing);
      const last = Math.ceil((distance + AHEAD) / spacing);
      for (let k = first; k <= last; k += 1) {
        for (const side of [-1, 1]) {
          const seed = lane * 40 + side * 7 + 11;
          const roll = (n) => hash(k, seed * 13 + n);
          if (roll(0) < gap) continue;
          // Walk the list so neighbours differ, with the other side out of step.
          let name = models[(((k + (side > 0 ? 2 : 0)) % models.length) + models.length) % models.length];
          let size = scale[0] + roll(2) * (scale[1] - scale[0]);
          if (name === 'palmsSmall') {
            name = 'palms';
            size *= 0.5;
          }
          const along = (k + 0.5 + (roll(3) - 0.5) * 0.5 + (side > 0 ? 0.4 : 0)) * spacing;
          put(name, side * (x[0] + roll(1) * (x[1] - x[0])), -along, size, roll(4) * 6.28, 0, 0.85 + roll(5) * 0.35);
        }
      }
    });
    const first = Math.floor((distance - BEHIND) / BUOY_SPACING);
    for (let k = first; k * BUOY_SPACING < distance + 420; k += 1) {
      put('buoyLeft', -BUOY_X, -k * BUOY_SPACING, 0.62, k);
      put('buoyRight', BUOY_X, -k * BUOY_SPACING, 0.62, k);
    }
    for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    objects: all,
    update(distance) {
      const step = Math.floor(distance / 20);
      if (step === placedAt) return;
      placedAt = step;
      place(step * 20);
    },
  };
}
