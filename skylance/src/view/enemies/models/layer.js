/** Mine layer: a wide, drooping ray with horns, a barbed tail and mines racked under its wings. */
import { MARK } from '../markings.js';
import { HEX, createForge, lazy, spun } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { gills, nozzle } from '../shapes.js';

const RACKS = [[1.15, -0.32, 0.1], [1.75, -0.42, 0.3], [2.3, -0.62, 0.6]];

export const layer = lazy(() => createForge({ scale: 2.1, turned: true })
  .joint('body')
  .add('body', (kit) => {
    kit.loft([[1, 0], [0.55, 0.75], [0, 1], [-0.55, 0.75], [-1, 0], [-0.5, -0.8], [0.5, -0.8]], [
      [-1.75, 0.5, 0.1, 0, 0.02], [-1.2, 0.74, 0.32, 0, 0.05], [0, 0.8, 0.5, 0, 0.08], [1.3, 0.5, 0.36, 0, 0.06], [2.1, 0.2, 0.16, 0, 0.02],
    ], [P.plum, P.night, P.night, P.plum, P.night, P.iron, P.night], { smooth: 3 });
    // Mouth with a hot throat, and an eye above each corner.
    kit.at({ move: [0, -0.02, -1.72] }, () => kit.box(0.84, 0.12, 0.16, P.coal, 0.1));
    kit.at({ move: [0, -0.02, -1.78] }, () => kit.box(0.7, 0.035, 0.08, P.vent, 0.1));
    kit.bothSides(() => {
      const wing = kit.blade([
        { edge: [0.45, 0.1, -1.35], chord: 2.7, thick: 0.24 }, { edge: [1.7, 0.12, -0.75], chord: 1.9, thick: 0.15 },
        { edge: [2.8, -0.36, 0.25], chord: 1.05, thick: 0.08 }, { edge: [3.5, -1.05, 1.5], chord: 0.3, thick: 0.02 },
      ], (c, s) => (c < 0.1 ? P.bone : s > 0.72 ? P.crimson : c > 0.86 ? P.iron : P.night), { steps: 4 });
      kit.panel(wing, [[0.12, 0.2], [0.42, 0.22], [0.42, 0.7], [0.12, 0.62]], 0.05, P.plum, { edge: P.ash });
      kit.panel(wing, [[0.46, 0.22], [0.64, 0.24], [0.64, 0.72], [0.46, 0.7]], 0.04, P.plum, { edge: P.ash });
      // Horn, curling forward.
      kit.loft(HEX, [[-2.5, 0.02, 0.02, 0.42, -0.14], [-2.15, 0.07, 0.07, 0.56, -0.1], [-1.7, 0.12, 0.1, 0.62, 0], [-1.2, 0.14, 0.12, 0.58, 0.06]], [P.bone], { smooth: 3 });
      kit.at({ move: [0.66, 0.2, -1.36], turn: [0.3, -0.5, -0.4] }, () => kit.box(0.3, 0.08, 0.16, P.eye, 0.14));
      gills(kit, { move: [0.42, 0.48, 0.55], turn: [0, 0, -0.35] }, 0.3, 0.8, 6);
      nozzle(kit, [0.5, 0.1, 1.8], 0.26, 0.32);
      // Racks: each mine hangs from a claw.
      for (const [x, y, z] of RACKS) {
        kit.at({ move: [x, y + 0.16, z] }, () => kit.box(0.14, 0.34, 0.5, P.iron, 0.12));
        kit.at({ move: [x, y - 0.14, z] }, () => {
          spun(kit, [[-0.24, 0, P.coal], [-0.18, 0.15, P.night], [-0.04, 0.235, P.plum], [-0.035, 0.24, P.eye], [0.035, 0.24, P.eye], [0.04, 0.235, P.plum], [0.18, 0.15, P.night], [0.24, 0, P.coal]], { segments: 12 });
        });
      }
    });
    // Barbed tail.
    kit.loft(HEX, [[1.9, 0.16, 0.13, 0, 0.02], [2.8, 0.08, 0.07, 0, 0.12], [3.9, 0.03, 0.03, 0, 0.34]], [P.iron, P.plum, P.iron, P.plum, P.iron, P.plum], { smooth: 4 });
    kit.bothSides(() => kit.blade([{ edge: [0.02, 0.28, 3.3], chord: 0.7, thick: 0.04 }, { edge: [0.5, 0.42, 4.1], chord: 0.2, thick: 0.01 }], () => P.crimson));
    // Bay that the mines leave through.
    kit.at({ move: [0, -0.34, 0.1] }, () => kit.box(0.8, 0.1, 1.5, P.iron, 0.1));
    for (const z of [-0.4, 0.1, 0.6]) kit.at({ move: [0, -0.4, z] }, () => kit.box(0.5, 0.05, 0.22, P.hot, 0.1));
  })
  .add('body', (kit) => {
    kit.decal(MARK.CREST, { origin: [-0.36, 0, -0.8], u: [0.72, 0, 0], v: [0, 0, 0.85] }, () => {
      kit.plate([[-0.34, 0.46, -1.1], [0.34, 0.46, -1.1], [0.46, 0.58, 0], [0, 0.56, 0.7], [-0.46, 0.58, 0]], 0.08, 0.14, P.crimson, P.night, P.bone);
    });
  }, { shed: 0.5 })
  .build());
