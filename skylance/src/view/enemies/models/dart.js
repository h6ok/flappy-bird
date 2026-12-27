/** Light fighter: a needle under a pair of gull wings, a gun at each knee, a forked tail. */
import { MARK } from '../markings.js';
import { CHINE, HEX, createForge, lazy } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { gills, nozzle } from '../shapes.js';

export const dart = lazy(() => createForge({ scale: 1.75, turned: true })
  .joint('body')
  .add('body', (kit) => {
    kit.loft(CHINE, [
      [-3.4, 0.03, 0.02, 0, -0.06], [-2.4, 0.2, 0.14, 0, -0.03], [-1.2, 0.42, 0.34, 0, 0.04], [0, 0.5, 0.46, 0, 0.1], [1.1, 0.4, 0.36, 0, 0.08], [1.9, 0.3, 0.28, 0, 0.05],
    ], [P.plum, P.night, P.night, P.plum, P.night, P.night], { back: P.coal });
    // Brow, and the slit it sees through.
    kit.loft(HEX, [[-1.75, 0.1, 0.05, 0, 0.27], [-1.3, 0.3, 0.13, 0, 0.36], [-0.3, 0.34, 0.2, 0, 0.5], [0.9, 0.2, 0.18, 0, 0.5], [1.7, 0.05, 0.06, 0, 0.42]], [P.crimson], { smooth: 3 });
    kit.at({ move: [0, 0.255, -1.5], turn: [0.2, 0, 0] }, () => kit.box(0.5, 0.075, 0.42, P.coal, 0.12));
    kit.at({ move: [0, 0.255, -1.62], turn: [0.2, 0, 0] }, () => kit.box(0.4, 0.05, 0.28, P.eye, 0.12));
    nozzle(kit, [0, 0.05, 1.9], 0.34, 0.36);
    kit.bothSides(() => {
      kit.blade([
        { edge: [0.3, 0.1, -1.15], chord: 2.2, thick: 0.13 }, { edge: [1.55, 1.02, -0.35], chord: 1.35, thick: 0.1 },
        { edge: [2.5, 0.86, 0.5], chord: 0.85, thick: 0.06 }, { edge: [3.15, 0.1, 1.75], chord: 0.3, thick: 0.02 },
      ], (chord, span) => (chord < 0.14 ? P.bone : span > 0.72 ? P.crimson : chord > 0.86 ? P.iron : P.night));
      // Cheek intakes.
      kit.loft(HEX, [[-0.95, 0.16, 0.17, 0.5, -0.06], [-0.6, 0.2, 0.22, 0.52, -0.05], [0.7, 0.15, 0.17, 0.46, 0]], [P.plum, P.ash, P.plum, P.night, P.night, P.night], { front: P.coal, smooth: 2 });
      gills(kit, { move: [0.27, 0.42, 0.55], turn: [0, 0, -0.9] }, 0.2, 0.6, 4);
      // Gun slung under the knee.
      kit.loft(HEX, [[-1.0, 0.1, 0.1, 1.6, 0.74], [-0.6, 0.17, 0.17, 1.6, 0.74], [0.6, 0.15, 0.15, 1.6, 0.76], [1.1, 0.05, 0.05, 1.6, 0.78]], [P.plum, P.ash, P.plum, P.iron, P.iron, P.iron], { smooth: 2 });
      kit.rod([1.6, 0.74, -0.95], [1.6, 0.74, -1.95], 0.055, P.steel, 0.045);
      kit.at({ move: [1.6, 0.74, -1.95] }, () => kit.lathe([[-0.12, 0.03, P.hot], [-0.12, 0.085, P.iron], [0.16, 0.085, P.iron], [0.16, 0, P.iron]], { segments: 10 }));
      // Tail fork.
      kit.blade([{ edge: [0.2, 0.2, 1.0], chord: 0.95, thick: 0.05 }, { edge: [0.85, 0.95, 2.35], chord: 0.42, thick: 0.015 }], (c, s) => (s > 0.6 ? P.crimson : c < 0.16 ? P.bone : P.night));
      kit.blade([{ edge: [0.2, -0.05, 1.1], chord: 0.8, thick: 0.045 }, { edge: [0.62, -0.72, 2.0], chord: 0.35, thick: 0.015 }], (c) => (c < 0.16 ? P.ash : P.night));
      kit.decal(MARK.CREST, { origin: [0.78, 0, -0.1], u: [0.62, 0.3, 0], v: [0, 0, 0.72], facing: [-0.6, 0.8, 0] }, () => {
        kit.plate([[0.62, 0.52, -0.42], [1.3, 1.0, 0.02], [1.36, 1.05, 0.72], [0.62, 0.53, 0.82]], 0.05, 0.1, P.plum, P.night, P.ash);
      });
    });
  })
  .build());
