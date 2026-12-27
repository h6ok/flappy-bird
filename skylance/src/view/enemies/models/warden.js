/**
 * The boss: a drowned lighthouse that learned to fly. A weathered tower on a
 * reef of stone, a burning lantern on top, one eye that is its heart and two
 * crane arms with gun batteries.
 */
import * as THREE from 'three';
import { GLOW, INK, ball, barrel, block, chargeOrb, glow, hoop, hull, lazy, plate, sculpt, slab, turned } from '../kit.js';
import { createRng } from '../../../core/math.js';

const PETALS = 6;
const TAU = Math.PI * 2;

const tower = () => {
  const rng = createRng(4);
  const s = sculpt()
    // Reef it was torn from.
    .add(turned([[0, -15], [1.5, -13.5], [3.4, -10.5], [6.6, -8], [8.4, -6.2], [7.8, -5], [0, -4.6]], 9), INK.stone)
    // Tower and its copper bands.
    .add(turned([[6.6, -5], [6, -4.2], [5.6, 0], [5, 4.6], [6.6, 5.4], [6.7, 6], [0, 6.05]], 10), INK.stoneLight)
    .add(turned([[6.35, -4.4], [6.55, -4], [6.45, -3.3], [6.05, -3]], 10), INK.verdigris)
    .add(turned([[5.35, 3], [5.6, 3.2], [5.5, 4], [5.15, 4.2]], 10), INK.verdigris)
    // Shoulder yoke.
    .add(block(15, 2.4, 3), INK.stone, { at: [0, 0.6, -1.5] })
    .both(barrel(1.7, 1.7, 3.6, 10), INK.copper, { at: [6.9, 0.6, -1.4] })
    // Brow over the eye.
    .add(slab([[-4.4, 0], [4.4, 0], [3.2, 1.6], [0, 2.3], [-3.2, 1.6]], 2, 0.2), INK.stone, { at: [0, 3, 5.2], rot: [0.28, 0, 0] })
    .add(barrel(3.75, 4.3, 2.2, 12), INK.stone, { at: [0, 0, 5] })
    .add(hoop(3.55, 0.42, 12, 6), INK.copper, { at: [0, 0, 6.1] })
    .both(slab([[0, -0.7], [2.2, -1.6], [2.6, -3.4], [0, -2.6]], 1.4, 0.16), INK.stone, { at: [1.2, -2.3, 5] });
  // Buttresses around the foot and hanging stone below.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    s.add(block(1.2, 4.6, 2.2), INK.stone, { at: [Math.sin(a) * 6.5, -4.6, Math.cos(a) * 6.5], rot: [0, a, 0] });
    s.add(new THREE.ConeGeometry(0.9 + rng() * 0.9, 4 + rng() * 4, 5), INK.stone, {
      at: [Math.sin(a) * 5.6, -9 - rng() * 2, Math.cos(a) * 5.6], rot: [Math.PI, a, 0],
    });
  }
  // Growth from its years under water.
  for (let i = 0; i < 34; i++) {
    const a = rng() * TAU;
    const r = 7.4 + rng() * 1.1;
    s.add(ball(0.3 + rng() * 0.6, 0), i % 3 ? INK.verdigris : INK.bone, { at: [Math.sin(a) * r, -6.8 + rng() * 2.2, Math.cos(a) * r], scale: [1, 0.7, 1] });
  }
  // Gallery rail.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    s.add(block(0.22, 1.3, 0.22, 0.04), INK.copper, { at: [Math.sin(a) * 6.2, 6.6, Math.cos(a) * 6.2] });
  }
  s.add(hoop(6.2, 0.14, 12, 5), INK.copper, { at: [0, 7.2, 0], rot: [Math.PI / 2, 0, Math.PI / 12] });
  return s.done();
};

