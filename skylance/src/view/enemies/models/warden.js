/**
 * The boss: a drowned lighthouse that learned to fly. A weathered tower on the
 * reef it was torn from, a lantern behind shutters, one eye that is its heart
 * and two crane arms with gun batteries. Front is +Z.
 */
import { createRng } from '../../../core/math.js';
import { MARK } from '../markings.js';
import { HEX, barrel, createForge, lazy, slab, spun } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, bolts, crag, gills } from '../shapes.js';

const TAU = Math.PI * 2;
const PETALS = 6;
const SIDES = 14;
/** Above this the tower breaks off when it falls. */
const BREAK = 1.95;

/** Arched window with a hood, facing out at `angle` from a wall of `radius`. */
function window(kit, angle, y, radius, size = 1) {
  kit.at({ turn: [0, angle, 0] }, () => kit.at({ move: [0, y, radius], scale: size }, () => {
    slab(kit, [[-0.17, -0.3], [0.17, -0.3], [0.17, 0.16], [0, 0.34], [-0.17, 0.16]], 0.16, P.chalk, { inset: 0.12 });
    kit.at({ move: [0, 0, 0.07] }, () => slab(kit, [[-0.1, -0.22], [0.1, -0.22], [0.1, 0.12], [0, 0.23], [-0.1, 0.12]], 0.06, P.slit, { inset: 0.06 }));
    kit.at({ move: [0, -0.02, 0.1] }, () => kit.box(0.025, 0.42, 0.03, P.iron, 0.1));
    kit.at({ move: [0, -0.32, 0.06] }, () => kit.box(0.46, 0.07, 0.24, P.copper, 0.14));
  }));
}

/** A slab with its middle at `z`. */
function slabAt(kit, corners, z, depth, paint) {
  kit.at({ move: [0, 0, z] }, () => slab(kit, corners, depth, paint, { inset: 0.07, round: 0.05 }));
}

function chain(kit, from, to, links) {
  for (let i = 0; i < links; i++) {
    const t = (i + 0.5) / links;
    const sag = Math.sin(t * Math.PI) * -0.5;
    kit.at({ move: from.map((v, k) => v + (to[k] - v) * t + (k === 1 ? sag : 0)), turn: [0.2, i % 2 ? Math.PI / 2 : 0, 0.3] }, () => {
      kit.box(0.13, 0.32, 0.05, P.copper, 0.24);
    });
  }
}

function reef(kit) {
  const rng = createRng(4);
  crag(kit, [[-5.9, 0], [-5.3, 0.5], [-4.3, 1.2], [-3.4, 2.2], [-2.7, 2.95], [-2.2, 3.2], [-1.85, 2.9], [-1.65, 2.1]], P.rock, rng, { segments: 15, rough: 0.14, flat: 0.3 });
  // Lesser peaks around it, hanging down.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rng() * 0.4;
    const r = 1.7 + rng() * 0.9;
    const deep = 1.0 + rng() * 1.7;
    kit.at({ move: [Math.sin(a) * r, -3.1 - rng() * 0.3, Math.cos(a) * r] }, () => crag(kit, [[-deep, 0], [-deep * 0.6, 0.26], [0, 0.55 + rng() * 0.2], [0.5, 0.5]], P.rock, rng, { segments: 6, rough: 0.25 }));
  }
  // Boulders and shells along the old waterline.
  for (let i = 0; i < 44; i++) {
    const a = rng() * TAU;
    const r = 2.75 + rng() * 0.4;
    const y = -2.7 + rng() * 0.75;
    kit.at({ move: [Math.sin(a) * r, y, Math.cos(a) * r], turn: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9] }, () => {
      const s = 0.09 + rng() * 0.12;
      if (i % 4 === 0) crag(kit, [[-s, s], [s, s * 1.4], [s * 2, 0]], P.rock, rng, { segments: 6, rough: 0.3, flat: 0.05 });
      else spun(kit, [[0, s, P.shell], [s * 0.9, s * 0.5, P.shell], [s * 0.6, 0, P.coal]], { segments: 6 });
    });
  }
  // The engine that lifts it: a burning ring in the rock.
  spun(kit, [[-3.55, 1.15, P.iron], [-3.75, 1.5, P.iron], [-3.35, 1.95, P.copper], [-3.0, 2.0, P.copper]], { segments: 18 });
}

