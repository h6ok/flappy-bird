/** Catamaran raider that runs ahead (bow to -Z) and fires over its stern. */
import { MARK } from '../markings.js';
import { CHINE, HEX, barrel, createForge, lazy, slab } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { gills, nozzle } from '../shapes.js';

export const skiff = lazy(() => createForge({ scale: 1.45 })
  .joint('body')
  .add('body', (kit) => {
    kit.bothSides(() => {
      // Wave-piercing hull with a crimson sheer line.
      kit.loft(CHINE, [[-3.1, 0.02, 0.1, 1.28, -0.14], [-2, 0.24, 0.32, 1.28, -0.24], [-0.4, 0.42, 0.42, 1.28, -0.26], [1.5, 0.4, 0.4, 1.28, -0.24]], [P.plum, P.night, P.night, P.plum, P.blood, P.blood], { back: P.coal });
      kit.plate([[1.2, 0.08, -2.4], [1.36, 0.08, -2.4], [1.6, 0.2, -0.4], [1.58, 0.2, 1.4], [0.98, 0.2, 1.4], [0.96, 0.2, -0.4]], 0.05, 0.12, P.crimson, P.night, P.bone);
      nozzle(kit, [1.28, -0.2, 1.5], 0.26, 0.28);
      kit.at({ move: [1.72, -0.06, 0.4] }, () => kit.box(0.05, 0.08, 1.1, P.slit, 0.1));
      // Struts to the bridge deck.
      for (const z of [-0.8, 0.7]) kit.at({ move: [0.86, 0.16, z], turn: [0, 0, -0.35] }, () => kit.box(0.7, 0.16, 0.34, P.iron, 0.14));
      gills(kit, { move: [0.62, 0.44, 0.25] }, 0.3, 0.7, 5);
      kit.rod([0.52, 0.5, -1.2], [0.52, 1.75, -0.95], 0.02, P.steel, 0.008, 5);
    });
    kit.plate([[-0.5, 0.3, -1.7], [0.5, 0.3, -1.7], [1.05, 0.3, -0.7], [1.05, 0.3, 1.1], [-1.05, 0.3, 1.1], [-1.05, 0.3, -0.7]], 0.12, 0.08, P.plum, P.night, P.ash);
    kit.loft(HEX, [[-1.5, 0.24, 0.1, 0, 0.5], [-0.9, 0.44, 0.34, 0, 0.62], [0.1, 0.42, 0.38, 0, 0.64], [0.4, 0.3, 0.24, 0, 0.6]], [P.plum, P.ash, P.plum, P.night, P.night, P.night], { smooth: 2 });
    kit.at({ move: [0, 0.7, -1.15], turn: [0.7, 0, 0] }, () => kit.box(0.56, 0.05, 0.2, P.slit, 0.1));
    // Sail-like fin with the crest on both sides.
    for (const side of [1, -1]) {
      kit.at({ move: [side * 0.02, 0, 0], turn: [0, (side * Math.PI) / 2, 0] }, () => {
        kit.decal(MARK.CREST, { origin: [side > 0 ? -0.27 : -0.43, 0, -2.0], u: [0.7, 0, 0], v: [0, 0, 0.85] }, () => {
          slab(kit, [[0.3, 0.8], [0.38, 2.5], [0.05, 2.38], [-1, 0.8]].map(([x, y]) => [x * -side, y]), 0.07, P.crimson, { edge: P.bone });
        });
      });
    }
  })
  .joint('gun', { move: [0, 0.96, 0.66] })
  .add('gun', (kit) => {
    kit.loft(HEX, [[-0.4, 0.4, 0.22, 0, 0], [0, 0.5, 0.3, 0, 0], [0.35, 0.44, 0.24, 0, 0]], [P.ash, P.plum, P.ash, P.night, P.night, P.night], { smooth: 1 });
    slab(kit, [[-0.82, -0.3], [0.82, -0.3], [0.7, 0.42], [0.3, 0.6], [-0.3, 0.6], [-0.7, 0.42]], 0.1, P.crimson, { edge: P.bone });
    kit.at({ move: [0, 0.24, 0.1] }, () => kit.box(0.5, 0.09, 0.12, P.eye, 0.12));
    kit.bothSides(() => barrel(kit, [0.43, 0.08, 0], 1.35, 0.1, P.steel, P.iron, P.hot));
  })
  .build());
