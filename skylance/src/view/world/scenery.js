/**
 * Coast that streams past outside the flight corridor. Each lane is an endless,
 * repeatable sequence: slot `k` always holds the same model at the same rail
 * distance, and only the slots in view are placed.
 */
import * as THREE from 'three';
import { biomeAt } from './coast.js';
import { SCENERY } from './models/scenery.js';
import { hash } from './shaping.js';

const AHEAD = 560; // fully hazed by then
const BEHIND = 45;
/** Nothing decorative comes closer to the rail than this. */
const CORRIDOR = 24;
/** Copies further away than this use the light version. */
const NEAR = 130;
/** Distance from the rail and between slots, for the lanes of every biome. */
const LANES = [
  { spacing: 62, x: [36, 56] },
  { spacing: 90, x: [100, 132] },
  { spacing: 130, x: [195, 260] },
];
const BOAT_SPACING = 74;
const BUOY_SPACING = 40;
/** Most copies of one model in view. */
const CAPACITY = 20;

export function createScenery(materials) {
  const kinds = {};
  const all = [];
  for (const [name, build] of Object.entries(SCENERY)) {
    const { geometry, far, material, faces = false } = build(materials);
    const [near, light] = [geometry, far].map((shape) => {
      if (!shape) return null;
      const mesh = new THREE.InstancedMesh(shape, material, CAPACITY);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      all.push(mesh);
      return mesh;
    });
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    // How far it reaches towards the rail, whichever way it is turned.
    const reach = faces ? max.x : Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z)) * 0.9;
    kinds[name] = { near, light: light ?? near, faces, reach };
  }
  const helper = new THREE.Object3D();
  let placedAt = null;

  function put(name, away, x, z, scale, turn, stretch = 1) {
    const { near, light } = kinds[name];
    const mesh = away < NEAR ? near : light;
    if (mesh.count >= CAPACITY) return;
    helper.position.set(x, 0, z);
    helper.rotation.y = turn;
    helper.scale.set(scale, scale * stretch, scale);
    helper.updateMatrix();
    mesh.setMatrixAt(mesh.count, helper.matrix);
    mesh.count += 1;
  }

  /** Calls `visit(k, side, along, roll)` for the slots in view; `roll(n)` are the slot's dice. */
  function eachSlot(distance, spacing, seed, visit) {
    const last = Math.ceil((distance + AHEAD) / spacing);
    for (let k = Math.floor((distance - BEHIND) / spacing) - 1; k <= last; k += 1) {
      for (const side of [-1, 1]) {
        const roll = (n) => hash(k, (seed + side * 7) * 13 + n);
        visit(k, side, (k + 0.5 + (roll(3) - 0.5) * 0.4 + (side > 0 ? 0.4 : 0)) * spacing, roll);
      }
    }
  }

  function place(distance) {
    for (const mesh of all) mesh.count = 0;
    LANES.forEach(({ spacing, x }, lane) => {
      eachSlot(distance, spacing, lane * 40 + 11, (k, side, along, roll) => {
        // Neighbouring biomes mingle at the border.
        const { models, scale, gap } = biomeAt(along + (roll(6) - 0.5) * 80).lanes[lane];
        if (roll(0) < gap) return;
        // Walk the list so neighbours differ, with the other side out of step.
        const name = models[(k + 2 * models.length + (side > 0 ? 2 : 0)) % models.length];
        const { faces, reach } = kinds[name];
        const size = scale[0] + roll(2) * (scale[1] - scale[0]);
        const turn = faces ? (side > 0 ? Math.PI : 0) + (roll(4) - 0.5) * 0.12 : roll(4) * Math.PI * 2;
        const away = Math.max(x[0] + roll(1) * (x[1] - x[0]), CORRIDOR + reach * size);
        put(name, along - distance + lane * 45, side * away, -along, size, turn, 0.85 + roll(5) * 0.35);
      });
    });
    eachSlot(distance, BOAT_SPACING, 170, (k, side, along, roll) => {
      if (roll(0) > biomeAt(along).boats) return;
      put(roll(1) < 0.6 ? 'sailBoat' : 'fishingBoat', 0, side * (28 + roll(2) * 5), -along, 0.85 + roll(4) * 0.4, (roll(5) - 0.5) * 1.4 + (roll(7) > 0.5 ? Math.PI : 0));
    });
    for (let k = Math.floor((distance - BEHIND) / BUOY_SPACING); k * BUOY_SPACING < distance + 420; k += 1) {
      put('buoyLeft', 0, -22, -k * BUOY_SPACING, 0.62, k);
      put('buoyRight', 0, 22, -k * BUOY_SPACING, 0.62, k);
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
