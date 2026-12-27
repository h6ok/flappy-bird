/**
 * Everything about how the craft looks lives behind `createModel`, so another
 * model can replace this one: keep the returned shape and motion, flames and
 * trails follow.
 *
 * The Lancer: a forked lance prow, twin side-by-side engines, gull shoulders
 * with forward-swept outer wings that swing back for speed, and two canted
 * ventral fins. Built facing -Z; one unit is a metre before scaling.
 */
import * as THREE from 'three';
import { createHullMaterial, limitGlints } from './materials.js';
import { createPlating } from './plating.js';

const SHIP_SCALE = 0.86;

/** Attachment points in ship space, before scaling. */
const ANCHOR = {
  nose: [0, 0.02, -3.75], // the charge gathers here
  muzzle: [0.2, 0.03, -4.1], // right one of a mirrored pair, as all below
  twinMuzzle: [1.28, 0.1, -0.9],
  fumes: [0.8, 0.35, 1.3],
  engine: [0.8, 0.02, 2.42],
  wingPivot: [1.42, 0.34, 0.75],
  /** Relative to the wing pivot. */
  wingTipTail: [2.04, -0.36, -0.62],
};

const PAINT = { ivory: '#eef0ec', pale: '#c9d0da', slate: '#4b566b', graphite: '#262c38', amber: '#ff9d1c', coal: '#12151d' };

/** Chined eight-corner outline, starting at the right chine, going up. */
const HULL = [[1, 0], [0.66, 0.66], [0.26, 1], [-0.26, 1], [-0.66, 0.66], [-1, 0], [-0.6, -0.8], [0.6, -0.8]];
const HULL_PAINT = [PAINT.ivory, PAINT.ivory, PAINT.pale, PAINT.ivory, PAINT.ivory, PAINT.slate, PAINT.graphite, PAINT.slate];
const POD = [[1, 0.3], [0.7, 0.95], [-0.7, 0.95], [-1, 0.3], [-1, -0.4], [-0.6, -1], [0.6, -1], [1, -0.4]];
const POD_PAINT = [PAINT.ivory, PAINT.pale, PAINT.ivory, PAINT.slate, PAINT.slate, PAINT.graphite, PAINT.slate, PAINT.slate];

