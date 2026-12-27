/** Heavy assault craft: twin ducted fans, slab armour and a chin battery. */
import { MARK } from '../markings.js';
import { HEX, barrel, createForge, lazy } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, gills, nozzle } from '../shapes.js';

const DUCT = [2.75, 0, 0.1];

function fan(kit) {
  around(7, (a) => kit.at({ turn: [0, 0, a] }, () => {
    kit.quad([-0.06, 0.16, -0.06, 0.4], [0.08, 0.16, 0.06], [0.2, 0.84, 0.03], [-0.14, 0.84, -0.03, 0.8], P.steel, [0, 0.5, 1]);
    kit.quad([-0.06, 0.16, -0.06, 0.4], [0.08, 0.16, 0.06], [0.2, 0.84, 0.03], [-0.14, 0.84, -0.03, 0.8], P.iron, [0, 0.5, -1]);
  }));
  kit.lathe([[-0.34, 0, P.crimson], [-0.24, 0.12, P.crimson], [-0.05, 0.2, P.bone], [0.12, 0.2, P.iron], [0.12, 0, P.iron]], { segments: 14 });
}

export const gunship = lazy(() => createForge({ scale: 2, turned: true })
  .joint('body')
  .add('body', (kit) => {
    kit.loft(HEX, [[-2.0, 0.42, 0.26, 0, -0.06], [-1.5, 0.78, 0.5, 0, 0], [-0.5, 1.02, 0.66, 0, 0.04], [0.9, 1.0, 0.66, 0, 0.06], [1.75, 0.78, 0.46, 0, 0.06]], [P.plum, P.night, P.plum, P.night, P.night, P.night], { smooth: 2, round: 0.1 });
    // Face: a deep brow over two angled slits.
    kit.bothSides(() => {
      kit.at({ move: [0.36, 0.13, -1.82], turn: [0.2, -0.5, 0.24] }, () => {
        kit.box(0.6, 0.2, 0.2, P.coal, 0.12);
        kit.at({ move: [0, 0, -0.09] }, () => kit.box(0.44, 0.085, 0.08, P.eye, 0.12));
      });
      // Pylon, duct and stators.
      kit.blade([{ edge: [0.7, 0.2, -0.75], chord: 1.7, thick: 0.2 }, { edge: [2.1, 0.05, -0.45], chord: 1.1, thick: 0.13 }], (c) => (c < 0.12 ? P.bone : c > 0.8 ? P.iron : P.plum));
      kit.at({ move: DUCT }, () => {
        kit.lathe([[-0.52, 0.92, P.bone], [-0.56, 1.0, P.bone], [-0.46, 1.1, P.crimson], [-0.2, 1.16, P.crimson], [-0.16, 1.1, P.coal], [-0.08, 1.16, P.night], [0.36, 1.08, P.night], [0.6, 0.96, P.iron], [0.6, 0.88, P.coal]], { segments: 28 });
        kit.lathe([[-0.52, 0.92, P.bone], [-0.4, 0.88, P.coal], [0.6, 0.88, P.coal]], { segments: 28, hollow: true });
        around(5, (a) => kit.rod([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.32], [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.32], 0.045, P.iron, 0.045, 5));
        around(3, (a) => kit.at({ turn: [0, 0, a - 1.05] }, () => kit.at({ move: [1.17, 0, 0.12] }, () => kit.box(0.06, 0.34, 0.12, P.slit, 0.1))));
      });
      // Rocket box on the shoulder, tail fins, engines.
      kit.at({ move: [0.72, 0.72, 0.1], turn: [0, 0, -0.32] }, () => {
        kit.box(0.5, 0.3, 1.1, P.iron, 0.1);
        for (const x of [-0.13, 0.13]) kit.at({ move: [x, 0, -0.56] }, () => kit.lathe([[-0.02, 0, P.hot], [-0.02, 0.06, P.hot], [-0.04, 0.1, P.steel], [0.04, 0.11, P.steel]], { segments: 8 }));
      });
      kit.at({ move: [0.6, 0.45, 1.0], turn: [0, 0, Math.PI / 2 - 0.42] }, () => {
        kit.blade([{ edge: [0, 0, 0], chord: 0.95, thick: 0.07 }, { edge: [1.15, 0, 0.75], chord: 0.5, thick: 0.025 }], (c, s) => (c < 0.14 ? P.bone : s > 0.6 ? P.night : P.crimson));
      });
      nozzle(kit, [0.62, 0.05, 1.85], 0.32, 0.42);
      kit.rod([0.95, -0.42, -1.1], [0.95, -0.42, 1.2], 0.06, P.iron, 0.06, 6);
      gills(kit, { move: [0.42, 0.66, 1.15], turn: [0, 0, -0.1] }, 0.42, 0.7, 5);
    });
    // Chin battery.
    kit.loft(HEX, [[-1.35, 0.42, 0.2, 0, -0.8], [-0.9, 0.62, 0.3, 0, -0.76], [0.1, 0.5, 0.24, 0, -0.68]], [P.iron], { smooth: 2 });
    kit.bothSides(() => barrel(kit, [0.42, -0.82, -1.1], -2.25, 0.095, P.steel, P.crimson, P.hot));
    barrel(kit, [0, -0.86, -1.2], -2.45, 0.14, P.steel, P.crimson, P.hot);
  })
  .joint('fanLeft', { move: [DUCT[0], 0, DUCT[2] - 0.05] })
  .add('fanLeft', fan)
  .joint('fanRight', { move: [-DUCT[0], 0, DUCT[2] - 0.05] })
  .add('fanRight', fan)
  .add('body', (kit) => {
    kit.decal(MARK.CREST, { origin: [-0.42, 0, -0.75], u: [0.84, 0, 0], v: [0, 0, 0.95] }, () => {
      kit.plate([[-0.34, 0.56, -1.72], [0.34, 0.56, -1.72], [0.62, 0.74, -0.7], [0.5, 0.76, 0.7], [-0.5, 0.76, 0.7], [-0.62, 0.74, -0.7]], 0.09, 0.12, P.crimson, P.night, P.bone, 0.06);
    });
  }, { shed: 0.6 })
  .add('body', (kit) => {
    // Skirt armour.
    kit.bothSides(() => kit.at({ move: [0.98, -0.1, 0.1], turn: [0, 0, -Math.PI / 2 - 0.35] }, () => {
      kit.decal(MARK.HAZARD, { origin: [-0.2, 0, 0.1], u: [0.7, 0, 0], v: [0, 0, 0.7] }, () => {
        kit.plate([[-0.22, 0, -1.1], [0.3, 0, -0.9], [0.4, 0, 1.1], [-0.22, 0, 1.2]], 0.07, 0.1, P.plum, P.night, P.ash);
      });
    }));
  }, { shed: 0.35 })
  .build());
