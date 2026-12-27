/** Mid-boss: a toothed crossbeam with a weapon pod on each end and an armoured core. Front is +Z. */
import { createRng } from '../../../core/math.js';
import { MARK } from '../markings.js';
import { HEX, barrel, createForge, lazy, slab } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, bolts, crag, gills, nozzle } from '../shapes.js';

const CLAW = [[-0.1, 0.17, 0.2, 0, 0.02], [0.45, 0.15, 0.17, 0, -0.05], [1.0, 0.09, 0.1, 0, -0.3], [1.45, 0.025, 0.028, 0, -0.7]];
const SHELL = [[1, 0], [0.62, 0.86], [-0.62, 0.86], [-1, 0], [-0.62, -0.86], [0.62, -0.86]];

function body(kit) {
  // Housing around a deep well; the core sits at its bottom.
  kit.loft(SHELL, [[-2.5, 0.5, 0.45, 0, 0.1], [-1.6, 1.05, 0.85, 0, 0.1], [0.2, 1.42, 1.16, 0, 0.09], [1.3, 1.3, 1.08, 0, 0.09]], [P.plum, P.night, P.plum, P.night, P.night, P.night], { front: P.iron, back: null, smooth: 3 });
  kit.loft(SHELL, [[-0.1, 0.8, 0.7, 0, 0.09], [1.3, 1.12, 0.92, 0, 0.09]], [P.coal], { front: P.coal, back: null, smooth: 1, hollow: true });
  kit.loft(SHELL, [[1.22, 1.38, 1.16, 0, 0.09], [1.34, 1.42, 1.2, 0, 0.09], [1.44, 1.3, 1.08, 0, 0.09]], [P.bone, P.crimson, P.bone, P.bone, P.crimson, P.bone], { front: null, back: null, smooth: 1 });
  kit.loft(SHELL, [[1.3, 1.1, 0.9, 0, 0.09], [1.44, 1.3, 1.08, 0, 0.09]], [P.iron], { front: null, back: null, smooth: 1, hollow: true });
  // Dorsal sail.
  kit.at({ move: [0, 0.8, -0.2], turn: [0, 0, Math.PI / 2] }, () => {
    const sail = kit.blade([{ edge: [0, 0, 0.9], chord: -2.7, thick: 0.16 }, { edge: [1.2, 0, -0.5], chord: -1.7, thick: 0.1 }, { edge: [2.1, 0, -2.0], chord: -0.7, thick: 0.03 }], (c, s) => (c < 0.12 ? P.bone : s > 0.62 ? P.night : P.crimson));
    for (const side of [1, -1]) kit.panel(sail, [[0.1, 0.2], [0.5, 0.24], [0.5, 0.7], [0.1, 0.7]], 0.05, P.plum, { side });
  });
  kit.bothSides(() => {
    // Crossbeam, plated on top, with a rail of lamps.
    kit.at({ turn: [0, Math.PI / 2, 0] }, () => {
      kit.loft(HEX, [[1.0, 0.62, 0.44, 0.0, 0], [2.1, 0.5, 0.36, 0.0, -0.04], [3.4, 0.4, 0.3, -0.2, -0.16]], [P.night, P.plum, P.plum, P.night, P.iron, P.iron], { smooth: 2 });
    });
    for (let i = 0; i < 3; i++) kit.at({ move: [1.62 + i * 0.66, 0.38 - i * 0.055, 0.02], turn: [0, 0, -0.08] }, () => kit.box(0.58, 0.14, 1.0 - i * 0.1, i % 2 ? P.plum : P.crimson, 0.14));
    kit.at({ move: [2.3, 0.06, 0.56], turn: [0, -0.1, -0.05] }, () => kit.box(1.7, 0.07, 0.06, P.slit, 0.1));
    // Rake of curved teeth, each in its iron socket.
    for (let i = 0; i < 6; i++) {
      const x = 1.15 + i * 0.42;
      kit.at({ move: [x, -0.36 - (i % 2) * 0.05, 0.12], turn: [0.55, 0.06, 0], scale: i % 2 ? 1.25 : 0.95 }, () => {
        kit.loft(HEX, CLAW, [P.bone], { smooth: 3, bend: 0 });
        kit.lathe([[-0.16, 0.2, P.iron], [0.06, 0.24, P.iron], [0.1, 0.19, P.crimson]], { segments: 10 });
      });
    }
    // Tail boom with its burner and a canted fin.
    kit.at({ move: [1.92, 0.12, 0] }, () => {
      kit.lathe([[-3.4, 0.3, P.iron], [-3.0, 0.36, P.night], [-1.5, 0.42, P.night], [-1.46, 0.46, P.crimson], [-1.2, 0.46, P.crimson], [-1.16, 0.42, P.plum], [0.1, 0.36, P.plum], [0.5, 0.14, P.bone], [0.62, 0, P.bone]], { segments: 18 });
      kit.at({ turn: [0, Math.PI, 0] }, () => nozzle(kit, [0, 0, 3.4], 0.36, 0.5));
      kit.at({ move: [0.05, 0.3, -2.2], turn: [0, 0, 1.1] }, () => kit.blade([{ edge: [0, 0, 0.5], chord: -1.4, thick: 0.08 }, { edge: [1.5, 0, -0.9], chord: -0.7, thick: 0.02 }], (c, s) => (c < 0.14 ? P.bone : s > 0.55 ? P.crimson : P.night)));
      kit.at({ move: [0, 0.4, -0.6] }, () => gills(kit, { move: [0, 0, 0] }, 0.3, 0.9, 6));
    });
    kit.rod([0.9, 0.7, -0.9], [1.9, 0.4, -1.6], 0.07, P.steel, 0.07, 7);
    // Brow over the doors, with an eye slit.
    kit.at({ move: [0.72, 0.99, 1.3], turn: [0.25, 0, -0.28] }, () => {
      kit.box(0.86, 0.24, 0.4, P.iron, 0.14);
      kit.at({ move: [0, 0, 0.2] }, () => kit.box(0.6, 0.08, 0.06, P.eye, 0.1));
    });
  });
}

