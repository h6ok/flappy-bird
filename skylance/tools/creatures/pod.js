/** Pod: a ribbed seed sac on a stalk, stitched shut over a sick light; something in it presses against the seams. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { fbm, noise } from './field.js';
import { TAU, mixed, thorn, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const HUSK = [0.1, 0.075, 0.05];
const MOSS = [0.075, 0.11, 0.03];
const BRUISE = [0.17, 0.03, 0.09];
const SAP = [0.62, 0.72, 0.1];
const RIBS = 6;
/** Length of the stalk at rest; the game stretches it down to the ground. */
export const STALK = 5;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('sac', [0, 0, 0], null, 'sac');
  s.bone('stalk', [0, -1.5, 0]);
  s.sheet({
    rows: grid(30), columns: grid(60), closed: true, flip: true,
    at: (u, v) => {
      const a = u * Math.PI;
      const seam = Math.abs(Math.sin(v * RIBS * Math.PI));
      const r = 1.45 * Math.sin(a) ** 0.8 * (0.8 + 0.2 * seam ** 0.5) * (1 + 0.1 * noise(Math.cos(v * TAU) * 2, u * 5, Math.sin(v * TAU) * 2)) + 0.02;
      return [Math.cos(v * TAU) * r, Math.cos(a) * 1.75 - 0.25 * smoothstep(0.55, 1, u), Math.sin(v * TAU) * r];
    },
    paint: (u, v, [x, y, z]) => {
      const seam = Math.abs(Math.sin(v * RIBS * Math.PI));
      const stitch = smoothstep(0.35, 0.75, Math.sin(u * 46));
      const slit = smoothstep(0.24, 0.1, seam) * smoothstep(0.05, 0.2, u) * smoothstep(0.96, 0.8, u);
      let color = mixed(mixed(HUSK, MOSS, 0.5 + 0.6 * fbm(x * 1.5, y * 1.5, z * 1.5, 3)), BRUISE, smoothstep(0.35, 0.05, Math.abs(seam - 0.32)) * 0.7);
      color = mixed(color, SAP, slit * (1 - stitch));
      return { color, glow: slit * (1 - stitch) * 0.75, thin: 0.6, kind: KIND.SKIN };
    },
    skin: () => [['sac', 1]],
  });
  for (let i = 0; i < 11; i++) { // a crown of dry barbs
    const a = (i / 11) * TAU;
    thorn(s, { at: [Math.cos(a) * 0.35, 1.6, Math.sin(a) * 0.35], to: [Math.cos(a) * 1.25, 2.5 + 0.4 * (i % 3), Math.sin(a) * 1.25], bend: [0, 0.45, 0], radius: 0.09, bone: 'sac', color: HUSK, tip: BRUISE, rows: 5 });
  }
  const whips = [0, 1, 2, 3].map((k) => [0, 1, 2].map((i) => s.bone(`whip${k}_${i}`, [Math.cos(k * 1.57 + 0.5) * (0.8 + i * 0.25), -1.3 - i * 1.1, Math.sin(k * 1.57 + 0.5) * (0.8 + i * 0.25)], i ? `whip${k}_${i - 1}` : 'sac')));
  whips.forEach((bones, k) => {
    const [c, d] = [Math.cos(k * 1.57 + 0.5), Math.sin(k * 1.57 + 0.5)];
    tube(s, { rows: grid(14), columns: 5, spot: (u) => [c * (0.8 + u * 0.75), -1.3 - u * 3.3, d * (0.8 + u * 0.75)], radius: (u) => 0.09 * (1 - 0.8 * u) + 0.01, paint: (u) => ({ color: mixed(MOSS, BRUISE, u), kind: KIND.WET }), skin: (u) => along(bones, u * 2.6) });
  });
  tube(s, {
    rows: grid(12), columns: grid(9), spot: (u) => [Math.sin(u * 5) * 0.18, lerp(-1.4, -1.5 - STALK, u), Math.cos(u * 4) * 0.12],
    radius: (u, v) => 0.2 + 0.16 * u + 0.05 * Math.cos(v * TAU * 3), paint: (u, v) => ({ color: mixed(MOSS, HUSK, u + 0.4 * noise(u * 8, v * 5, 2)), kind: KIND.CORAL }), skin: () => [['stalk', 1]],
  });
  return s;
}
