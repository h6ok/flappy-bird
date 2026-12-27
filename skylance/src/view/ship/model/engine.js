/** One engine pod: raked intake with a fan, armoured casing, petal nozzle. */
import { PAINT as P } from './paint.js';
import { DECAL } from './textures.js';

const POD = [[1, 0.35], [0.66, 1], [-0.66, 1], [-1, 0.35], [-1, -0.45], [-0.6, -1], [0.6, -1], [1, -0.45]];
const POD_PAINT = [P.ivory, P.pale, P.ivory, P.slate, P.slate, P.graphite, P.slate, P.slate];
const PETALS = 14;

function addPetals(kit) {
  const TWO_PI = Math.PI * 2;
  // [z, outer radius, tint, share of the full opening]
  const rows = [[2.12, 0.338, P.dark, 0], [2.26, 0.33, P.steel, 0.25], [2.44, 0.305, P.straw, 0.6], [2.56, 0.28, P.violet, 0.85], [2.64, 0.262, P.blued, 1]];
  const point = (a, r, z, wear = 0) => [Math.cos(a) * r, Math.sin(a) * r, z, wear];
  for (let i = 0; i < PETALS; i++) {
    const a0 = ((i + 0.05) / PETALS) * TWO_PI;
    const a1 = ((i + 0.95) / PETALS) * TWO_PI;
    const am = (a0 + a1) / 2;
    const ends = [(i / PETALS) * TWO_PI, am, ((i + 1) / PETALS) * TWO_PI];
    for (let s = 0; s < rows.length - 1; s++) {
      const [z0, r0, p0, o0] = rows[s];
      const [z1, r1, p1, o1] = rows[s + 1];
      const paint = [p0, p0, p1, p1];
      const open = [o0, o0, o1, o1];
      for (const [from, to, ridge0, ridge1, k] of [[a0, am, 0, 0.012, 0], [am, a1, 0.012, 0, 1]]) {
        kit.quad(point(from, r0 + ridge0, z0), point(to, r0 + ridge1, z0), point(to, r1 + ridge1, z1), point(from, r1 + ridge0, z1), paint, [0, 0, (z0 + z1) / 2], open);
        // Seals inside close the gaps between the petals.
        const middle = point((from + to) / 2, (r0 + r1) * 1.0, (z0 + z1) / 2);
        for (const [r, side] of [[0.02, 1], [0.0201, -1]]) {
          kit.quad(point(ends[k], r0 - r, z0), point(ends[k + 1], r0 - r, z0), point(ends[k + 1], r1 - r, z1), point(ends[k], r1 - r, z1), side > 0 ? P.dark : P.coal, side > 0 ? middle : [0, 0, z0], open);
        }
      }
    }
    // Lip.
    const [z, r, , o] = rows.at(-1);
    kit.quad(point(a0, r, z, 1), point(a1, r, z, 1), point(a1, r - 0.02, z), point(a0, r - 0.02, z), P.straw, [0, 0, z - 1], [o, o, o, o]);
  }
}

