/** Rammer: a long lance on an oversized burner, held by three fins. */
import { MARK } from '../markings.js';
import { HEX, createForge, lazy } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, bolts } from '../shapes.js';

/** Four-edged spear head. */
const SPEAR = [[1, 0], [0.24, 0.24], [0, 1], [-0.24, 0.24], [-1, 0], [-0.24, -0.24], [0, -1], [0.24, -0.24]];

export const interceptor = lazy(() => createForge({ scale: 1.35, turned: true })
  .joint('body')
  .add('body', (kit) => {
    kit.loft(SPEAR, [[-5.6, 0.015, 0.015], [-4.6, 0.2, 0.2], [-3.2, 0.36, 0.36], [-1.9, 0.5, 0.5]], [P.bone], { round: 0.06, smooth: 2 });
    // Glowing collar where the lance heats up, then the armoured shaft.
    kit.lathe([[-2.5, 0.2, P.hot], [-2.1, 0.42, P.hot], [-1.9, 0.5, P.iron], [-1.75, 0.66, P.iron], [-1.6, 0.68, P.crimson], [-0.7, 0.8, P.crimson], [-0.62, 0.74, P.coal], [-0.5, 0.86, P.night], [0.9, 0.9, P.night], [1.8, 0.78, P.plum], [2.2, 0.82, P.iron]], { segments: 18 });
    bolts(kit, 12, 0.6, -1.72, 0.04);
    // Burner: a flared bell with a bright throat.
    kit.lathe([[2.1, 0.86, P.iron], [2.35, 1.02, P.steel], [3.0, 0.92, P.iron], [3.0, 0.8, P.coal]], { segments: 22 });
    kit.lathe([[3.0, 0.8, P.coal], [2.4, 0.72, P.vent]], { segments: 22 });
    kit.lathe([[2.4, 0.72, P.vent], [2.4, 0, P.eye]], { segments: 22 });
    around(3, (a) => {
      kit.at({ turn: [0, 0, a + Math.PI / 2] }, () => {
        const fin = kit.blade([
          { edge: [0.6, 0, -0.7], chord: 3, thick: 0.13 }, { edge: [2.2, 0, 1.1], chord: 1.9, thick: 0.08 }, { edge: [3.2, 0, 3.0], chord: 0.75, thick: 0.02 },
        ], (c, s) => (c < 0.1 ? P.bone : s > 0.66 ? P.crimson : c > 0.86 ? P.iron : P.night));
        for (const side of [1, -1]) kit.panel(fin, [[0.12, 0.24], [0.5, 0.24], [0.5, 0.74], [0.12, 0.74]], 0.05, P.plum, { side, edge: P.ash });
        // Booster at the root of every fin.
        kit.loft(HEX, [[0.2, 0.05, 0.05, 1.2, 0], [0.7, 0.24, 0.24, 1.2, 0], [2.4, 0.22, 0.22, 1.2, 0]], [P.ash, P.plum, P.ash, P.plum, P.night, P.night], { smooth: 2, back: P.eye });
      });
      kit.at({ turn: [0, 0, a + 1.05] }, () => {
        kit.at({ move: [0, 0.88, 0.5] }, () => kit.box(0.16, 0.08, 1.1, P.slit, 0.1));
        for (const x of [-0.17, 0.17]) kit.at({ move: [x, 0.87, 0.5] }, () => kit.box(0.1, 0.14, 1.4, P.iron, 0.1));
      });
    });
  })
  .add('body', (kit) => {
    around(3, (a) => kit.at({ turn: [0, 0, a + 1.05] }, () => {
      kit.decal(MARK.TALLY, { origin: [-0.3, 0, -1.3], u: [0.6, 0, 0], v: [0, 0, 0.6] }, () => {
        kit.plate([[-0.42, 0.72, -1.5], [0.42, 0.72, -1.5], [0.44, 0.84, -0.5], [0, 0.88, -0.25], [-0.44, 0.84, -0.5]], 0.08, 0.14, P.crimson, P.night, P.bone);
      });
    }));
  }, { shed: 0.45 })
  .build());
