/**
 * The Velvet Queen, in metres: wings 44 m across, black as the inside of a
 * cupboard, with four eyes on them that open. In front of the fur the face:
 * eight eyes, and jaws that part sideways. Her arms are folded over the heart.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, carve, cells, chain, egg, fbm, limb, mirrored, noise } from './field.js';
import { TAU, lids, mixed, thorn, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';
import { feeler, velvet, wing } from './wings.js';

const VOID = [0.006, 0.004, 0.008];
const WINE = [0.075, 0.012, 0.035];
const DUST = [0.21, 0.15, 0.12];
const BONE = [0.56, 0.49, 0.35];
const RUFF = [0.2, 0.15, 0.13];
const HORN = [0.03, 0.02, 0.024];
const HEART = [1, 0.06, 0.42];
const GAZE = [0.72, 0.78, 0.2];
/** Eyes of the face: x, y, z, radius. */
const EYES = [[1.08, 2.02, 3.92, 0.66], [2.1, 2.62, 2.95, 0.38], [0.5, 3.18, 3.72, 0.26], [1.4, 3.62, 2.95, 0.2]];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('body', [0, 0, 0]);
  s.bone('head', [0, 1.2, 1.8], 'body');
  const tail = [0, 1, 2, 3, 4].map((i) => s.bone(`tail${i}`, [0, -3 - i * 1.7, -1.4 - i * 0.75], i ? `tail${i - 1}` : 'body'));

  /* ---------- trunk: a ruff of fur, and the long ringed belly ---------- */
  const trunk = blend(1.2, egg(0, 0.2, 0, 3.1, 3, 2.6), egg(0, -2, 0.6, 2.4, 1.9, 1.9));
  const rags = (x, y, z) => {
    const c = cells(x * 1.6, y * 0.75 + z * 0.3, z * 1.6);
    return (c.near - 0.5) * 0.75 + fbm(x * 3, y * 1.4, z * 3, 3) * 0.3;
  };
  s.flesh({
    field: (x, y, z) => trunk(x, y, z) + rags(x, y, z), size: 0.27 / fine, reach: 1.2, min: [-4.4, -4.8, -3.8], max: [4.4, 4.4, 3.8],
    skin: ([, y, z]) => { const h = smoothstep(1, 2.6, z) * smoothstep(-0.6, 0.6, y); return [['head', h * 0.6], ['body', 1 - h * 0.6]]; },
    paint: ([x, y, z]) => {
      const lock = cells(x * 1.6, y * 0.75 + z * 0.3, z * 1.6);
      const tip = smoothstep(0.55, 0.1, lock.near);
      return { color: mixed(mixed(VOID, WINE, 0.4 + 0.6 * noise(x * 2, y, z * 2)), RUFF, tip * smoothstep(-3, 1, y) * 0.9), kind: KIND.CORAL };
    },
  });
  const belly = chain([[0, -2.6, -1.3, 2.2], [0, -5, -2.4, 2.35], [0, -7.6, -3.5, 1.9], [0, -10, -4.5, 1.05], [0, -11.6, -4.9, 0.16]], 1);
  const rings = (y) => Math.sin(y * 3.4);
  s.flesh({
    field: (x, y, z) => belly(x, y, z) - 0.16 * rings(y) + fbm(x * 1.5, y * 1.5, z * 1.5, 3) * 0.16, size: 0.25 / fine, reach: 1, min: [-2.9, -12.1, -6.9], max: [2.9, -1.4, 0.9],
    skin: ([, y]) => along(tail, (-y - 3) / 1.7),
    paint: ([x, y, z]) => {
      const gap = smoothstep(-0.35, -0.95, rings(y));
      const color = mixed(mixed(VOID, WINE, 0.5 + 0.5 * noise(x * 1.4, y * 3, z)), DUST, smoothstep(0.55, 1, rings(y)) * 0.8);
      return { color: mixed(color, [0.3, 0.12, 0.13], gap * 0.8), thin: gap * 0.8, kind: KIND.SKIN };
    },
  });

  /* ---------- the face ---------- */
  const skull = blend(0.5, egg(0, 2.1, 2.6, 2.35, 1.9, 1.75), egg(0, 0.9, 3.3, 1.75, 1.35, 1.35), 
    // Brows that fall towards the middle hang over the eyes; cheekbones hold them from below.
    mirrored(limb([0.22, 2.2, 4.9], [2.7, 3.35, 3.15], 0.3, 0.34)), mirrored(limb([0.3, 3.35, 4.1], [1.9, 4.3, 2.7], 0.16, 0.24)), mirrored(limb([0.3, 1.25, 4.75], [2.45, 1.75, 3.3], 0.16, 0.36)),
    limb([0, 2.4, 4.6], [0, 4.9, 2.2], 0.25, 0.34));
  const holes = EYES.map(([x, y, z, r]) => mirrored(ball(x, y, z + r * 0.35, r * 1.08)));
  const maw = egg(0, 0, 4.6, 0.95, 1.75, 1.35);
  s.flesh({
    field: (x, y, z) => {
      let d = skull(x, y, z);
      for (const hole of holes) d = carve(d, hole(x, y, z), 0.14);
      return carve(d, maw(x, y, z), 0.3) + fbm(x * 2.4, y * 2.4, z * 2.4, 3) * 0.09;
    },
    size: 0.17 / fine, reach: 0.7, min: [-3.2, -1.4, 0.4], max: [3.2, 4.8, 6],
    skin: () => [['head', 1]],
    paint: ([x, y, z]) => {
      const inside = smoothstep(0.35, -0.05, maw(x, y, z));
      let color = mixed(HORN, DUST, smoothstep(0.1, 0.7, noise(x * 2.2, y * 1.3, z * 2.2)) * 0.5);
      const pit = Math.min(...holes.map((hole) => hole(x, y, z)));
      color = mixed(color, VOID, smoothstep(0.35, 0, pit));
      // Pale streaks from the eyes to the jaws, like something that ran down there.
      color = mixed(color, BONE, smoothstep(0.16, 0.05, Math.abs(Math.abs(x) - 1.1 - 0.12 * Math.sin(y * 3))) * smoothstep(1.7, 1.2, y) * 0.6);
      return { color: mixed(color, [0.2, 0.01, 0.05], inside), kind: inside > 0.5 ? KIND.WET : KIND.SKIN };
    },
  });
  s.bone('throat', [0, -0.3, 3.7], 'head', 'throat');
  s.flesh({
    field: (x, y, z) => egg(0, -0.1, 4, 0.85, 1.45, 0.75)(x, y, z) + 0.1 * Math.sin(y * 7) + noise(x * 3, y * 3, z * 3) * 0.06, size: 0.16 / fine, reach: 0.4, min: [-1.3, -1.9, 2.8], max: [1.3, 1.7, 5.1],
    skin: () => [['throat', 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
  });
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    EYES.forEach(([x, y, z, r], i) => {
      const at = [side * x, y, z];
      const yaw = side * (0.25 + 0.22 * i);
      s.bone(`eye${S}${i}`, at, 'head', 'eyes');
      s.eye({ at, radius: r, look: [Math.sin(yaw), 0, Math.cos(yaw)], on: `eye${S}${i}`, color: GAZE, glow: 0.95, detail: grid(i ? 8 : 13) });
      lids(s, { eye: `eye${S}${i}`, at, radius: r, yaw, parent: 'head', color: WINE, open: 0.42, rows: grid(5), columns: grid(i ? 8 : 14) });
    });
    // Jaws that part sideways: two blades on each side, saw-edged.
    for (const [k, [y, long]] of [[0.7, 2.9], [-0.75, 2.4]].entries()) {
      const name = s.bone(`jaw${S}${k}`, [side * 1.45, y, 4], 'head');
      const blade = [[side * 1.45, y + 0.1, 3.7, 0.5], [side * 2.05, y - 0.15, 4.9, 0.33], [side * 1.75, y - 0.85, 4 + long * 0.72, 0.22], [side * 0.85, y - 1.75, 4 + long * 0.95, 0.12], [side * -0.25, y - 2.3, 4 + long * 0.9, 0.015]];
      const shape = chain(blade, 0.35);
      s.flesh({
        field: (x, y1, z) => shape(x, y1, z) + 0.035 * Math.sin(z * 13 + y1 * 5), size: 0.14 / fine, reach: 0.4, min: [Math.min(-0.5, side * 2.6), y - 2.7, 3], max: [Math.max(0.5, side * 2.6), y + 0.9, 7.4],
        skin: () => [[name, 1]],
        paint: ([x, , z]) => ({ color: mixed(HORN, BONE, smoothstep(1.5, 0.5, Math.abs(x)) * smoothstep(4.4, 5.6, z)), kind: KIND.WET }),
      });
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const at = [side * (1.95 - 1.35 * t * t), y - 0.25 - t * 1.5, lerp(4.9, 4 + long * 0.93, t ** 0.7)];
        thorn(s, { at, to: [at[0] - side * (0.75 - 0.35 * t), at[1] - 0.3, at[2] + 0.1], radius: 0.1, bone: name, color: BONE, tip: DUST, rows: 3, kind: KIND.WET });
      }
    }
    const horn = [0, 1, 2].map((i) => s.bone(`horn${S}${i}`, [side * (0.8 + i * 1.9), 4 + i * 1.9, 3 + i * 0.35], i ? `horn${S}${i - 1}` : 'head'));
    feeler(s, { at: [side * 0.8, 4, 3], to: [side * 6, 9.6, 4.4], bend: [side * 0.6, 1.6, 0.6], bones: horn, width: 1.05, color: BONE, tip: WINE, rows: grid(26), teeth: 26 });
    // Thorns of the ruff.
    for (let i = 0; i < 8; i++) {
      const a = lerp(0.35, 2.5, i / 7);
      const at = [side * Math.sin(a) * 2.7, 0.6 + Math.cos(a) * 2.8, 1.1];
      thorn(s, { at, to: [at[0] * 1.5, 0.6 + (at[1] - 0.6) * 1.5, 0.5 + 0.8 * noise(i, side, 3)], radius: 0.34, bone: 'body', color: WINE, tip: RUFF, rows: 5, kind: KIND.CORAL });
    }

    /* ---------- wings ---------- */
    const fore = [0, 1, 2, 3].map((i) => s.bone(`fore${S}${i}`, [side * (2 + i * 5.2), 1.5 + i * 2.4, -0.4], i ? `fore${S}${i - 1}` : 'body'));
    const hind = [0, 1, 2].map((i) => s.bone(`hind${S}${i}`, [side * (1.9 + i * 4), -1 - i * 1.9, -0.8], i ? `hind${S}${i - 1}` : 'body'));
    const scorch = (x, y, u, x0, y0, r) => {
      let color = velvet(VOID, WINE, x, y, 0.3);
      // Veins of old dust, a pale moth-eaten rim, and rays that stare out of the eye.
      color = mixed(color, DUST, smoothstep(0.88, 0.99, u) * 0.75 + 0.35 * smoothstep(0.5, 0.75, noise(x * 1.1, y * 1.1, 5)));
      const [dx, dy] = [x - x0, y - y0];
      const d = Math.hypot(dx, dy) / r;
      const ray = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 15);
      color = mixed(color, VOID, smoothstep(2.5, 1.5, d));
      color = mixed(color, BONE, smoothstep(0.12, 0.04, Math.abs(d - 1.52 - 0.12 * ray)) * 0.95);
      color = mixed(color, [0.32, 0.17, 0.03], smoothstep(0.4, 0.1, Math.abs(d - 1.95 - 0.25 * ray)) * ray * 0.5);
      return { color, glow: 0 };
    };
    wing(s, {
      side, root: [side * 1.8, 1.2, -0.4], names: fore, rows: grid(44), columns: grid(64), seed: 5 + side, tatter: 3, billow: 1.1, back: 2, rays: 13, thin: 0.35, holes: 0.42,
      points: [[1, 1.6], [7.5, 7.5], [15, 12.6], [20.5, 14.2], [21, 11.5], [18.2, 6.6], [15.5, 2], [11.5, -1.8], [6, -2.6], [1, -1.6]],
      paint: (x, y, u) => scorch(x, y, u, 10.7, 4, 2.3),
    });
    wing(s, {
      side, root: [side * 1.6, -0.9, -0.9], names: hind, rows: grid(32), columns: grid(48), seed: 9 + side, tatter: 2.4, billow: 0.9, back: 1.4, rays: 10, thin: 0.35, holes: 0.42,
      points: [[1, 1], [6.5, 0.6], [11.5, -1.6], [13.2, -5.6], [10.5, -9.4], [7.6, -8], [5, -9.8], [2.6, -5.5], [0.7, -1.6]],
      paint: (x, y, u) => scorch(x, y, u, 6.9, -3.7, 1.95),
    });
    // The four eyes on the wings, each an organ under two lids.
    for (const [name, x, y, z, r, on] of [[`eyeHigh${S}`, 12.5, 5.2, 0.5, 2.15, fore[2]], [`eyeLow${S}`, 8.5, -4.6, 0, 1.85, hind[1]]]) {
      const at = [side * x, y, z];
      s.bone(name, at, on, name);
      s.flesh({
        field: (a, b, c) => egg(at[0], at[1], at[2], r, r * 0.95, r * 0.5)(a, b, c) + noise(a * 1.6, b * 1.6, c * 1.6) * 0.06, size: 0.3 / fine, reach: 0.5,
        min: [at[0] - r - 0.4, at[1] - r - 0.4, at[2] - 1.4], max: [at[0] + r + 0.4, at[1] + r + 0.4, at[2] + 1.6],
        skin: () => [[name, 1]], paint: ([a, b]) => ({ color: HEART, glow: lerp(1, 0.55, clamp(Math.hypot(a - at[0], b - at[1]) / r, 0, 1)), kind: KIND.ORGAN }),
      });
      // Low mounds, sculpted shut; the game only ever turns them open.
      lids(s, { eye: name, at, radius: r, yaw: 0, parent: on, color: WINE, rows: grid(8), columns: grid(20), open: -0.03, flat: 0.52, kind: KIND.SKIN, part: 'lids' });
    }

    /* ---------- arms: folded over the heart, hooks inwards ---------- */
    for (let i = 0; i < 3; i++) {
      const y = 0.2 - i * 1.5;
      const points = [[side * 2, y, 1.6], [side * (4.6 - i * 0.4), y - 0.6, 3.6], [side * (3.3 - i * 0.3), y - 3, 5.4], [side * 0.5, y - 3.8 + i * 0.3, 5.3]];
      const names = [0, 1, 2].map((k) => s.bone(`arm${S}${i}_${k}`, points[k], k ? `arm${S}${i}_${k - 1}` : 'body'));
      for (let k = 0; k < 3; k++) {
        tube(s, {
          rows: grid(12), columns: grid(9), spot: (u) => points[k].map((c, n) => lerp(c, points[k + 1][n], u) + (n === 1 ? 0.35 : 0) * Math.sin(u * Math.PI)),
          radius: (u, v) => [0.34, 0.24, 0.2][k] * (k === 2 ? 1 - 0.95 * u : 1 - 0.35 * u + 0.75 * smoothstep(0.82, 1, u)) * (1 + 0.07 * Math.cos(v * TAU * 5) + 0.12 * noise(u * 9, v * 4, k)) + 0.015,
          paint: (u, v) => ({ color: mixed(HORN, k === 2 ? BONE : DUST, k === 2 ? u * 0.8 : 0.4 * noise(u * 6, v * 5, i)), kind: KIND.SKIN }),
          skin: () => [[names[k], 1]],
        });
        for (let j = 0; j < 4; j++) {
          const at = points[k].map((c, n) => lerp(c, points[k + 1][n], 0.2 + j * 0.2));
          thorn(s, { at, to: [at[0] + side * (k === 2 ? 0 : 0.5), at[1] - 0.45, at[2] + 0.3], radius: 0.1, bone: names[k], color: HORN, tip: BONE, rows: 3, columns: 4, kind: KIND.WET });
        }
      }
    }
  }
  s.bone('heart', [0, -4, 2.2], 'body', 'heart');
  s.flesh({
    field: (x, y, z) => blend(0.6, egg(0, -3.8, 2.4, 1.75, 1.6, 1.35), egg(0, -5.1, 2, 1.1, 1.2, 1))(x, y, z) + noise(x * 1.7, y * 1.7, z * 1.7) * 0.2, size: 0.22 / fine, reach: 0.6, min: [-2.2, -6.8, 0.4], max: [2.2, -1.8, 4.3],
    skin: () => [['heart', 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
  });
  return s;
}
