/** Fuselage, lance fork, shoulders, tail and ventral fins. */
import { bladeSurface, createKit } from './kit.js';
import { addCockpit } from './cockpit.js';
import { addEnginePod } from './engine.js';
import { PAINT as P } from './paint.js';
import { DECAL } from './textures.js';

/** Chined outline, starting at the right chine and going up. */
const HULL = [[1, -0.06], [0.72, 0.56], [0.3, 1], [-0.3, 1], [-0.72, 0.56], [-1, -0.06], [-0.62, -0.82], [0.62, -0.82]];
const HULL_PAINT = [P.ivory, P.ivory, P.pale, P.ivory, P.ivory, P.belly, P.pale, P.belly];
const HEX = [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]];

/** Sharp edge from the nose to the pod. */
const STRAKE = [
  { edge: [0.3, 0.0, -1.95], chord: 2.3, thick: 0.05 },
  { edge: [0.72, 0.02, -1.0], chord: 1.2, thick: 0.045 },
];

function addHull(kit) {
  kit.loft(HULL, [
    [-2.2, 0.36, 0.2, 0, 0], [-1.5, 0.47, 0.3, 0, 0.02], [-0.7, 0.55, 0.4, 0, 0.05], [0.2, 0.56, 0.47, 0, 0.06],
    [1.0, 0.5, 0.47, 0, 0.06], [1.7, 0.42, 0.4, 0, 0.05],
  ], HULL_PAINT, { front: P.coal });
  // Collar that carries the fork.
  kit.loft(HULL, [[-2.32, 0.37, 0.19, 0, 0], [-2.26, 0.4, 0.225, 0, 0], [-2.05, 0.42, 0.24, 0, 0.005]], [P.graphite], { smooth: 1, round: 0.08 });
}

function addSpine(kit) {
  // Dorsal spine: slate housing, amber keel, exhaust gills.
  kit.loft([[1, 0], [0.62, 0.8], [0.34, 1], [-0.34, 1], [-0.62, 0.8], [-1, 0]], [
    [0.16, 0.2, 0.18, 0, 0.44], [0.55, 0.25, 0.27, 0, 0.44], [1.3, 0.22, 0.24, 0, 0.42], [2.15, 0.12, 0.13, 0, 0.38],
  ], [P.slate, P.pale, P.amber, P.pale, P.slate, P.slate], { front: P.graphite, rake: -0.5 });
}

function addCheeks(kit) {
  kit.bothSides(() => {
    for (let i = 0; i < 4; i++) kit.at({ move: [0.225 - i * 0.004, 0.55, 0.62 + i * 0.15], turn: [0, 0, 1.12] }, () => kit.box(0.13, 0.05, 0.07, P.graphite, 0.2));
    // Cheek armour with the pilot's name, and a sensor blister in front of it.
    kit.decal(DECAL.NAME, { origin: [0.42, 0.33, 0.35], u: [0, 0, -0.85], v: [0.3, -0.72, 0], facing: [0.92, 0.39, 0] }, () => {
      kit.quad([0.548, 0.18, -0.52, 0.8], [0.598, 0.1, 0.36, 0.8], [0.475, 0.34, 0.36, 0.8], [0.43, 0.34, -0.52, 0.8], P.ivory, [0, 0.1, 0]);
    });
    kit.at({ move: [0.36, 0.13, -1.75], turn: [0, -0.1, -0.7] }, () => kit.box(0.14, 0.06, 0.42, P.slate, 0.2));
    kit.at({ move: [0.375, 0.16, -1.93], turn: [0, -0.1, -0.7] }, () => kit.box(0.07, 0.05, 0.08, P.screen, 0.2));
    const strake = kit.blade(STRAKE, (c) => (c < 0.12 ? P.graphite : P.pale));
    kit.panel(strake, [[0.45, 0.3], [0.9, 0.3], [0.9, 0.8], [0.45, 0.8]], 0.02, P.slate);
    // Small swept-forward canard, fixed.
    kit.blade([
      { edge: [0.42, 0.1, -1.5], chord: 0.5, thick: 0.035 },
      { edge: [1.0, 0.2, -1.92], chord: 0.24, thick: 0.014 },
    ], (c, s) => (s > 0.72 ? P.amber : c < 0.15 ? P.graphite : P.ivory), { steps: 6 });
  });
}