const windows = () => {
  const s = sculpt({ shade: false });
  for (const [x, y] of [[4, 1.8], [4.3, -0.6], [3.9, -3], [2.4, 4.9], [0.8, 4.95]]) {
    s.both(block(0.42, 0.95, 0.3, 0.06), GLOW.red, { at: [x, y, Math.sqrt(Math.max(0, 5.75 ** 2 - x * x))], rot: [0, x / 6, 0] });
  }
  // Running lights that draw the outline at dusk: foot, gallery and the rim of the eye.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    s.add(block(1.1, 0.2, 0.16, 0.04), GLOW.red, { at: [Math.sin(a) * 6.55, 5.72, Math.cos(a) * 6.55], rot: [0, a, 0] });
    s.add(block(0.7, 0.22, 0.2, 0.04), GLOW.red, { at: [Math.sin(a) * 8.15, -5.7, Math.cos(a) * 8.15], rot: [0, a, 0] });
  }
  s.add(hoop(3.95, 0.09, 24, 4), GLOW.red, { at: [0, 0, 6.15] });
  return s.done();
};

const geometry = lazy(() => {
  const cage = sculpt()
    .add(turned([[4.1, 5.9], [4.1, 6.4], [3.1, 6.7], [0, 6.7]], 10), INK.copper)
    .add(turned([[3.9, 10.9], [4.2, 11.2], [2.9, 12.8], [0.9, 13.9], [0.5, 14.6], [0, 17.4]], 10), INK.verdigris);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    cage.add(block(0.34, 4.6, 0.5), INK.copper, { at: [Math.sin(a) * 3.35, 8.8, Math.cos(a) * 3.35], rot: [0, a, 0] });
  }
  const broken = sculpt()
    .add(turned([[4.1, 5.9], [4.1, 6.4], [3.1, 6.7], [0, 6.7]], 10), INK.dark)
    .add(turned([[3.9, 0], [4.2, 0.3], [2.9, 1.9], [0.9, 3]], 7), INK.dark, { at: [1.3, 7.2, -1], rot: [0.3, 0, -0.5], scale: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    const height = [1.2, 3, 0.8, 2.2, 1.4, 3.4][i];
    broken.add(block(0.34, height, 0.5), INK.dark, { at: [Math.sin(a) * 3.35, 6.6 + height / 2, Math.cos(a) * 3.35], rot: [0.12, a, 0.1] });
  }

  const arm = sculpt();
  for (const [y, z] of [[1.1, 0.8], [1.1, -0.8], [-0.9, 0]]) arm.add(block(5.4, 0.5, 0.5), INK.steel, { at: [9.4, y * 0.8 - 0.1, z - 1.2], rot: [0, 0, -0.1] });
  for (let i = 0; i < 4; i++) arm.add(block(0.3, 2.4, 0.3), INK.steel, { at: [7.7 + i * 1.2, 0, -0.8], rot: [0, 0, i % 2 ? 0.62 : -0.62] });

  const battery = sculpt()
    .add(slab([[-2.2, -2], [2.2, -2], [2.8, 0], [2.2, 2], [-2.2, 2], [-2.8, 0]], 4, 0.35), INK.stone, { at: [0, 0, -1.2] })
    .add(plate([[-1.7, 1.9], [1.7, 1.9], [2.1, -2.4], [-2.1, -2.4]], 0.5, 0.14), INK.red, { at: [0, 2.5, -1] })
    .add(block(4.6, 0.5, 3.2), INK.verdigris, { at: [0, -2.4, -1.2] })
    .add(barrel(1.7, 2, 1, 10), INK.copper, { at: [0, 0, 1.2] });
  for (const [x, y] of [[-1.9, 1.35], [1.9, 1.35], [0, -1.75]]) {
    battery.add(barrel(0.36, 0.42, 3.6, 8), INK.steel, { at: [x, y, 2.4] }).add(barrel(0.52, 0.52, 0.7, 8), INK.red, { at: [x, y, 4] });
  }

  const petal = sculpt()
    .add(slab([[-0.2, 0.05], [0.2, 0.05], [1.85, 3.25], [-1.85, 3.25]], 0.3, 0.06), INK.stoneLight)
    .add(slab([[-0.5, 1.9], [0.5, 1.9], [0.9, 2.9], [-0.9, 2.9]], 0.2, 0.05), INK.copper, { at: [0, 0, 0.26] });

  const lens = sculpt({ shade: false }).add(turned([[0, -1.7], [1.5, -1.5], [2.1, 0], [1.5, 1.5], [0, 1.7]], 8), GLOW.magenta);
  for (const y of [-1.1, 0, 1.1]) lens.add(hoop(2.25 - Math.abs(y) * 0.4, 0.13, 8, 4), GLOW.rose, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });

  return {
    tower: tower(),
    windows: windows(),
    cage: cage.done(),
    broken: broken.done(),
    lens: lens.done(),
    shutter: sculpt().add(block(3.35, 4.1, 0.24), INK.stoneLight).add(block(0.4, 3.2, 0.2), INK.copper, { at: [0, 0, 0.18] }).done(),
    arm: arm.done(),
    battery: battery.done(),
    batteryLight: sculpt({ shade: false }).add(ball(1.3, 1), GLOW.magenta, { at: [0, 0, 1.55], scale: [1, 1, 0.55] }).done(),
    stump: sculpt()
      .add(slab([[-1.8, -1.6], [0.6, -2], [1.2, -0.4], [0.2, 0.2], [1, 1.4], [-1.5, 1.5]], 2.4, 0.2), INK.dark, { at: [0, 0, -1.6] })
      .add(block(0.4, 3, 0.4), INK.steel, { at: [0.6, 0.8, -0.8], rot: [0.6, 0, 0.7] })
      .done(),
    stumpLight: sculpt({ shade: false }).add(ball(0.8, 0), GLOW.ember, { at: [0, -0.2, -0.4] }).done(),
    petal: petal.done(),
    heart: sculpt({ shade: false }).add(ball(2.4, 2), GLOW.magenta).add(ball(0.95, 1), GLOW.rose, { at: [0, 0, 1.75] }).done(),
    socket: sculpt().add(barrel(3.4, 2.6, 0.4, 12), INK.dark).done(),
  };
});

