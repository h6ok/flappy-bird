/** Ray of the storm: thirteen metres of wet slate, a wide hanging mouth, and light that runs along its veins. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { blend, cells, egg, fbm, limb, mirrored, } from './field.js';
import { lids, mixed, thorn } from './kit.js';
import { edges, manta, whip } from './manta.js';
import { KIND, createSculpture } from './sculpt.js';

const SLATE = [0.022, 0.03, 0.045];
const STORM = [0.09, 0.11, 0.15];
const BELLY = [0.3, 0.3, 0.31];
const INK = [0.006, 0.007, 0.012];
const SPARK = [0.6, 0.72, 1];
const BONE = [0.55, 0.5, 0.4];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  const mouth = egg(0, -0.42, 4.2, 1.35, 0.3, 1.9);
  const extra = blend(0.4, egg(0, 0, 1.6, 1.7, 0.95, 3),
    // Horns that hook inwards, left and right of the mouth.
    mirrored(limb([1.25, -0.1, 3.4], [1.75, -0.3, 4.9], 0.38, 0.26)), mirrored(limb([1.75, -0.3, 4.9], [1.25, -0.6, 5.9], 0.26, 0.07)), mirrored(limb([1.2, 0.35, 3.5], [1.7, 0.3, 2.2], 0.22, 0.3)));
  const slits = (x, z) => Math.max(...[0, 1, 2, 3, 4].map((i) => smoothstep(0.13, 0.03, Math.abs(z - 2 + i * 0.52 + 0.25 * Math.abs(Math.abs(x) - 1.3))))) * smoothstep(0.75, 0.95, Math.abs(x)) * smoothstep(2.1, 1.8, Math.abs(x));
  manta(s, {
    half: 6.7, long: 8, thick: 0.85, size: 0.17 / fine, relief: 0.06, extra, cut: mouth,
    paint: ([x, y, z], n, a) => {
      const wave = fbm(x * 0.9, y, z * 0.9, 3);
      const under = smoothstep(0.1, -0.35, n[1]);
      const veins = smoothstep(0.11, 0.03, cells(x * 0.5 + wave, 3, z * 0.4).edge) * smoothstep(0.12, 0.35, a) * (1 - under * 0.3);
      let color = mixed(mixed(SLATE, STORM, 0.4 + wave * 1.4), mixed(BELLY, SLATE, smoothstep(0.15, 0.75, a + wave * 0.6)), under);
      const gill = slits(x, z) * under;
      const gullet = smoothstep(0.12, -0.02, mouth(x, y, z));
      color = mixed(mixed(color, SPARK, veins * 0.45), INK, Math.max(gill, gullet));
      return { color, glow: veins * 0.42 * (1 - gullet), thin: smoothstep(0.35, 1, a) * 0.6, kind: KIND.SKIN };
    },
  });
  for (let i = 0; i < 22; i++) { // a comb of thorns in the mouth
    const x = lerp(-1.25, 1.25, i / 21);
    const z = 4.35 + 0.75 * Math.sqrt(1 - (x / 1.45) ** 2);
    thorn(s, { at: [x, -0.15, z - 0.35], to: [x * 0.96, -0.62 - 0.12 * (i % 3), z - 0.1], radius: 0.05, bone: 'body', color: BONE, rows: 3, columns: 4, kind: KIND.WET });
  }
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    const at = [side * 1.62, 0.18, 3.25];
    s.bone(`eye${S}`, at, 'body', 'eyes');
    s.eye({ at, radius: 0.36, look: [side * 0.75, -0.1, 0.65], on: `eye${S}`, color: [0.75, 0.62, 0.2], glow: 0.7, detail: grid(10) });
    lids(s, { eye: `eye${S}`, at, radius: 0.36, yaw: side * 0.86, parent: 'body', color: SLATE, open: 0.5 });
    for (let i = 0; i < 9; i++) { // hooks along the leading edge
      const a = 0.4 + i * 0.065;
      const z = edges(a, 8)[0];
      thorn(s, { at: [side * a * 6.7, 0, z - 0.12], to: [side * (a * 6.7 + 0.18), -0.05, z + 0.42 * (1 - a * 0.4)], radius: 0.075, bone: `wing${S}${a < 0.51 ? 1 : a < 0.72 ? 2 : 3}`, color: SLATE, tip: BONE, rows: 3 });
    }
  }
  const tail = whip(s, { from: [0, 0, -3], long: 11, radius: 0.32, color: SLATE, tip: STORM, rows: grid(50), columns: grid(9) });
  for (let i = 0; i < 12; i++) thorn(s, { at: [0, 0.25 - i * 0.012, -3.3 - i * 0.5], to: [0, 0.75 - i * 0.025, -3.9 - i * 0.5], radius: 0.09, bone: tail[Math.min(5, Math.round((i * 0.5) / 1.8))], color: SLATE, tip: BONE });
  return s;
}