function base(kit) {
  // Battered plinth, buttresses, an old stair.
  spun(kit, [[-1.95, 2.66, P.masonry], [-1.55, 2.5, P.masonry], [-1.5, 2.6, P.chalk], [-1.36, 2.58, P.chalk], [-1.32, 2.36, P.masonry], [0, 2.14, P.masonry], [BREAK, 1.98, P.masonry]], { segments: SIDES });
  around(10, (a, i) => {
    if (i === 0) return; // room for the eye
    kit.at({ turn: [0, a, 0] }, () => {
      kit.at({ move: [0, -1.25, 2.58], turn: [-0.2, 0, 0] }, () => kit.box(0.42, 1.5, 0.62, P.chalk, 0.14));
      kit.at({ move: [0, -0.5, 2.44], turn: [-0.2, 0, 0] }, () => kit.box(0.5, 0.12, 0.66, P.copper, 0.12));
      kit.at({ move: [0, -1.3, 2.92], turn: [-0.2, 0, 0] }, () => kit.box(0.12, 0.46, 0.06, P.slit, 0.1));
    });
  });
  for (let i = 0; i < 13; i++) kit.at({ turn: [0, 1.1 + i * 0.15, 0] }, () => kit.at({ move: [0, -0.3 + i * 0.15, 2.24 - i * 0.012] }, () => kit.box(0.42, 0.08, 0.34, P.chalk, 0.1)));
  for (const [a, y] of [[0.95, 1.25], [-0.95, 1.25], [1.35, 0.35], [-1.35, 0.35], [2.4, 0.9], [-2.4, 0.9]]) window(kit, a, y, 2.02);

  // Collar of the eye: stone ring, copper bezel, bolts, dark socket.
  kit.lathe([[1.3, 1.85, P.masonry], [2.05, 1.72, P.masonry], [2.1, 1.62, P.chalk], [2.3, 1.58, P.chalk], [2.32, 1.5, P.copper], [2.46, 1.46, P.copper], [2.5, 1.36, P.copper], [2.42, 1.26, P.coal]], { segments: 26 });
  kit.lathe([[2.42, 1.26, P.weakDim], [2.39, 1.0, P.coal], [2.38, 0, P.coal]], { segments: 26 });
  bolts(kit, 18, 1.53, 2.36, 0.05, P.steel);
  // Heavy brow and jaw.
  slabAt(kit, [[-1.75, 1.05], [-1.2, 1.4], [0, 1.66], [1.2, 1.4], [1.75, 1.05], [1.5, 1.95], [0, 2.3], [-1.5, 1.95]], 2.12, 0.8, P.chalk);
  slabAt(kit, [[-1.2, 1.62], [0, 1.88], [1.2, 1.62], [1.08, 1.86], [0, 2.1], [-1.08, 1.86]], 2.54, 0.16, P.copper);
  kit.bothSides(() => {
    kit.at({ move: [1.5, -1.12, 2.1], turn: [0, 0.35, 0.7] }, () => kit.box(0.9, 0.3, 0.5, P.chalk, 0.16));
    kit.at({ move: [0.75, -1.62, 2.3], turn: [0, 0.1, 0.25] }, () => kit.box(0.8, 0.26, 0.46, P.chalk, 0.16));
    gills(kit, { move: [1.98, -0.1, 1.25], turn: [Math.PI / 2, 0, -1.0] }, 0.34, 0.7, 5);
    // Yoke: the axle the arms hang from.
    kit.at({ move: [1.4, 0.23, -0.5], turn: [0, Math.PI / 2, 0] }, () => {
      kit.lathe([[0, 0.62, P.hulk], [0.85, 0.62, P.hulk], [0.86, 0.78, P.copper], [1.05, 0.8, P.copper], [1.1, 0.7, P.iron], [1.2, 0.7, P.iron]], { segments: 18 });
      bolts(kit, 10, 0.68, 1.07, 0.05);
    });
    chain(kit, [2.7, 0.0, 0.1], [2.5, -2.3, 1.6], 9);
  });
}