function buildBody() {
  const p = createPlating();
  p.loft(HULL, [
    [-2.15, 0.34, 0.2, 0, 0], [-1.3, 0.5, 0.34, 0, 0.03], [-0.2, 0.64, 0.48, 0, 0.06],
    [0.9, 0.7, 0.5, 0, 0.06], [1.8, 0.56, 0.4, 0, 0.04], [2.25, 0.4, 0.26, 0, 0.02],
  ], HULL_PAINT);
  // Dorsal spine with an amber stripe, stepping down to the tail.
  p.loft([[1, 0], [0.6, 1], [-0.6, 1], [-1, 0]], [
    [0.05, 0.2, 0.16, 0, 0.52], [0.7, 0.24, 0.24, 0, 0.5], [1.7, 0.2, 0.2, 0, 0.42], [2.45, 0.08, 0.06, 0, 0.3],
  ], [PAINT.slate, PAINT.amber, PAINT.slate, PAINT.slate]);

  p.bothSides(() => {
    // The fork: two blades with a slot between them that holds the charge.
    p.loft([[1, 0], [0.3, 1], [-0.8, 0.7], [-0.8, -0.7], [0.3, -1]], [
      [-1.5, 0.22, 0.2, 0.3, 0.02], [-2.6, 0.15, 0.17, 0.31, 0.02], [-3.5, 0.09, 0.11, 0.25, 0.02], [-4.05, 0.015, 0.02, 0.17, 0.02],
    ], [PAINT.ivory, PAINT.pale, PAINT.coal, PAINT.graphite, PAINT.slate]);
    p.plate([[0.24, 0.2, -1.5], [0.42, 0.13, -1.55], [0.36, 0.13, -2.7], [0.28, 0.17, -2.7]], 0.02, 0.15, PAINT.amber, PAINT.amber, PAINT.amber);

    // Engine pods with ramp intakes and a dark exhaust ring.
    p.loft(POD, [[-0.62, 0.33, 0.27, 0.86, 0.02], [0.2, 0.4, 0.37, 0.84, 0.03], [1.5, 0.4, 0.37, 0.8, 0.03], [2.1, 0.33, 0.31, 0.8, 0.02]], POD_PAINT, { front: PAINT.coal });
    p.loft(POD, [[-0.66, 0.36, 0.3, 0.86, 0.02], [-0.5, 0.375, 0.32, 0.86, 0.02], [-0.38, 0.36, 0.3, 0.855, 0.02]], [PAINT.slate], { front: PAINT.coal });
    p.loft(POD, [[2.02, 0.36, 0.34, 0.8, 0.02], [2.42, 0.31, 0.29, 0.8, 0.02]], [PAINT.graphite, PAINT.slate]);
    p.plate([[0.62, 0.41, 0.35], [1.02, 0.41, 0.35], [1.0, 0.41, 1.45], [0.62, 0.41, 1.45]], 0.035, 0.12, PAINT.slate, PAINT.slate, PAINT.graphite);
    p.plate([[0.68, 0.45, 0.95], [0.96, 0.45, 0.95], [0.95, 0.45, 1.12], [0.68, 0.45, 1.12]], 0.02, 0.1, PAINT.amber, PAINT.amber, PAINT.amber);

    // Shoulder: rises from the pod to the wing hinge.
    p.plate([[1.05, 0.12, -0.25], [1.52, 0.36, 0.2], [1.52, 0.36, 1.35], [1.05, 0.14, 1.75]], 0.09, 0.14, PAINT.ivory, PAINT.graphite, PAINT.pale);
    p.loft([[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]], [[0.35, 0.05, 0.06, 1.46, 0.36], [0.5, 0.13, 0.15, 1.46, 0.36], [1.15, 0.13, 0.15, 1.46, 0.36], [1.42, 0.05, 0.05, 1.46, 0.36]], [PAINT.slate, PAINT.amber, PAINT.slate]);

    // Ventral fins, splayed out and down so they show from behind.
    p.plate([[0.98, -0.24, 0.85], [1.02, -0.24, 2.05], [1.58, -0.98, 2.62], [1.5, -0.88, 1.95]], 0.035, 0.18, PAINT.pale, PAINT.slate, PAINT.slate);
    p.plate([[1.42, -0.78, 1.8], [1.44, -0.79, 2.44], [1.6, -1.0, 2.66], [1.52, -0.9, 1.98]], 0.045, 0.05, PAINT.amber, PAINT.amber, PAINT.amber);
  });
  return p.build();
}

/** Outer wing panel, relative to its hinge. */
function buildWing(options) {
  const p = createPlating();
  p.plate([[-0.12, 0, -0.62], [1.0, -0.17, -1.18], [2.0, -0.34, -1.72], [2.06, -0.35, -1.18], [1.28, -0.21, -0.32], [0.1, -0.01, 0.42], [-0.14, 0, 0.45]], 0.075, 0.1, PAINT.ivory, PAINT.slate, PAINT.pale);
  // Graphite leading edge, amber band and a raised inner panel.
  p.plate([[0.05, 0.03, -0.72], [1.0, -0.14, -1.24], [1.96, -0.31, -1.78], [1.96, -0.31, -1.66], [1.0, -0.14, -1.05], [0.05, 0.03, -0.5]], 0.05, 0.03, PAINT.graphite, PAINT.graphite, PAINT.graphite);
  p.plate([[1.42, -0.17, -1.36], [1.68, -0.21, -1.5], [1.72, -0.215, -0.88], [1.46, -0.17, -0.58]], 0.04, 0.04, PAINT.amber, PAINT.amber, PAINT.amber);
  p.plate([[0.2, 0.05, -0.45], [0.95, -0.07, -0.86], [1.02, -0.08, -0.38], [0.24, 0.05, 0.08]], 0.045, 0.1, PAINT.pale, PAINT.pale, PAINT.slate);
  // Tip lance.
  p.loft([[1, 0], [0, 1], [-1, 0], [0, -1]], [[-2.45, 0.01, 0.01, 2.04, -0.36], [-1.75, 0.075, 0.08, 2.04, -0.36], [-0.95, 0.07, 0.075, 2.04, -0.36], [-0.72, 0.03, 0.03, 2.04, -0.36]], [PAINT.pale, PAINT.pale, PAINT.graphite, PAINT.graphite]);
  return p.build(options);
}

