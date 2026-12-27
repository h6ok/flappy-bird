/** Moth: as wide as the ship is long, dark, furry, with a face on its wings that is not its own. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, carve, chain, egg, fbm, mirrored, noise } from './field.js';
import { mixed, thorn } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';
import { falseEye, feeler, velvet, wing } from './wings.js';

const SOOT = [0.012, 0.009, 0.014];
const PLUM = [0.085, 0.03, 0.06];
const ASH = [0.26, 0.2, 0.16];
const BONE = [0.62, 0.55, 0.4];
const SICK = [0.5, 0.52, 0.08];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('body', [0, 0, 0]);
  s.bone('head', [0, 0.35, 0.55], 'body');
  const tail = [0, 1, 2].map((i) => s.bone(`tail${i}`, [0, -0.35 - i * 0.6, -0.15 - i * 0.18], i ? `tail${i - 1}` : 'body'));
  const trunk = blend(0.35,
    egg(0, 0.05, 0, 0.62, 0.68, 0.6), egg(0, 0.42, 0.62, 0.42, 0.38, 0.4),
    chain([[0, -0.4, -0.15, 0.5], [0, -1.05, -0.35, 0.44], [0, -1.75, -0.55, 0.27], [0, -2.15, -0.62, 0.06]], 0.25));
  const tufts = (x, y, z) => fbm(x * 9, y * 4, z * 9, 3) * 0.1 * smoothstep(1.05, 0.5, Math.hypot(x, y, z)) + 0.05 * Math.sin(y * 17) * smoothstep(-0.3, -0.6, y);
  const sockets = mirrored(ball(0.33, 0.46, 0.8, 0.2));
  s.flesh({
    field: (x, y, z) => carve(trunk(x, y, z) + tufts(x, y, z), sockets(x, y, z), 0.06), size: 0.1 / fine, reach: 0.3, min: [-0.9, -2.4, -1.1], max: [0.9, 1.1, 1.3],
    skin: ([, y, z]) => {
      const head = smoothstep(0.4, 0.62, z) * smoothstep(0, 0.2, y);
      const low = smoothstep(-0.3, -0.7, y);
      return [['head', head], ['body', (1 - head) * (1 - low)], ...along(tail, (-y - 0.35) / 0.6).map(([name, w]) => [name, w * low])];
    },
    paint: ([x, y, z]) => {
      const hair = noise(x * 14, y * 5, z * 14);
      let color = mixed(PLUM, SOOT, 0.5 + 0.5 * hair);
      color = mixed(color, ASH, smoothstep(0.55, 0.85, Math.hypot(x, y - 0.1)) * smoothstep(-0.2, 0.2, y) * (0.6 + 0.4 * hair));
      color = mixed(color, BONE, smoothstep(0.5, 0.9, Math.sin(y * 17)) * smoothstep(-0.4, -0.7, y) * 0.55);
      return { color, kind: KIND.CORAL };
    },
  });
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    s.bone(`eye${S}`, [side * 0.3, 0.46, 0.74], 'head', 'eyes');
    s.eye({ at: [side * 0.3, 0.46, 0.74], radius: 0.18, look: [side * 0.5, 0.05, 0.9], on: `eye${S}`, color: SICK, glow: 0.8, detail: grid(8) });
    const horn = [0, 1].map((i) => s.bone(`horn${S}${i}`, [side * (0.16 + i * 0.5), 0.75 + i * 0.6, 0.8 + i * 0.1], i ? `horn${S}0` : 'head'));
    feeler(s, { at: [side * 0.16, 0.75, 0.8], to: [side * 1.15, 1.75, 1.15], bend: [side * 0.1, 0.28, 0.1], bones: horn, width: 0.24, color: BONE, tip: ASH, rows: grid(11), teeth: 11 });
    for (let i = 0; i < 3; i++) thorn(s, { at: [side * 0.3, -0.15 - i * 0.12, 0.45], to: [side * (0.75 + i * 0.1), -0.85 - i * 0.22, 0.75 - i * 0.25], bend: [side * 0.3, 0.14, 0.12], radius: 0.07, bone: 'body', color: SOOT, tip: ASH, rows: 4, columns: 4, kind: KIND.WET });
    const fore = [0, 1, 2].map((i) => s.bone(`fore${S}${i}`, [side * (0.42 + i * 1.05), 0.3 + i * 0.42, 0], i ? `fore${S}${i - 1}` : 'body'));
    const hind = [0, 1].map((i) => s.bone(`hind${S}${i}`, [side * (0.4 + i * 0.95), -0.2 - i * 0.5, -0.1], i ? `hind${S}0` : 'body'));
    wing(s, {
      side, root: [side * 0.38, 0.25, 0], names: fore, rows: grid(30), columns: grid(44), seed: 3 + side, tatter: 0.45, billow: 0.22, back: 0.25, rays: 8,
      points: [[0.3, 0.45], [1.9, 1.75], [3.35, 2.35], [3.6, 1.7], [2.9, 0.6], [2.25, -0.25], [1.2, -0.45], [0.3, -0.35]],
      paint: (x, y, u) => {
        let color = velvet(SOOT, PLUM, x, y, 1.2);
        color = mixed(color, ASH, smoothstep(0.82, 0.97, u) * 0.7);
        return falseEye(color, Math.hypot(x - 1.75, (y - 0.72) * 1.1) / 0.62, { pale: BONE, iris: SICK, dark: SOOT });
      },
    });
    wing(s, {
      side, root: [side * 0.34, -0.15, -0.1], names: hind, rows: grid(20), columns: grid(34), seed: 8 + side, tatter: 0.4, billow: 0.2, back: 0.2, rays: 6,
      points: [[0.35, 0.2], [1.7, 0.15], [2.3, -0.65], [1.95, -1.65], [1.1, -2.1], [0.4, -1.3], [0.12, -0.4]],
      // The lower wings are the mouth of the false face: bone-white teeth on black.
      paint: (x, y, u) => {
        let color = velvet(SOOT, PLUM, x, y, 1.4);
        const jaw = Math.abs(Math.hypot(x, y + 0.1) - 1.05);
        color = mixed(color, SOOT, smoothstep(0.4, 0.3, jaw));
        color = mixed(color, BONE, smoothstep(0.24, 0.16, jaw + 0.13 * Math.abs(Math.sin(Math.atan2(y, x) * 11))) * 0.8);
        return { color: mixed(color, ASH, smoothstep(0.86, 1, u) * lerp(0.3, 0.8, u)), glow: 0 };
      },
    });
  }
  return s;
}