function addNozzle(kit) {
  // Shroud ring, then the hot section seen through the petals.
  kit.lathe([[1.9, 0.355, P.graphite], [1.96, 0.372, P.steel], [2.06, 0.372, P.steel], [2.1, 0.35, P.dark], [2.16, 0.34, P.dark]], { segments: 28 });
  addPetals(kit);
  kit.lathe([[2.3, 0.3, P.throatRim], [2.05, 0.29, P.throatRim], [1.8, 0.27, P.throatDim], [1.6, 0.25, P.throat]], { segments: 24, hollow: true });
  kit.lathe([[1.6, 0.25, P.throat], [1.6, 0.12, P.throat], [1.6, 0.0, P.throatDim]], { segments: 24 });
  // Flame holder: ring, spokes and a cone, dark against the fire.
  for (const [r, z] of [[0.175, 1.84], [0.1, 1.9]]) {
    kit.lathe([[z, r - 0.014, P.dark], [z + 0.03, r, P.dark], [z, r + 0.014, P.dark]], { segments: 24 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    kit.rod([Math.cos(a) * 0.04, Math.sin(a) * 0.04, 1.86], [Math.cos(a) * 0.26, Math.sin(a) * 0.26, 1.82], 0.011, P.dark, 0.011, 4);
  }
  kit.lathe([[1.8, 0.055, P.dark], [1.95, 0.045, P.dark], [2.08, 0.0, P.straw]], { segments: 12 });
}

function addIntake(kit) {
  const section = (z, w, h) => [z, w, h, 0.86, 0.02];
  // Lip, duct and the first compressor stage.
  kit.loft(POD, [section(-0.86, 0.335, 0.285), section(-0.8, 0.37, 0.32), section(-0.62, 0.38, 0.33)], [P.graphite], { front: null, back: null, smooth: 1, rake: -0.42 });
  kit.loft(POD, [section(-0.86, 0.335, 0.285), section(-0.78, 0.305, 0.255), section(-0.3, 0.28, 0.25)], [P.slate, P.coal, P.slate, P.coal, P.coal, P.coal, P.coal, P.coal], { front: null, back: P.coal, smooth: 1, rake: -0.42, hollow: true });
  kit.at({ move: [0.86, 0.02, -0.4] }, () => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const at = (r, b, z) => [Math.cos(a + b) * r, Math.sin(a + b) * r, z];
      kit.quad(at(0.05, 0, 0), at(0.24, -0.16, 0), at(0.24, 0.2, 0.06), at(0.05, 0.4, 0.06), P.steel, [0, 0, 1]);
    }
    kit.lathe([[-0.14, 0.0, P.amber], [-0.08, 0.045, P.graphite], [0.02, 0.065, P.graphite]], { segments: 10 });
  });
  // Splitter keeping the hull's slow air out.
  kit.at({ move: [0.5, 0.04, -0.62], turn: [0, 0, Math.PI / 2] }, () => kit.plate([[-0.2, 0, -0.42], [0.22, 0, -0.2], [0.22, 0, 0.3], [-0.2, 0, 0.3]], 0.016, 0.08, P.pale, P.pale, P.steel));
}

/** The right-hand pod; mirror it for the left. */
export function addEnginePod(kit) {
  addIntake(kit);
  kit.loft(POD, [[-0.66, 0.375, 0.325, 0.86, 0.02], [0.1, 0.4, 0.37, 0.845, 0.03], [1.2, 0.4, 0.375, 0.81, 0.03], [1.98, 0.35, 0.345, 0.8, 0.02]], POD_PAINT, { front: null, back: null, round: 0.18 });
  // Dorsal armour with a heat exchanger let into it.
  kit.decal(DECAL.STENCIL, { origin: [0.68, 0, 1.22], u: [0.34, 0, 0], v: [0, 0, 0.34] }, () => {
    kit.plate([[0.6, 0.39, -0.35], [1.06, 0.38, -0.35], [1.1, 0.4, 0.2], [1.07, 0.41, 1.62], [0.62, 0.41, 1.62], [0.58, 0.41, 0.2]], 0.045, 0.1, P.ivory, P.slate, P.pale);
  });
  kit.plate([[0.66, 0.45, 0.28], [1.0, 0.45, 0.28], [0.98, 0.45, 1.08], [0.68, 0.45, 1.08]], 0.03, 0.08, P.graphite, P.graphite, P.slate);
  for (let i = 0; i < 6; i++) kit.at({ move: [0.83, 0.49, 0.39 + i * 0.115], turn: [0.5, 0, 0] }, () => kit.box(0.25, 0.016, 0.075, P.steel, 0.1));
  kit.at({ move: [0.83, 0.46, -0.2] }, () => kit.box(0.34, 0.05, 0.09, P.amber, 0.12));
  // Outer flank: conduit, service panel and a formation strip.
  kit.at({ move: [1.245, 0.0, 1.45], turn: [0, 0, 0] }, () => kit.box(0.06, 0.2, 0.62, P.graphite, 0.12));
  kit.at({ move: [1.275, 0.0, 1.45], turn: [0, 0, 0] }, () => kit.box(0.02, 0.05, 0.5, P.strip, 0.1));
  kit.rod([1.2, -0.24, -0.3], [1.17, -0.25, 1.8], 0.032, P.dark, 0.032, 8);
  // Clamp that ties the nozzle to the tail.
  kit.at({ move: [0.8, 0.36, 1.92] }, () => kit.box(0.2, 0.1, 0.2, P.slate, 0.15));
  kit.at({ move: [0.8, 0.02, 0] }, () => addNozzle(kit));
}
