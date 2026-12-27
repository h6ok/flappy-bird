/**
 * The hero craft, the Lancer: a forked lance prow, twin side-by-side engines,
 * gull shoulders with forward-swept wings that swing back for speed, and two
 * canted ventral fins. Everything about how it looks lives behind
 * `createModel`; motion, flames and trails only use what it returns. The parts
 * themselves are in `model/`.
 */
import * as THREE from 'three';
import { createGlassMaterial, createHullMaterial } from './materials.js';
import { buildAirframe } from './model/airframe.js';
import { buildGlass } from './model/cockpit.js';
import { bakeOcclusion } from './model/occlusion.js';
import { buildFlap, buildWing } from './model/wing.js';
import { finish } from './steps.js';

/** From modelling units to metres in the world. */
const SCALE = 0.86;
const NO_LIGHT = [0, 0, 0];
const NO_STORM = { value: 0, x: 0, y: 1, z: 0 };

/** Attachment points in `root` space; right one of a mirrored pair. */
const ANCHOR = {
  nose: [0, 0.02, -3.75], // the charge gathers here
  muzzle: [0.2, 0.03, -4.1],
  twinMuzzle: [1.28, 0.13, -1.05],
  engine: [0.8, 0.02, 2.2],
  fumes: [0.8, 0.4, 1.3],
  wingPivot: [1.42, 0.34, 0.75],
  wingTipTail: [2.05, -0.36, -0.66], // in wing space
};

/**
 * @typedef {object} ShipModel
 * @property {THREE.Group} root the craft at rest, nose towards -Z; ready for a turntable
 * @property {typeof ANCHOR} anchors
 * @property {THREE.Object3D[]} wings right first
 * @property {(pose: { fold?: number, lift?: number, flaps?: [number, number], nozzle?: number }) => void} setPose
 *   radians the wings swing (negative is back) and flex, flaps droop, right
 *   first, and 0..1 how far the nozzles open
 * @property {(look: { reveal?: number, shimmer?: number, flash?: number, power?: number, wet?: number, below?: number[], pollen?: number, rain?: number, storm?: { value: number, x: number, y: number, z: number } }, time: number, z: number) => void} setLook
 *   reveal 0..1 materialises the hull, shimmer marks invulnerability, flash a
 *   hit, power brightens the exhausts, wet 0..1 lets
 *   drops run over the hull, below is light from the water (linear RGB),
 *   pollen 0..1 dusts it, rain 0..1 beads on the canopy, storm is a flash of
 *   lightning and the direction it comes from; z is the world position of the craft
 */

/** @returns {ShipModel} built in one go, for tools */
export const createModel = () => finish(buildModel());

/** @returns {Generator<void, ShipModel>} yields wherever it may be interrupted */
export function* buildModel() {
  const { material, uniforms } = yield* createHullMaterial();
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  const body = new THREE.Mesh(yield* buildAirframe(), material);
  const pane = createGlassMaterial();
  const glass = new THREE.Mesh(yield* buildGlass(), pane.glass);
  root.add(body, glass);
  const wings = [];
  const flaps = [];
  for (const side of [1, -1]) {
    const [x, y, z] = ANCHOR.wingPivot;
    const wing = new THREE.Group();
    wing.position.set(x * side, y, z);
    const flap = new THREE.Mesh(yield* buildFlap({ mirror: side < 0 }), material);
    flap.position.set(0.24 * side, -0.01, 0.4);
    wing.add(new THREE.Mesh(yield* buildWing({ mirror: side < 0 }), material), flap);
    root.add(wing);
    wings.push(wing);
    flaps.push(flap);
  }

  // Bake with the parts where they rest, in modelling units.
  const solid = [body, ...wings.map((wing) => wing.children[1]), ...flaps];
  root.scale.setScalar(1);
  root.updateMatrixWorld(true);
  yield* bakeOcclusion(solid);
  root.scale.setScalar(SCALE);

  return {
    root,
    anchors: ANCHOR,
    wings,
    setPose({ fold = 0, lift = 0, flaps: droop = [0, 0], nozzle = 0 }) {
      wings[0].rotation.set(0, fold, lift);
      wings[1].rotation.set(0, -fold, -lift);
      flaps[0].rotation.x = droop[0];
      flaps[1].rotation.x = droop[1];
      uniforms.uNozzle.value = nozzle * 0.07;
    },
    setLook({ reveal = 1, shimmer = 0, flash = 0, power = 1, wet = 0, below = NO_LIGHT, pollen = 0, rain = 0, storm = NO_STORM }, time, z) {
      uniforms.uReveal.value = reveal;
      uniforms.uShimmer.value = shimmer;
      uniforms.uFlash.value = flash;
      uniforms.uPower.value = power;
      uniforms.uWet.value = wet;
      uniforms.uBelow.value.fromArray(below);
      uniforms.uPollen.value = pollen;
      uniforms.uStorm.value.set(storm.x, storm.y, storm.z, 0).normalize().w = storm.value;
      pane.uniforms.uRain.value = rain;
      pane.uniforms.uTime.value = time;
      pane.uniforms.uLight.value = storm.value;
      uniforms.uTime.value = time;
      uniforms.uShipZ.value = z;
      glass.visible = reveal > 0.6;
    },
  };
}