function upper(kit) {
  const h = (y) => y - BREAK;
  spun(kit, [[h(BREAK - 0.1), 1.7, P.rock], [h(BREAK), 1.98, P.masonry], [h(2.25), 1.8, P.masonry], [h(2.28), 2.02, P.chalk], [h(2.4), 2.3, P.chalk], [h(2.5), 2.44, P.copper], [h(2.62), 2.44, P.copper], [h(2.64), 2.3, P.iron], [h(2.64), 0, P.iron]], { segments: SIDES });
  // Corbels, gallery rail, running lights.
  around(12, (a) => kit.at({ turn: [0, a, 0] }, () => {
    kit.at({ move: [0, h(2.18), 2.1], turn: [-0.5, 0, 0] }, () => kit.box(0.2, 0.4, 0.3, P.chalk, 0.14));
    kit.at({ move: [0, h(2.56), 2.46] }, () => kit.box(0.4, 0.07, 0.05, P.slit, 0.1));
  }), 0.5);
  around(18, (a) => kit.rod([Math.sin(a) * 2.34, h(2.6), Math.cos(a) * 2.34], [Math.sin(a) * 2.34, h(3.02), Math.cos(a) * 2.34], 0.03, P.copper, 0.03, 5));
  for (const y of [2.82, 3.03]) kit.at({ move: [0, h(y), 0], turn: [Math.PI / 2, 0, 0] }, () => kit.lathe([[-0.02, 2.31, P.copper], [0, 2.37, P.copper], [0.02, 2.31, P.copper]], { segments: 24 }));
  // Bell on a bracket, a speaking horn, broken aerials.
  kit.at({ move: [1.9, h(3.1), -1.2] }, () => {
    kit.rod([0, -0.4, 0], [0, 0.7, 0], 0.05, P.copper, 0.03, 6);
    kit.rod([0, 0.65, 0], [0.5, 0.65, 0.2], 0.03, P.copper, 0.03, 5);
    kit.at({ move: [0.5, 0.3, 0.2] }, () => spun(kit, [[0, 0.2, P.copper], [0.12, 0.13, P.copper], [0.3, 0.08, P.copper], [0.34, 0, P.copper]], { segments: 12 }));
  });
  kit.at({ move: [-1.95, h(3.05), 0.9], turn: [0, -0.7, 0] }, () => kit.lathe([[-0.4, 0.06, P.copper], [0, 0.1, P.copper], [0.35, 0.3, P.copper], [0.34, 0.24, P.coal], [0.1, 0, P.coal]], { segments: 12 }));
}

/** Everything of the lamp room; y is measured from the gallery floor. */
function lantern(kit) {
  spun(kit, [[0, 1.6, P.copper], [0.16, 1.6, P.copper], [0.2, 1.36, P.iron], [0.26, 0.9, P.iron], [0.26, 0, P.coal]], { segments: 18 });
  around(PETALS, (a) => {
    const [x, z] = [Math.sin(a), Math.cos(a)];
    kit.at({ move: [x * 1.36, 0.95, z * 1.36], turn: [0, a, 0] }, () => {
      kit.box(0.15, 1.75, 0.2, P.copper, 0.16);
      for (const y of [-0.55, 0, 0.55]) kit.at({ move: [0, y, 0.02] }, () => kit.box(0.2, 0.08, 0.26, P.verdigris, 0.16));
    });
  }, 0.5);
  // Ribbed dome with vent, ball and lightning rod.
  spun(kit, [[1.72, 1.36, P.copper], [1.74, 1.62, P.copper], [1.86, 1.62, P.copper], [1.9, 1.5, P.verdigris], [2.2, 1.3, P.verdigris], [2.5, 0.9, P.verdigris], [2.66, 0.42, P.verdigris], [2.7, 0.3, P.copper], [2.95, 0.3, P.copper], [2.98, 0.4, P.copper], [3.1, 0.16, P.copper], [3.18, 0.05, P.copper], [4.1, 0.02, P.steel], [4.12, 0, P.steel]], { segments: 24 });
  spun(kit, [[3.3, 0, P.copper], [3.38, 0.12, P.copper], [3.5, 0.12, P.copper], [3.58, 0, P.copper]], { segments: 10 });
  around(12, (a) => kit.at({ turn: [0, a, 0] }, () => {
    for (const [y, r, tilt, length] of [[2.05, 1.42, -0.6, 0.42], [2.36, 1.12, -0.95, 0.5], [2.59, 0.68, -1.25, 0.5]]) kit.at({ move: [0, y, r], turn: [tilt, 0, 0] }, () => kit.box(0.07, length, 0.09, P.copper, 0.14));
  }));
}

