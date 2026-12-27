/** Agile drone: one hot eye inside two wheels of hooked blades that turn against each other. */
import { HEX, createForge, lazy, slab } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, bolts, nozzle } from '../shapes.js';

const HOOK = [[-0.42, 0.62], [0.42, 0.62], [0.98, 1.45], [1.8, 2.05], [3.05, 2.12], [1.75, 2.72], [0.5, 2.3], [-0.2, 1.45]];
const EDGE = [[0.5, 0.74], [1.06, 1.4], [1.86, 1.93], [3.12, 2.08], [1.86, 2.2], [0.96, 1.66], [0.42, 1]];

function wheel(kit, body, trim, flip) {
  // Each blade is pitched like a propeller's.
  around(4, (a) => kit.at({ turn: [0, flip ? Math.PI : 0, a] }, () => kit.at({ turn: [0, 0.2, 0] }, () => {
    slab(kit, HOOK, 0.2, body, { edge: P.ash, inset: 0.14 });
    slab(kit, EDGE, 0.3, trim, { inset: 0.12, round: 0.05 });
    kit.at({ move: [0.3, 1.66, 0], turn: [0, 0, -0.6] }, () => {
      kit.box(0.2, 0.72, 0.3, P.iron, 0.14);
      kit.box(0.07, 0.5, 0.36, P.slit, 0.1);
    });
  })));
  kit.lathe([[-0.2, 0.8, P.iron], [-0.2, 1.02, P.steel], [0.2, 1.02, P.steel], [0.2, 0.8, P.iron]], { segments: 20 });
  bolts(kit, 8, 0.92, 0, 0.045);
}

export const weaver = lazy(() => createForge({ scale: 1.2, turned: true })
  .joint('body')
  .add('body', (kit) => {
    // Eye in a deep socket behind a cage of claws.
    kit.lathe([[-0.72, 0, P.weakHot], [-0.68, 0.2, P.weakHot], [-0.55, 0.38, P.eye], [-0.36, 0.5, P.eye], [-0.2, 0.55, P.hotDim]], { segments: 18 });
    kit.lathe([[-0.5, 0.56, P.coal], [-0.62, 0.62, P.bone], [-0.56, 0.72, P.crimson], [-0.2, 0.8, P.crimson], [0, 0.84, P.plum], [1.0, 0.74, P.night], [1.9, 0.36, P.night], [2.2, 0.3, P.iron]], { segments: 18 });
    kit.lathe([[-0.3, 0, P.coal], [-0.3, 0.75, P.coal]], { segments: 18 });
    around(3, (a) => kit.at({ turn: [0, 0, a] }, () => {
      kit.loft(HEX, [[-1.35, 0.03, 0.02, 0, 0.36], [-0.95, 0.08, 0.06, 0, 0.58], [-0.4, 0.13, 0.1, 0, 0.78], [0.6, 0.12, 0.1, 0, 0.82]], [P.bone], { smooth: 3 });
      kit.blade([{ edge: [0.5, 0, 0.9], chord: 1.1, thick: 0.05 }, { edge: [1.45, 0, 2.0], chord: 0.55, thick: 0.02 }], (c) => (c < 0.15 ? P.bone : P.plum));
    }), 0.25);
    nozzle(kit, [0, 0, 2.2], 0.32, 0.34);
  })
  .joint('rotorA', { move: [0, 0, -0.12] })
  .add('rotorA', (kit) => wheel(kit, P.plum, P.crimson, false))
  .joint('rotorB', { move: [0, 0, 0.62] })
  .add('rotorB', (kit) => wheel(kit, P.night, P.bone, true))
  .build());
