/** Mid-boss: a toothed crossbeam with a weapon pod on each end and an armoured core. */
import * as THREE from 'three';
import { GLOW, INK, ball, barrel, block, chargeOrb, glow, hoop, hull, lazy, plate, sculpt, slab, spike } from '../kit.js';

const geometry = lazy(() => {
  const s = sculpt()
    // Core housing and spine.
    .add(slab([[-2.4, -1.9], [2.4, -1.9], [3.3, 0], [2.2, 2.3], [-2.2, 2.3], [-3.3, 0]], 5.5, 0.4), INK.hull, { at: [0, 0, -1.2] })
    .add(plate([[-1, 3], [1, 3], [1.9, -5], [-1.9, -5]], 0.6, 0.15), INK.red, { at: [0, 2.9, -0.8] })
    .add(slab([[-0.3, 0], [0.3, 0], [0.12, 3.4], [-0.12, 3.4]], 3, 0.08), INK.plate, { at: [0, 3, -3.2], rot: [-0.25, 0, 0] })
    // Crossbeam with teeth.
    .both(block(6.4, 1.3, 1.9), INK.plate, { at: [5, -0.4, -0.3], rot: [0, 0, -0.05] })
    .both(block(5.8, 0.4, 2.2), INK.red, { at: [4.9, 0.42, -0.3], rot: [0, 0, -0.05] })
    // Tail booms.
    .both(barrel(0.7, 0.45, 7, 7), INK.hull, { at: [4.2, 0.2, -4.6] })
    .both(slab([[-0.2, -0.6], [0.7, -0.6], [1.3, 3], [0.6, 3]], 1.8, 0.08), INK.red, { at: [4.1, 0.6, -7.2] })
    .add(hoop(2.75, 0.34, 10, 6), INK.steel, { at: [0, 0.2, 2] });
  for (let i = 0; i < 5; i++) s.both(spike(0.42, 2.3 + (i % 2) * 0.8, 5), INK.bone, { at: [2.9 + i * 1.05, -1.2, 1.2], rot: [0.5, 0, 0] });
  return {
    body: s.done(),
    engines: sculpt({ shade: false })
      .both(barrel(0.4, 0.55, 0.3, 8), GLOW.orange, { at: [4.2, 0.2, -8.2] })
      .both(block(0.9, 0.22, 0.2, 0.05), GLOW.red, { at: [1.6, 1.75, 1.95] })
      .done(),
    pod: sculpt()
      .add(slab([[-1.5, -1.5], [1.5, -1.5], [2.1, 0], [1.5, 1.5], [-1.5, 1.5], [-2.1, 0]], 3.2, 0.3), INK.hull, { at: [0, 0, -1.4] })
      .add(slab([[-1.2, 1.4], [1.2, 1.4], [0.8, 2.3], [-0.8, 2.3]], 2.6, 0.12), INK.orange, { at: [0, 0, -1.4] })
      .add(barrel(1.35, 1.6, 0.9, 10), INK.steel, { at: [0, 0, 0.5] })
      .both(barrel(0.24, 0.3, 2.2, 7), INK.dark, { at: [1.5, -0.9, 1.4] })
      .done(),
    podLight: sculpt({ shade: false }).add(ball(1.05, 1), GLOW.magenta, { at: [0, 0, 0.75], scale: [1, 1, 0.6] }).done(),
    wreck: sculpt()
      .add(slab([[-1.2, -1.2], [0.6, -1.5], [1.4, -0.2], [0.3, 0.5], [0.8, 1.2], [-1, 0.9], [-1.6, 0]], 2.2, 0.2), INK.dark, { at: [0, 0, -1.6] })
      .add(block(0.3, 2.2, 0.3), INK.steel, { at: [0.5, 0.6, -0.8], rot: [0.5, 0, 0.6] })
      .done(),
    wreckLight: sculpt({ shade: false }).add(ball(0.6, 0), GLOW.ember, { at: [0, -0.3, -0.5] }).done(),
    door: sculpt()
      .add(slab([[0.05, -2.3], [1.6, -2], [2.5, 0], [1.6, 2], [0.05, 2.3]], 0.5, 0.12), INK.plate)
      .add(block(0.5, 1.4, 0.3), INK.red, { at: [1.3, 0, 0.4] })
      .done(),
    core: sculpt({ shade: false }).add(ball(1.9, 1), GLOW.magenta).add(ball(0.75, 1), GLOW.rose, { at: [0, 0, 1.4] }).done(),
  };
});

export function createHarrow() {
  const g = geometry();
  const object = new THREE.Group();
  object.add(hull(g.body), glow(g.engines));
  const parts = {};
  const weak = {};
  for (const [name, x] of [['podLeft', -8.4], ['podRight', 8.4]]) {
    const intact = new THREE.Group();
    const wreck = new THREE.Group();
    intact.position.set(x, -0.6, 1.4);
    wreck.position.copy(intact.position);
    intact.add(hull(g.pod), glow(g.podLight));
    wreck.add(hull(g.wreck), glow(g.wreckLight));
    const charge = chargeOrb([x, -0.6, 3.6]);
    object.add(intact, wreck, charge);
    weak[name] = { intact, wreck, charge };
  }
  const core = new THREE.Group();
  core.position.set(0, 0.2, 0.9);
  core.add(glow(g.core));
  const charge = chargeOrb([0, 0.2, 4.4]);
  const doorRight = hull(g.door);
  const doorLeft = hull(g.door);
  doorLeft.rotation.z = Math.PI;
  for (const door of [doorLeft, doorRight]) door.position.set(0, 0.2, 3.5);
  object.add(core, charge, doorLeft, doorRight);
  weak.core = { intact: core, wreck: null, charge };
  Object.assign(parts, { doorLeft, doorRight });
  parts.core = core;
  return { object, parts, weak };
}