function lens(kit) {
  // Fresnel lens: stacked prisms, with bull's eyes that sweep as it turns.
  const rings = [];
  for (let i = -5; i <= 5; i++) {
    const r = 0.88 - Math.abs(i) * 0.065;
    rings.push([i * 0.125 - 0.06, r * 0.9, P.weakDim], [i * 0.125, r, i % 2 ? P.weak : P.weakHot], [i * 0.125 + 0.055, r * 0.92, P.weakDim]);
  }
  spun(kit, [[-0.75, 0, P.weakDim], ...rings, [0.75, 0, P.weakDim]], { segments: 16 });
  around(3, (a) => kit.at({ turn: [0, a, 0] }, () => kit.at({ move: [0, 0, 0.84] }, () => {
    kit.lathe([[0, 0.4, P.copper], [0.1, 0.38, P.copper], [0.1, 0.32, P.weak], [0.2, 0.18, P.weakHot], [0.24, 0, P.weakHot]], { segments: 14 });
  })));
  for (const y of [-0.72, 0.72]) spun(kit, [[y - 0.05, 0.7, P.copper], [y, 0.76, P.copper], [y + 0.05, 0.7, P.copper]], { segments: 16 });
}

function lanternWreck(kit) {
  spun(kit, [[0, 1.6, P.iron], [0.16, 1.6, P.iron], [0.2, 1.36, P.iron], [0.22, 0, P.cinder]], { segments: 18 });
  around(PETALS, (a, i) => {
    const height = [0.45, 1.15, 0.3, 0.85, 0.55, 1.3][i];
    kit.at({ move: [Math.sin(a) * 1.36, 0.1 + height / 2, Math.cos(a) * 1.36], turn: [0.12, a, i % 2 ? 0.14 : -0.1] }, () => kit.box(0.15, height, 0.2, P.iron, 0.16));
  }, 0.5);
  // Half of the dome hangs over the edge.
  const rng = createRng(8);
  kit.at({ move: [0.75, 0.62, -0.5], turn: [0.35, 0, -0.75], scale: 0.85 }, () => crag(kit, [[0, 1.5], [0.3, 1.3], [0.6, 0.9], [0.75, 0.4], [0.8, 0]], P.verdigris, rng, { segments: 11, rough: 0.1, flat: 0.2 }));
  for (let i = 0; i < 6; i++) {
    const a = rng() * TAU;
    kit.rod([Math.sin(a) * 0.5, 0.2, Math.cos(a) * 0.5], [Math.sin(a) * 1.1, 0.7 + rng() * 0.8, Math.cos(a) * 1.1], 0.04, P.iron, 0.02, 5);
  }
}

function shutter(kit) {
  slab(kit, [[-0.66, -0.78], [0.66, -0.78], [0.66, 0.78], [-0.66, 0.78]], 0.1, P.hulk, { edge: P.copper, inset: 0.05 });
  for (let i = 0; i < 5; i++) kit.at({ move: [0, -0.56 + i * 0.28, 0.07], turn: [0.35, 0, 0] }, () => kit.box(1.12, 0.17, 0.05, P.verdigris, 0.12));
}