function addFork(kit) {
  kit.bothSides(() => {
    // Blade: outer armour, dark inner face with the accelerator rail.
    kit.loft([[1, -0.05], [0.45, 0.9], [-0.62, 0.72], [-0.72, 0], [-0.62, -0.72], [0.35, -0.95]], [
      [-1.9, 0.2, 0.21, 0.29, 0.01], [-2.7, 0.16, 0.18, 0.31, 0.01], [-3.45, 0.105, 0.125, 0.275, 0.01], [-4.12, 0.012, 0.018, 0.185, 0.01],
    ], [P.ivory, P.pale, P.coal, P.coal, P.slate, P.belly], { round: 0.1 });
    kit.at({ move: [0.176, 0.01, -2.72], turn: [0, 0.045, 0] }, () => kit.box(0.03, 0.05, 1.05, P.rail, 0.2));
    for (const z of [-2.35, -2.75, -3.15]) kit.at({ move: [0.18 + (z + 2.35) * 0.02, 0.01, z] }, () => kit.box(0.075, 0.2 + (z + 2.35) * 0.05, 0.07, P.dark, 0.2));
    // Step armour, amber flash and a pitot.
    kit.plate([[0.24, 0.17, -2.0], [0.45, 0.1, -2.0], [0.43, 0.1, -2.75], [0.36, 0.13, -2.95], [0.27, 0.16, -2.8]], 0.035, 0.18, P.ivory, P.ivory, P.pale);
    kit.plate([[0.27, 0.155, -3.02], [0.38, 0.11, -3.02], [0.34, 0.09, -3.4], [0.27, 0.12, -3.4]], 0.025, 0.12, P.amber);
    kit.rod([0.39, 0.0, -2.9], [0.39, 0.0, -3.75], 0.011, P.steel, 0.005, 6);
  });
}

function addShoulders(kit) {
  kit.bothSides(() => {
    // Guard over the hinge, open at the back so the joint shows.
    kit.plate([[1.02, 0.24, -0.5], [1.3, 0.37, -0.32], [1.62, 0.42, 0.12], [1.62, 0.42, 0.42], [1.24, 0.4, 0.5], [1.02, 0.32, 0.5]], 0.075, 0.14, P.ivory, P.graphite, P.pale);
    kit.decal(DECAL.CHEVRON, { origin: [1.14, 0, -0.18], u: [0.24, 0, 0], v: [0, 0, 0.3] }, () => {
      kit.plate([[1.1, 0.39, -0.22], [1.3, 0.44, -0.12], [1.42, 0.465, 0.06], [1.42, 0.47, 0.32], [1.1, 0.42, 0.32]], 0.055, 0.1, P.slate, P.slate, P.graphite);
    });
    // Beam from the pod to the hinge fork.
    kit.loft(HEX, [[0.3, 0.17, 0.1, 1.2, 0.23], [0.45, 0.22, 0.13, 1.22, 0.25], [1.1, 0.22, 0.13, 1.22, 0.25], [1.35, 0.14, 0.07, 1.16, 0.2]], [P.graphite], { smooth: 1 });
    for (const y of [0.225, 0.455]) {
      kit.plate([[1.1, y, 0.42], [1.5, y, 0.52], [1.63, y, 0.66], [1.63, y, 0.86], [1.5, y, 1.0], [1.1, y, 1.12]], 0.026, 0.06, P.slate, P.graphite, P.steel, 0.2);
    }
    // Hinge pin with bolts, and the actuator that swings the wing.
    kit.at({ move: [1.42, 0.34, 0.75], turn: [-Math.PI / 2, 0, 0] }, () => {
      kit.lathe([[0.17, 0.0, P.steel], [0.17, 0.09, P.steel], [0.155, 0.115, P.steel], [0.12, 0.12, P.dark], [-0.15, 0.12, P.dark], [-0.17, 0.0, P.dark]], { segments: 16 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        kit.rod([Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.13], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.158], 0.016, P.steel, 0.016, 6);
      }
    });
    kit.rod([1.06, 0.29, 1.42], [1.3, 0.33, 1.16], 0.045, P.dark, 0.045, 10);
    kit.rod([1.3, 0.33, 1.16], [1.4, 0.345, 1.02], 0.025, P.steel, 0.025, 8);
    // Cannon under the shoulder.
    kit.loft(HEX, [[-0.35, 0.05, 0.05, 1.28, 0.13], [-0.25, 0.085, 0.085, 1.28, 0.13], [0.35, 0.09, 0.09, 1.28, 0.14], [0.6, 0.04, 0.04, 1.26, 0.16]], [P.graphite, P.slate], { smooth: 1 });
    kit.rod([1.28, 0.13, -0.2], [1.28, 0.13, -0.95], 0.034, P.steel, 0.028, 10);
    kit.rod([1.28, 0.13, -0.86], [1.28, 0.13, -1.0], 0.045, P.dark, 0.045, 10);
  });
}

