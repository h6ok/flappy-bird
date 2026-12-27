/** Old signal hoop: a stone and copper ring with lamps that show the way through. */
import { createForge, lazy, slab } from '../forge.js';
import { PAINT as P } from '../paint.js';
import { around } from '../shapes.js';

export const hoop = lazy(() => createForge({ scale: 2 })
  .joint('body')
  .add('body', (kit) => {
    around(8, (a) => kit.at({ turn: [0, 0, a] }, () => {
      slab(kit, [[-0.98, 2.36], [0.98, 2.36], [1.16, 2.8], [-1.16, 2.8]], 0.62, P.masonry, { edge: P.chalk, inset: 0.06 });
      kit.at({ move: [0, 2.33, 0] }, () => kit.box(1.5, 0.1, 0.74, P.safe, 0.1));
      for (const z of [-0.33, 0.33]) kit.at({ move: [0, 2.6, z] }, () => kit.box(1.1, 0.1, 0.06, P.safe, 0.1));
      kit.at({ turn: [0, 0, Math.PI / 8] }, () => {
        slab(kit, [[-0.2, 2.42], [0.2, 2.42], [0.3, 3.0], [0, 3.24], [-0.3, 3.0]], 0.78, P.copper, { inset: 0.14 });
      });
    }));
  })
  .build());
