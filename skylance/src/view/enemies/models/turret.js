/** Emplacement on a stepped sea mount; the head tracks the ship. Origin is 1.6 m above the water. */
import { createRng } from '../../../core/math.js';
import { MARK } from '../markings.js';
import { CHINE, barrel, createForge, lazy, spun } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around, crag, gills } from '../shapes.js';

export const turret = lazy(() => createForge({ scale: 1.5, turned: true })
  .joint('body')
  .add('body', (kit) => {
    const rng = createRng(12);
    // Rock at the waterline, two courses of wall, a copper turntable.
    crag(kit, [[-2.4, 2.5], [-1.3, 2.35], [-0.95, 2.05], [-0.85, 1.5]], P.rock, rng, { rough: 0.12 });
    spun(kit, [[-1.1, 1.9, P.masonry], [-0.36, 1.68, P.masonry], [-0.32, 1.8, P.chalk], [-0.14, 1.8, P.chalk], [-0.12, 1.25, P.masonry], [0.3, 1.1, P.masonry]], { segments: 10 });
    spun(kit, [[0.24, 1.2, P.copper], [0.44, 1.2, P.copper], [0.48, 1.0, P.iron], [0.6, 0.7, P.iron], [0.6, 0, P.iron]], { segments: 20 });
    around(5, (a) => kit.at({ turn: [0, a, 0] }, () => {
      // Buttress with a copper cap and a lamp in its niche.
      kit.at({ move: [0, -0.55, 1.78], turn: [-0.16, 0, 0] }, () => kit.box(0.5, 1.25, 0.6, P.chalk, 0.16));
      kit.at({ move: [0, 0.03, 1.62] }, () => kit.box(0.6, 0.16, 0.66, P.copper, 0.12));
      kit.at({ move: [0, -0.42, 2.08], turn: [-0.16, 0, 0] }, () => kit.box(0.14, 0.4, 0.06, P.slit, 0.1));
    }));
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      kit.at({ move: [Math.sin(a) * 2.12, -1.0 + rng() * 0.12, Math.cos(a) * 2.12], turn: [rng() - 0.5, 0, rng() - 0.5] }, () => spun(kit, [[0, 0.13, P.shell], [0.12, 0.06, P.shell], [0.1, 0, P.coal]], { segments: 6 }));
    }
  })
  .joint('head', { move: [0, 1.0, 0] })
  .add('head', (kit) => {
    kit.loft(CHINE, [[-1.05, 0.62, 0.3, 0, 0.05], [-0.7, 0.86, 0.5, 0, 0.06], [0.5, 0.9, 0.56, 0, 0.1], [1.2, 0.6, 0.4, 0, 0.08]], [P.plum, P.night, P.night, P.plum, P.night, P.night], { smooth: 2 });
    // Hooded eye between the barrels.
    kit.at({ move: [0, 0.14, -1.02], turn: [0.25, 0, 0] }, () => kit.box(0.86, 0.26, 0.22, P.coal, 0.12));
    kit.at({ move: [0, 0.14, -1.13], turn: [0.25, 0, 0] }, () => kit.box(0.66, 0.1, 0.08, P.eye, 0.12));
    kit.bothSides(() => {
      // Cannon in a sliding cradle.
      kit.at({ move: [0.98, 0, -0.1] }, () => kit.box(0.42, 0.56, 1.3, P.iron, 0.12));
      barrel(kit, [0.98, 0, -0.6], -2.7, 0.17, P.steel, P.crimson, P.hot);
      for (const y of [0.2, -0.2]) kit.rod([0.98, y, -0.5], [0.98, y, -1.3], 0.045, P.steel, 0.045, 6);
      gills(kit, { move: [0.42, 0.6, 0.7], turn: [0, 0, -0.3] }, 0.34, 0.6, 4);
      kit.rod([0.3, 0.55, 0.95], [0.42, 1.7, 1.3], 0.02, P.steel, 0.008, 5);
    });
  })
  .add('head', (kit) => {
    kit.bothSides(() => {
      kit.at({ move: [1.3, 0.06, -0.12], turn: [0, 0, -Math.PI / 2 + 0.12] }, () => {
        kit.decal(MARK.HAZARD, { origin: [-0.5, 0, -0.75], u: [0.95, 0, 0], v: [0, 0, 0.95] }, () => {
          kit.plate([[-0.62, 0, -0.95], [0.55, 0, -0.75], [0.6, 0, 0.7], [-0.5, 0, 0.95]], 0.08, 0.12, P.crimson, P.night, P.bone);
        });
      });
    });
    kit.decal(MARK.CREST, { origin: [-0.32, 0, -0.5], u: [0.64, 0, 0], v: [0, 0, 0.7] }, () => {
      kit.plate([[-0.5, 0.66, -0.75], [0.5, 0.66, -0.75], [0.62, 0.72, 0.5], [0, 0.72, 0.85], [-0.62, 0.72, 0.5]], 0.09, 0.14, P.crimson, P.night, P.bone);
    });
  }, { shed: 0.5 })
  .build());