function addTail(kit) {
  // Boat tail between the pods: an armoured frame around a radiator.
  const frame = [[1, 0.1], [0.7, 1], [-0.7, 1], [-1, 0.1], [-0.62, -1], [0.62, -1]];
  kit.loft(frame, [[1.55, 0.43, 0.4, 0, 0.04], [2.0, 0.39, 0.36, 0, 0.04], [2.3, 0.34, 0.3, 0, 0.04]], [P.ivory, P.slate, P.ivory, P.slate, P.graphite, P.slate], { back: null, smooth: 2, rake: -0.25 });
  kit.loft(frame, [[2.3, 0.34, 0.3, 0, 0.04], [2.27, 0.285, 0.245, 0, 0.04]], [P.steel], { front: null, back: null, smooth: 1, rake: -0.25, hollow: true });
  kit.loft(frame, [[2.27, 0.285, 0.245, 0, 0.04], [2.0, 0.27, 0.23, 0, 0.04]], [P.coal], { front: null, back: P.coal, smooth: 1, rake: -0.25, hollow: true });
  for (let i = 0; i < 5; i++) {
    const y = -0.12 + i * 0.075;
    kit.at({ move: [0, y, 2.2 - y * 0.25], turn: [0.6, 0, 0] }, () => kit.box(0.44 + i * 0.02, 0.018, 0.1, P.dark, 0.1));
    kit.at({ move: [0, y - 0.03, 2.08 - y * 0.25] }, () => kit.box(0.4, 0.022, 0.03, P.ember, 0.1));
  }
  // Tail lamp: a flat V over the radiator.
  kit.bothSides(() => {
    kit.at({ move: [0.15, 0.305, 2.2], turn: [0, 0, 0.32] }, () => {
      kit.box(0.32, 0.075, 0.12, P.graphite, 0.15);
      kit.at({ move: [0, 0.002, 0.055] }, () => kit.box(0.27, 0.036, 0.04, P.tail, 0.1));
    });
  });
  // Sting: field sensor on a boom under the radiator.
  kit.loft(HEX, [[1.7, 0.1, 0.09, 0, -0.27], [2.25, 0.095, 0.085, 0, -0.27], [2.55, 0.05, 0.045, 0, -0.27]], [P.slate, P.pale, P.slate], { smooth: 2 });
  kit.rod([0, -0.27, 2.5], [0, -0.27, 3.05], 0.022, P.steel, 0.014, 8);
  kit.rod([0, -0.27, 2.62], [0, -0.27, 2.7], 0.034, P.amber, 0.03, 8);
  // Whisker antennae on the spine.
  kit.bothSides(() => {
    kit.rod([0.13, 0.6, 1.2], [0.2, 0.68, 1.3], 0.03, P.graphite, 0.018, 6);
    kit.rod([0.2, 0.68, 1.3], [0.36, 1.0, 1.95], 0.012, P.steel, 0.004, 5);
  });
}

