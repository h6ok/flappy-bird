/** Outer wing on its hinge, and the flap on the wing. Both for the right side. */
import { bladeSurface, createKit } from './kit.js';
import { PAINT as P } from './paint.js';
import { DECAL } from './textures.js';

const HEX = [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]];

/** Hinge at the origin; the blade sweeps forwards and droops to its tip. */
const WING = [
  { edge: [0.2, 0.0, -0.5], chord: 0.88, thick: 0.092 },
  { edge: [1.14, -0.18, -1.12], chord: 0.86, thick: 0.068 },
  { edge: [2.0, -0.345, -1.7], chord: 0.6, thick: 0.04 },
];

export function* buildWing(options) {
  const kit = createKit();
  // Knuckle between the hinge plates, spar and root fairing.
  kit.at({ turn: [-Math.PI / 2, 0, 0] }, () => kit.lathe([[0.08, 0.125, P.dark], [0.08, 0.2, P.steel], [0.06, 0.215, P.steel], [-0.06, 0.215, P.steel], [-0.08, 0.2, P.steel], [-0.08, 0.125, P.dark]], { segments: 22 }));
  kit.plate([[0.05, 0, -0.2], [0.34, -0.02, -0.42], [0.46, -0.05, -0.4], [0.46, -0.05, 0.0], [0.05, 0, 0.2]], 0.07, 0.12, P.graphite, P.graphite, P.slate);

  const wing = kit.blade(WING, (c, s) => (s < 0.04 ? P.graphite : c > 0.93 ? P.slate : P.ivory), { steps: 6 });
  // Leading-edge slat, in two lengths with a gap.
  for (const [a, b] of [[0.06, 0.5], [0.53, 0.97]]) kit.panel(wing, [[a, 0.015], [b, 0.015], [b, 0.17], [a, 0.17]], 0.016, P.graphite, { inset: 0.05, edge: P.slate });
  kit.decalOn(wing, DECAL.NUMBER, [0.29, 0.53], 0.56, () => {
    kit.panel(wing, [[0.09, 0.22], [0.4, 0.22], [0.47, 0.32], [0.47, 0.74], [0.4, 0.84], [0.09, 0.84]], 0.024, P.ivory, { edge: P.pale });
  });
  kit.decalOn(wing, DECAL.INSIGNIA, [0.63, 0.53], 0.42, () => {
    kit.panel(wing, [[0.5, 0.22], [0.74, 0.22], [0.74, 0.84], [0.55, 0.84], [0.5, 0.74]], 0.018, P.ivory, { edge: P.pale });
  });
  kit.panel(wing, [[0.77, 0.2], [0.87, 0.2], [0.87, 0.9], [0.77, 0.9]], 0.02, P.amber, { inset: 0.06 });
  kit.panel(wing, [[0.755, 0.24], [0.762, 0.24], [0.762, 0.84], [0.755, 0.84]], 0.022, P.strip, { inset: 0.02 });
  // Underside: a long service panel and a hard point.
  kit.decalOn(wing, DECAL.NUMBER, [0.3, 0.52], 0.56, () => {
    kit.panel(wing, [[0.1, 0.25], [0.5, 0.25], [0.5, 0.8], [0.1, 0.8]], 0.016, P.pale, { side: -1, edge: P.slate });
  }, -1);
  kit.panel(wing, [[0.77, 0.2], [0.87, 0.2], [0.87, 0.9], [0.77, 0.9]], 0.014, P.amber, { side: -1, inset: 0.06 });
  kit.loft(HEX, [[-1.3, 0.02, 0.02, 1.05, -0.3], [-1.05, 0.06, 0.05, 1.05, -0.28], [-0.55, 0.06, 0.05, 1.05, -0.28], [-0.35, 0.02, 0.02, 1.05, -0.26]], [P.graphite], { smooth: 2 });

  // Tip lance: spear, collars and a tail lamp housing.
  kit.loft(HEX, [[-2.72, 0.006, 0.006, 2.05, -0.36], [-2.1, 0.055, 0.06, 2.05, -0.36], [-1.6, 0.085, 0.092, 2.05, -0.36], [-1.0, 0.08, 0.088, 2.05, -0.36], [-0.72, 0.045, 0.05, 2.05, -0.36]], [P.pale, P.ivory, P.pale, P.slate, P.graphite, P.slate], { smooth: 3, back: P.coal });
  for (const z of [-1.72, -1.02]) kit.loft(HEX, [[z, 0.092, 0.1, 2.05, -0.36], [z + 0.09, 0.09, 0.098, 2.05, -0.36]], [z < -1.5 ? P.amber : P.graphite], { smooth: 1 });
  // Small end plate that points back and down.
  kit.blade([
    { edge: [2.08, -0.4, -1.42], chord: 0.6, thick: 0.02 },
    { edge: [2.2, -0.66, -1.12], chord: 0.3, thick: 0.01 },
  ], (c, s) => (s > 0.65 ? P.amber : P.slate));
  return yield* kit.buildInSteps({ ...options, welded: true });
}

/** Trailing-edge flap, relative to its own hinge line. */
export function* buildFlap(options) {
  const kit = createKit();
  const shape = [{ edge: [0.02, 0, -0.03], chord: 0.4, thick: 0.045 }, { edge: [1.02, -0.185, -0.655], chord: 0.3, thick: 0.032 }];
  kit.blade(shape, (c) => (c < 0.2 ? P.graphite : P.slate), { steps: 5 });
  const flap = bladeSurface(shape);
  kit.decalOn(flap, DECAL.NO_STEP, [0.5, 0.54], 0.34, () => {
    kit.panel(flap, [[0.08, 0.3], [0.92, 0.3], [0.92, 0.78], [0.08, 0.78]], 0.01, P.pale, { inset: 0.06 });
  });
  for (const s of [0.2, 0.75]) {
    const [x, y, z] = flap(s, 0.05, -1, 0.02);
    kit.at({ move: [x, y, z], turn: [0, 0, -0.18] }, () => kit.box(0.06, 0.07, 0.3, P.graphite, 0.2));
  }
  return yield* kit.buildInSteps({ ...options, welded: true });
}