/** Trailing-edge flap, relative to its own hinge line. */
function buildFlap(options) {
  const p = createPlating();
  p.plate([[0, 0, 0], [1.05, -0.16, -0.66], [1.16, -0.18, -0.38], [0.02, 0, 0.36]], 0.035, 0.1, PAINT.slate, PAINT.graphite, PAINT.slate);
  return p.build(options);
}

function buildCanopy() {
  const p = createPlating();
  const glass = ['#16314a', '#1f4564', '#2b5c80', '#1f4564', '#16314a', '#0c1826'];
  p.loft([[1, 0], [0.75, 0.62], [0.3, 1], [-0.3, 1], [-0.75, 0.62], [-1, 0]], [
    [-1.5, 0.08, 0.04, 0, 0.34], [-1.05, 0.27, 0.22, 0, 0.36], [-0.45, 0.32, 0.32, 0, 0.42], [0.2, 0.22, 0.2, 0, 0.5],
  ], glass);
  return p.build();
}

/** Unlit parts: exhaust, slot lighting, lamps. */
function buildLights() {
  const p = createPlating();
  p.bothSides(() => {
    p.disc([0.8, 0.02, 2.43], 0.25, 0.23, '#8fe9ff');
    p.disc([0.17, 0.02, 2.262], 0.12, 0.035, '#ff5a2a');
    p.plate([[0.13, 0.05, -1.75], [0.17, 0.05, -1.75], [0.19, 0.05, -3.1], [0.15, 0.05, -3.1]], 0.02, 0, '#7fe0ff', '#7fe0ff', '#7fe0ff');
    p.plate([[1.12, 0.31, 0.55], [1.2, 0.345, 0.55], [1.2, 0.345, 1.2], [1.12, 0.31, 1.2]], 0.045, 0, '#ffb84d', '#ffb84d', '#ffb84d');
  });
  return p.build();
}

/**
 * @typedef {object} ShipModel
 * @property {THREE.Group} root the craft, nose towards -Z
 * @property {typeof ANCHOR} anchors points in `root` space; `wingTipTail` in wing space
 * @property {{ wings: THREE.Object3D[], flaps: THREE.Object3D[] }} parts right first.
 *   Wings pivot at the hinge (y folds, z flexes), flaps turn around x.
 * @property {(look: { reveal: number, shimmer: number, flash: number, power: number }, time: number, z: number) => void} setLook
 *   reveal 0..1 materialises the hull, shimmer marks invulnerability, flash a
 *   hit, power brightens the exhausts; z is the world position of the craft.
 */

/** @returns {ShipModel} */
export function createModel() {
  const hull = createHullMaterial();
  const canopy = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.16 });
  canopy.onBeforeCompile = limitGlints;
  const lights = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  root.scale.setScalar(SHIP_SCALE);
  const add = (parent, geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };
  add(root, buildBody(), hull.material);
  const glass = add(root, buildCanopy(), canopy);
  const lamps = add(root, buildLights(), lights);
  const parts = { wings: [], flaps: [] };
  for (const side of [1, -1]) {
    const wing = new THREE.Group();
    const [x, y, z] = ANCHOR.wingPivot;
    wing.position.set(x * side, y, z);
    add(wing, buildWing({ mirror: side < 0 }), hull.material);
    const flap = add(wing, buildFlap({ mirror: side < 0 }), hull.material);
    flap.position.set(0.12 * side, -0.02, 0.4);
    root.add(wing);
    parts.wings.push(wing);
    parts.flaps.push(flap);
  }
  const { uniforms } = hull;
  return {
    root,
    anchors: ANCHOR,
    parts,
    setLook({ reveal, shimmer, flash, power }, time, z) {
      uniforms.uReveal.value = reveal;
      uniforms.uShimmer.value = shimmer;
      uniforms.uFlash.value = flash;
      uniforms.uTime.value = time;
      uniforms.uShipZ.value = z;
      lights.color.setScalar(power);
      glass.visible = lamps.visible = reveal > 0.6;
    },
  };
}