function addVentralFins(kit) {
  kit.bothSides(() => {
    kit.loft(HEX, [[0.6, 0.03, 0.03, 0.98, -0.26], [0.95, 0.12, 0.09, 1.0, -0.29], [1.75, 0.12, 0.09, 1.0, -0.29], [2.2, 0.05, 0.04, 0.98, -0.25]], [P.slate], { smooth: 3 });
    const fin = kit.blade([
      { edge: [1.0, -0.26, 0.78], chord: 1.3, thick: 0.078 },
      { edge: [1.36, -0.7, 1.32], chord: 1.05, thick: 0.058 },
      { edge: [1.62, -1.05, 1.86], chord: 0.74, thick: 0.03 },
    ], (c, s) => (s > 0.8 ? P.amber : c < 0.13 ? P.graphite : c > 0.86 ? P.slate : P.ivory), { steps: 5 });
    for (const side of [1, -1]) {
      kit.panel(fin, [[0.1, 0.3], [0.56, 0.32], [0.62, 0.42], [0.62, 0.8], [0.1, 0.8]], 0.018, P.slate, { side });
      kit.panel(fin, [[0.68, 0.3], [0.74, 0.3], [0.74, 0.8], [0.68, 0.8]], 0.012, P.strip, { side, inset: 0.05 });
    }
  });
}

const DOWN = [0, -1, 0];

/** Keel armour, bay doors and markings, all readable from below with the nose up. */
function addBelly(kit) {
  kit.decal(DECAL.INSIGNIA, { origin: [0.21, 0, -0.62], u: [-0.42, 0, 0], v: [0, 0, 0.42], facing: DOWN }, () => {
    kit.plate([[-0.16, -0.32, -1.1], [0.16, -0.32, -1.1], [0.25, -0.33, -0.6], [0.25, -0.33, 0.05], [-0.25, -0.33, 0.05], [-0.25, -0.33, -0.6]], 0.045, 0.1, P.ivory);
  });
  // Bay doors on either side of a dark seam, with an amber sill.
  for (const x of [-0.125, 0.125]) kit.plate([[x - 0.11, -0.34, 0.16], [x + 0.11, -0.34, 0.16], [x + 0.11, -0.33, 1.1], [x - 0.11, -0.33, 1.1]], 0.035, 0.08, P.pale);
  kit.at({ move: [0, -0.345, 0.105] }, () => kit.box(0.46, 0.07, 0.05, P.amber, 0.12));
  kit.at({ move: [0, -0.35, 1.25] }, () => kit.box(0.16, 0.09, 0.2, P.graphite, 0.2));
  kit.at({ move: [0, -0.4, 1.25] }, () => kit.box(0.09, 0.03, 0.12, P.tail, 0.2));
  kit.bothSides(() => {
    kit.decal(DECAL.HAZARD, { origin: [0.98, 0, -0.42], u: [-0.3, 0, 0], v: [0, 0, 0.3], facing: DOWN }, () => {
      kit.plate([[0.66, -0.33, -0.48], [1.0, -0.33, -0.48], [1.02, -0.345, 0.45], [0.64, -0.345, 0.45]], 0.035, 0.1, P.ivory);
    });
    kit.decal(DECAL.STENCIL, { origin: [0.97, 0, 0.04], u: [-0.3, 0, 0], v: [0, 0, 0.3], facing: DOWN }, () => {
      kit.plate([[0.67, -0.375, 0.02], [0.98, -0.375, 0.02], [0.98, -0.375, 0.36], [0.67, -0.375, 0.36]], 0.02, 0.06, P.pale);
    });
    // Cooling slots further aft.
    for (let i = 0; i < 4; i++) kit.at({ move: [0.72, -0.345, 0.85 + i * 0.13], turn: [-0.4, 0, 0] }, () => kit.box(0.2, 0.03, 0.08, P.graphite, 0.15));
    kit.panel(bladeSurface(STRAKE), [[0.1, 0.25], [0.9, 0.3], [0.9, 0.85], [0.1, 0.85]], 0.015, P.belly, { side: -1 });
  });
}

/** @returns {Generator<void, import('three').BufferGeometry>} yields wherever it may be interrupted */
export function* buildAirframe() {
  const kit = createKit();
  const pods = (kit) => kit.bothSides(() => addEnginePod(kit));
  for (const add of [addHull, addSpine, addCheeks, addFork, addCockpit, pods, addShoulders, addTail, addVentralFins, addBelly]) {
    add(kit);
    yield;
  }
  return yield* kit.buildInSteps({ welded: true });
}