const arm = (side) => (kit) => {
  // Lattice jib from the yoke to the battery.
  const at = (x, y, z) => [x * side, y, z];
  const joints = [0, 1, 2, 3, 4].map((i) => 0.1 + i * 0.42);
  const y = (x) => -x * 0.22;
  kit.at({ turn: [0, (side * Math.PI) / 2, 0] }, () => kit.lathe([[-0.1, 0.5, P.copper], [0.24, 0.5, P.copper], [0.3, 0.3, P.iron], [0.34, 0, P.iron]], { segments: 16 }));
  for (const [dy, dz] of [[0.34, 0.3], [0.34, -0.3], [-0.34, 0.3], [-0.34, -0.3]]) kit.rod(at(0, dy, dz), at(2.05, y(2.05) + dy * 0.75, dz * 0.8 + 0.7), 0.06, P.hulk, 0.05, 6);
  for (let i = 0; i < joints.length - 1; i++) {
    const [a, b] = [joints[i], joints[i + 1]];
    const f = i % 2 ? 1 : -1;
    const lean = (x) => (x / 2.05) * 0.7;
    for (const dz of [0.29, -0.27]) kit.rod(at(a, y(a) + 0.32 * f, dz + lean(a)), at(b, y(b) - 0.3 * f, dz + lean(b)), 0.032, P.copper, 0.032, 5);
    kit.rod(at(b, y(b) + 0.3, 0.28 + lean(b)), at(b, y(b) + 0.3, -0.26 + lean(b)), 0.032, P.copper, 0.032, 5);
  }
  // Ram that works it.
  kit.rod(at(0.1, -0.55, 0), at(1.0, -0.55, 0.36), 0.13, P.iron, 0.13, 9);
  kit.rod(at(1.0, -0.55, 0.36), at(1.95, -0.62, 0.72), 0.07, P.steel, 0.07, 8);
};

function battery(kit) {
  // Turret house in stone and copper around a hot lens, three long guns.
  kit.loft(HEX, [[-1.6, 0.62, 0.55], [-1.2, 0.98, 0.84], [0.1, 1.08, 0.92], [0.34, 0.96, 0.8]], [P.hulk, P.masonry, P.hulk, P.masonry, P.hulk, P.masonry], { smooth: 1, round: 0.08, front: P.iron });
  kit.lathe([[0.2, 0.9, P.copper], [0.5, 0.84, P.copper], [0.6, 0.66, P.copper], [0.5, 0.56, P.coal]], { segments: 22 });
  kit.lathe([[0.42, 0.58, P.weakDim], [0.6, 0.44, P.weak], [0.76, 0.24, P.weak], [0.8, 0, P.weakHot]], { segments: 22 });
  bolts(kit, 12, 0.76, 0.56, 0.045);
  for (const [x, y] of [[-0.74, 0.5], [0.74, 0.5], [0, -0.72]]) {
    kit.at({ move: [x, y, 0.3] }, () => kit.lathe([[0, 0.3, P.hulk], [0.3, 0.28, P.hulk], [0.34, 0.2, P.copper]], { segments: 12 }));
    barrel(kit, [x, y, 0.3], 1.9, 0.135, P.iron, P.crimson, P.hot);
  }
  for (const z of [-1.1, -0.45]) kit.at({ move: [0, 0, z] }, () => kit.loft(HEX, [[-0.08, 1.12, 0.96], [0.08, 1.12, 0.96]], [P.copper], { smooth: 1, round: 0.08 }));
  // An old anchor swings below.
  kit.rod([0, -0.85, -0.7], [0, -1.7, -0.7], 0.05, P.copper, 0.05, 6);
  for (const s of [1, -1]) kit.rod([0, -1.7, -0.7], [s * 0.38, -1.42, -0.7], 0.06, P.copper, 0.02, 6);
}

function batteryArmour(kit) {
  kit.decal(MARK.CREST, { origin: [-0.5, 0, -1.15], u: [1, 0, 0], v: [0, 0, 1.1] }, () => {
    kit.plate([[-0.6, 0.98, -1.4], [0.6, 0.98, -1.4], [0.72, 1.06, 0.35], [0.3, 1.02, 0.7], [-0.3, 1.02, 0.7], [-0.72, 1.06, 0.35]], 0.1, 0.1, P.crimson, P.iron, P.bone);
  });
}

function stump(kit) {
  const rng = createRng(31);
  kit.at({ turn: [Math.PI / 2, 0, 0] }, () => crag(kit, [[-1.5, 0.55], [-1.0, 0.9], [-0.4, 0.95], [-0.15, 0.6], [-0.6, 0]], P.hulk, rng, { segments: 9, rough: 0.28, flat: 0.5 }));
  kit.at({ move: [0, 0, -0.62] }, () => kit.lathe([[0, 0.62, P.iron], [-0.12, 0.44, P.cinder], [-0.26, 0.17, P.cinder], [-0.14, 0, P.cinder]], { segments: 9 }));
  for (let i = 0; i < 8; i++) {
    const a = rng() * TAU;
    kit.rod([Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.7], [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.1 + rng() * 0.6], 0.055, P.iron, 0.03, 5);
  }
}