export function createWarden() {
  const g = geometry();
  const object = new THREE.Group();
  object.add(hull(g.tower), glow(g.windows));
  const weak = {};

  for (const [name, side] of [['batteryLeft', -1], ['batteryRight', 1]]) {
    const arm = hull(g.arm);
    if (side < 0) arm.rotation.y = Math.PI;
    if (side < 0) arm.position.z = -2.4;
    const intact = new THREE.Group();
    const wreck = new THREE.Group();
    intact.position.set(side * 13, -1, 1.6);
    wreck.position.copy(intact.position);
    intact.add(hull(g.battery), glow(g.batteryLight));
    wreck.add(hull(g.stump), glow(g.stumpLight));
    const charge = chargeOrb([side * 13, -1, 5.4]);
    object.add(arm, intact, wreck, charge);
    weak[name] = { intact, wreck, charge };
  }

  const lantern = new THREE.Group();
  const lens = glow(g.lens);
  lens.position.y = 8.8;
  lantern.add(hull(g.cage), lens);
  const lanternWreck = hull(g.broken);
  const lanternCharge = chargeOrb([0, 8.8, 0]);
  object.add(lantern, lanternWreck, lanternCharge);
  weak.lantern = { intact: lantern, wreck: lanternWreck, charge: lanternCharge };
  const shutters = [];
  for (let i = 0; i < PETALS; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / PETALS) * TAU;
    pivot.position.y = 8.8;
    const shutter = hull(g.shutter);
    shutter.position.z = 3.15;
    pivot.add(shutter);
    lantern.add(pivot);
    shutters.push(shutter);
  }

  const heart = new THREE.Group();
  heart.position.z = 3.1;
  const socket = hull(g.socket);
  socket.position.z = 4.2;
  heart.add(glow(g.heart));
  const heartCharge = chargeOrb([0, 0, 8.6]);
  object.add(socket, heart, heartCharge);
  weak.heart = { intact: heart, wreck: null, charge: heartCharge };
  const petals = [];
  for (let i = 0; i < PETALS; i++) {
    const pivot = new THREE.Group();
    pivot.position.z = 6.3;
    pivot.rotation.z = (i / PETALS) * TAU;
    const petal = hull(g.petal);
    pivot.add(petal);
    object.add(pivot);
    petals.push(petal);
  }
  return { object, parts: { lens, shutters, petals, heart }, weak };
}