function pod(kit) {
  // Drum of armour around a hot lens in a cage.
  kit.loft(HEX, [[-2.1, 0.34, 0.3], [-1.5, 0.74, 0.68], [0, 0.94, 0.86], [0.25, 0.86, 0.78]], [P.plum, P.night, P.plum, P.night, P.night, P.night], { smooth: 2, front: P.iron });
  kit.lathe([[0.1, 0.92, P.iron], [0.34, 0.86, P.bone], [0.5, 0.74, P.iron], [0.42, 0.62, P.coal]], { segments: 22 });
  kit.lathe([[0.36, 0.64, P.weakDim], [0.5, 0.48, P.weak], [0.62, 0.28, P.weak], [0.66, 0, P.weakHot]], { segments: 22 });
  around(4, (a) => kit.at({ turn: [0, 0, a + Math.PI / 4] }, () => {
    kit.loft(HEX, [[0.1, 0.12, 0.1, 0.9, 0], [0.6, 0.1, 0.08, 0.72, 0], [0.95, 0.03, 0.02, 0.46, 0]], [P.crimson], { smooth: 3 });
  }));
  bolts(kit, 10, 0.79, 0.44, 0.045);
  kit.bothSides(() => {
    barrel(kit, [0.86, -0.52, -0.2], 1.3, 0.11, P.steel, P.crimson, P.hot);
    kit.at({ move: [0.98, 0.02, -0.7] }, () => kit.box(0.06, 0.1, 0.9, P.slit, 0.1));
  });
}

function podArmour(kit) {
  kit.decal(MARK.CREST, { origin: [-0.4, 0, -1.4], u: [0.8, 0, 0], v: [0, 0, 0.95] }, () => {
    kit.plate([[-0.36, 0.72, -1.7], [0.36, 0.72, -1.7], [0.66, 0.9, -0.8], [0.56, 0.96, 0.3], [-0.56, 0.96, 0.3], [-0.66, 0.9, -0.8]], 0.1, 0.12, P.crimson, P.night, P.bone);
  });
}

