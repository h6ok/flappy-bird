/** Shield bearer: a slim craft whose four emitter arms hold a pane of light (drawn by fleet/lights.js). */
import { CHINE, HEX, createForge, lazy } from '../forge.js';
import { MARK } from '../markings.js';
import { PAINT as P } from '../paint.js';
import { around, gills, nozzle } from '../shapes.js';

export const aegis = lazy(() => createForge({ scale: 1.25, turned: true })
  .joint('body')
  .add('body', (kit) => {
    kit.loft(CHINE, [[-2.1, 0.06, 0.05, 0, 0], [-1.2, 0.42, 0.36, 0, 0.02], [0, 0.62, 0.56, 0, 0.06], [1.6, 0.5, 0.46, 0, 0.06], [2.5, 0.34, 0.32, 0, 0.04]], [P.ash, P.plum, P.plum, P.ash, P.night, P.night], { back: P.coal });
    kit.at({ move: [0, 0.35, -0.98], turn: [-0.3, 0, 0] }, () => kit.box(0.56, 0.1, 0.5, P.coal, 0.12));
    kit.at({ move: [0, 0.345, -1.1], turn: [-0.3, 0, 0] }, () => kit.box(0.46, 0.07, 0.3, P.eye, 0.12));
    // The generator: a drum with hot coils.
    kit.lathe([[-0.4, 0, P.iron], [-0.35, 0.62, P.iron], [-0.3, 0.76, P.bone], [-0.12, 0.76, P.bone], [-0.1, 0.66, P.weak], [0.1, 0.66, P.weak], [0.12, 0.76, P.bone], [0.3, 0.76, P.bone], [0.35, 0.62, P.iron], [0.4, 0, P.iron]], { segments: 18 });
    around(4, (a) => kit.at({ turn: [0, 0, a] }, () => {
      // Arm that reaches forward to the shield, with an emitter at the tip.
      kit.loft(HEX, [[-2.1, 0.07, 0.07, 1.62, 0], [-1.1, 0.12, 0.11, 1.5, 0], [0, 0.16, 0.14, 1.05, 0], [0.7, 0.14, 0.12, 0.6, 0]], [P.night, P.plum, P.night, P.plum, P.night, P.plum], { smooth: 3 });
      kit.at({ move: [1.64, 0, -2.1] }, () => kit.lathe([[-0.34, 0, P.weakHot], [-0.28, 0.1, P.weak], [-0.1, 0.14, P.weak], [-0.08, 0.2, P.bone], [0.2, 0.17, P.bone], [0.24, 0.07, P.iron]], { segments: 10 }));
      kit.rod([1.3, 0.12, -0.5], [0.62, 0.12, 0.6], 0.04, P.steel, 0.04, 6);
      kit.blade([{ edge: [0.4, 0, 0.5], chord: 1.7, thick: 0.08 }, { edge: [1.7, 0, 1.6], chord: 1.1, thick: 0.05 }, { edge: [2.3, 0, 2.7], chord: 0.4, thick: 0.015 }], (c, s) => (c < 0.13 ? P.bone : s > 0.7 ? P.crimson : P.night));
    }), 0.5);
    gills(kit, { move: [0, 0.56, 1.45] }, 0.4, 0.9, 5);
    nozzle(kit, [0, 0.04, 2.5], 0.38, 0.4);
  })
  .add('body', (kit) => {
    kit.bothSides(() => kit.at({ move: [0.6, 0.1, 1.1], turn: [0, 0, -1.25] }, () => {
      kit.decal(MARK.WARNING, { origin: [-0.28, 0, -0.35], u: [0.56, 0, 0], v: [0, 0, 0.7] }, () => {
        kit.plate([[-0.32, 0, -0.55], [0.32, 0, -0.6], [0.28, 0, 0.7], [-0.28, 0, 0.6]], 0.07, 0.12, P.crimson, P.night, P.ash);
      });
    }));
  }, { shed: 0.4 })
  .build());