function petal(kit) {
  slab(kit, [[-0.05, 0.03], [0.05, 0.03], [0.74, 1.27], [-0.74, 1.27]], 0.14, P.hulk, { edge: P.copper, inset: 0.07, round: 0.04 });
  kit.at({ move: [0, 0, 0.08] }, () => {
    // Overlapping leaves: a rib along one edge, rivets, a gauge lamp by the rim.
    kit.at({ move: [0.27, 0.66, 0.02], turn: [0, 0, -0.5] }, () => kit.box(0.09, 1.16, 0.12, P.copper, 0.16));
    slab(kit, [[-0.52, 1.02], [0.46, 1.02], [0.52, 1.18], [-0.62, 1.18]], 0.08, P.iron, { inset: 0.08 });
    kit.at({ move: [-0.2, 1.1, 0.05] }, () => kit.box(0.34, 0.05, 0.04, P.slit, 0.1));
    for (const [x, y] of [[-0.26, 0.86], [-0.12, 0.62], [-0.02, 0.38]]) kit.rod([x, y, 0], [x, y, 0.05], 0.035, P.copper, 0.025, 6);
  });
}

function heart(kit) {
  // One great eye: iris in rings, a slit pupil that burns.
  kit.lathe([[0.3, 0.94, P.weakDim], [0.55, 0.8, P.weak], [0.78, 0.56, P.weakDim], [0.86, 0.42, P.weak], [0.92, 0.26, P.weakHot], [0.95, 0, P.weakHot]], { segments: 30 });
  around(16, (a) => kit.at({ turn: [0, 0, a] }, () => kit.quad([0.3, -0.012, 0.93], [0.3, 0.012, 0.93], [0.72, 0.04, 0.68], [0.72, -0.04, 0.68], P.weakHot, [0.5, 0, 0])));
  kit.at({ move: [0, 0, 0.93] }, () => slab(kit, [[0, -0.5], [0.09, 0], [0, 0.5], [-0.09, 0]], 0.08, P.coal, { inset: 0.2 }));
}

export const warden = lazy(() => {
  const forge = createForge({ scale: 2.6 })
    .joint('body', { part: 'body' })
    .add('body', reef)
    .add('body', base)
    .joint('upper', { move: [0, BREAK, 0], parent: 'body' })
    .add('upper', upper)
    .joint('lantern', { move: [0, 2.44 - BREAK + 0.2, 0], parent: 'upper', part: 'lantern' })
    .add('lantern', lantern)
    .joint('lens', { move: [0, 0.76, 0], parent: 'lantern' })
    .add('lens', lens)
    .joint('lanternWreck', { move: [0, 2.44 - BREAK + 0.2, 0], parent: 'upper', part: 'lantern' })
    .add('lanternWreck', lanternWreck, { apart: true });
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * TAU;
    forge.joint(`shutter${i}`, { move: [Math.sin(a) * 1.24, 0.95, Math.cos(a) * 1.24], turn: [0, a, 0], parent: 'lantern' }).add(`shutter${i}`, shutter, { apart: true });
  }
  for (const [name, side] of [['Left', -1], ['Right', 1]]) {
    forge.joint(`arm${name}`, { move: [side * 2.62, 0.23, -0.5], parent: 'body', part: 'body' })
      .add(`arm${name}`, arm(side))
      .joint(`battery${name}`, { move: [side * 2.38, -0.61, 1.12], parent: `arm${name}`, part: `battery${name}` })
      .add(`battery${name}`, battery)
      .add(`battery${name}`, batteryArmour, { shed: 0.45 })
      .joint(`battery${name}Wreck`, { move: [side * 2.38, -0.61, 1.12], parent: `arm${name}`, part: `battery${name}` })
      .add(`battery${name}Wreck`, stump, { apart: true });
  }
  forge.joint('heart', { move: [0, 0, 1.18], parent: 'body', part: 'heart' }).add('heart', heart, { apart: true });
  for (let i = 0; i < PETALS; i++) {
    forge.joint(`petal${i}`, { move: [0, 0, 2.44], turn: [0, 0, (i / PETALS) * TAU], parent: 'body', part: 'heart' }).add(`petal${i}`, petal, { apart: true });
  }
  return forge.build();
});