function wreck(kit) {
  const rng = createRng(21);
  kit.at({ turn: [Math.PI / 2, 0, 0] }, () => crag(kit, [[-1.9, 0.4], [-1.2, 0.72], [-0.4, 0.8], [-0.1, 0.5], [-0.5, 0]], P.iron, rng, { segments: 9, rough: 0.3, flat: 0.5 }));
  kit.at({ move: [0, 0, -0.5] }, () => kit.lathe([[0, 0.52, P.iron], [-0.1, 0.36, P.cinder], [-0.22, 0.14, P.cinder], [-0.12, 0, P.cinder]], { segments: 9 }));
  for (let i = 0; i < 7; i++) {
    const a = rng() * 6.3;
    kit.rod([Math.cos(a) * 0.4, Math.sin(a) * 0.4, -0.6], [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.2 + rng() * 0.5], 0.05, P.iron, 0.03, 5);
  }
}

const door = (side) => (kit) => {
  const s = (points) => points.map(([x, y]) => [x * side, y]);
  slab(kit, s([[0.03, -0.92], [0.62, -0.82], [1.08, 0], [0.62, 0.82], [0.03, 0.92]]), 0.2, P.plum, { edge: P.ash, inset: 0.08, round: 0.04 });
  kit.at({ move: [side * 0.46, 0, 0.1] }, () => {
    slab(kit, s([[-0.3, -0.5], [0.12, -0.44], [0.4, 0], [0.12, 0.44], [-0.3, 0.5]]), 0.12, P.crimson, { edge: P.bone });
    kit.at({ move: [side * 0.02, 0, 0.07] }, () => kit.box(0.07, 0.6, 0.06, P.slit, 0.1));
  });
  // Interlocking teeth down the middle.
  for (const y of [-0.6, -0.2, 0.2, 0.6]) kit.at({ move: [side * 0.12, y, 0.08], turn: [0, 0, Math.PI / 4] }, () => kit.box(0.2, 0.2, 0.1, P.bone, 0.16));
};

function core(kit) {
  kit.lathe([[0.25, 0.86, P.weakDim], [0.5, 0.74, P.weak], [0.7, 0.5, P.weak], [0.78, 0.36, P.weakHot], [0.76, 0.32, P.coal], [0.84, 0.16, P.coal], [0.86, 0, P.weakHot]], { segments: 26 });
  kit.lathe([[0.1, 0.9, P.iron], [0.34, 0.92, P.bone], [0.4, 0.82, P.iron], [0.26, 0.76, P.coal]], { segments: 26 });
  around(6, (a) => kit.at({ turn: [0, 0, a] }, () => kit.at({ move: [0, 0.86, 0.3] }, () => kit.box(0.16, 0.2, 0.3, P.crimson, 0.16))));
}

export const harrow = lazy(() => createForge({ scale: 2.2 })
  .joint('body', { part: 'body' })
  .add('body', body)
  .joint('podLeft', { move: [-3.82, -0.27, 0.6], parent: 'body', part: 'podLeft' })
  .add('podLeft', pod)
  .add('podLeft', podArmour, { shed: 0.45 })
  .joint('podLeftWreck', { move: [-3.82, -0.27, 0.6], parent: 'body', part: 'podLeft' })
  .add('podLeftWreck', wreck, { apart: true })
  .joint('podRight', { move: [3.82, -0.27, 0.6], parent: 'body', part: 'podRight' })
  .add('podRight', pod)
  .add('podRight', podArmour, { shed: 0.45 })
  .joint('podRightWreck', { move: [3.82, -0.27, 0.6], parent: 'body', part: 'podRight' })
  .add('podRightWreck', wreck, { apart: true })
  .joint('core', { move: [0, 0.09, 0.1], parent: 'body', part: 'core' })
  .add('core', core)
  .joint('doorRight', { move: [0, 0.09, 1.52], parent: 'body', part: 'core' })
  .add('doorRight', door(1))
  .joint('doorLeft', { move: [0, 0.09, 1.52], parent: 'body', part: 'core' })
  .add('doorLeft', door(-1))
  .build());
