/**
 * Spinner: legs as long as it is patient, and a pale mask on its back. The web is
 * part of the same mesh, on a bone of its own at the middle of the hole.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { HOLE } from '../../src/sim/valley/groups.js';
import { ball, blend, carve, egg, fbm, mirrored, noise } from './field.js';
import { TAU, mixed, thorn, tube } from './kit.js';
import { KIND, createSculpture } from './sculpt.js';

const ASH = [0.42, 0.38, 0.33];
const INK = [0.012, 0.01, 0.016];
const BRUISE = [0.09, 0.035, 0.07];
const SILK = [0.6, 0.63, 0.72];
const SAFE = [0.1, 0.75, 0.7];
/** The spinner rests above the hole. */
const SEAT = HOLE + 2.6;
const SPOKES = 22;
/** Knees and feet of the legs on one side: [out, up, z]. */
const LEGS = [[[2.3, 2.4, 0.7], [4.4, -1.6, 0.4]], [[2.9, 1.5, 0.3], [5.3, 0.3, 0.1]], [[2.7, 0.9, -0.1], [5, 2.8, 0]], [[1.9, 2.9, -0.3], [3.2, 5.4, 0]]];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('web', [0, 0, 0], null, 'web');
  s.bone('body', [0, SEAT, 0.6]);
  s.bone('tail', [0, SEAT + 0.6, 0.6], 'body');
  const at = (shape) => (x, y, z) => shape(x, y - SEAT, z - 0.6);

  // Head down, as they sit; the swollen back shows a skull with empty eyes.
  const back = egg(0, 1.35, 0, 1.12, 1.45, 1);
  const holes = blend(0.15, mirrored(egg(0.45, 1.55, 0.95, 0.27, 0.34, 0.3)), egg(0, 0.95, 1.05, 0.13, 0.24, 0.25));
  const teeth = (x, y) => smoothstep(0.05, 0.02, Math.abs(((x * 6 + 50) % 1) - 0.5) - 0.32) * smoothstep(0.17, 0.1, Math.abs(y - 0.45)) * smoothstep(0.62, 0.5, Math.abs(x));
  s.flesh({
    field: at((x, y, z) => carve(back(x, y, z), holes(x, y, z), 0.12) + fbm(x * 4, y * 4, z * 4, 3) * 0.05), size: 0.11 / fine, reach: 0.4, min: [-1.3, SEAT - 0.3, -0.7], max: [1.3, SEAT + 3, 1.9],
    skin: () => [['tail', 1]],
    paint: ([x, wy, wz]) => {
      const [y, z] = [wy - SEAT, wz - 0.6];
      const mask = smoothstep(1.02, 0.86, Math.hypot(x / 0.95, (y - 1.3) / 1.25)) * smoothstep(0, 0.4, z);
      let color = mixed(INK, BRUISE, 0.5 + 0.5 * noise(x * 3, y * 3, z * 3));
      color = mixed(color, ASH, mask * (0.75 + 0.35 * noise(x * 5, y * 5, z * 2)));
      color = mixed(color, INK, Math.max(smoothstep(0.12, 0, holes(x, y, z)), teeth(x, y) * mask * 0.85));
      return { color, kind: KIND.SKIN };
    },
  });
  s.flesh({
    field: at((x, y, z) => blend(0.2, egg(0, -0.25, 0.1, 0.72, 0.7, 0.6), egg(0, -0.85, 0.35, 0.42, 0.38, 0.4))(x, y, z) + noise(x * 5, y * 5, z * 5) * 0.03), size: 0.1 / fine, reach: 0.3, min: [-0.9, SEAT - 1.5, -0.2], max: [0.9, SEAT + 0.6, 1.6],
    skin: () => [['body', 1]], paint: ([x, y, z]) => ({ color: mixed(INK, ASH, 0.25 + 0.4 * noise(x * 6, y * 6, z * 6)), kind: KIND.SKIN }),
  });
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    [[0.17, -0.98, 1.05, 0.11], [0.32, -0.8, 0.98, 0.08], [0.14, -0.75, 1.07, 0.07]].forEach(([x, y, z, r], i) => {
      s.bone(`eye${S}${i}`, [side * x, SEAT + y, z + 0.32], 'body', 'eyes');
      s.eye({ at: [side * x, SEAT + y, z + 0.32], radius: r, look: [side * 0.2, 0, 1], on: `eye${S}${i}`, color: [0.75, 0.2, 0.05], glow: 0.9, detail: grid(6) });
    });
    s.bone(`fang${S}`, [side * 0.18, SEAT - 1.05, 1.2], 'body');
    thorn(s, { at: [side * 0.2, SEAT - 1.05, 1.2], to: [side * 0.05, SEAT - 1.95, 1.5], bend: [side * 0.22, 0, 0.18], radius: 0.15, bone: `fang${S}`, color: INK, tip: ASH, rows: 6, columns: 6, kind: KIND.WET });
    LEGS.forEach(([knee, foot], i) => {
      const points = [[side * 0.55, SEAT - 0.35 + i * 0.13, 0.7], [side * knee[0], SEAT + knee[1], 1.1 + knee[2] * 1.4], [side * foot[0], SEAT + foot[1], 0.1]];
      const names = [0, 1].map((k) => s.bone(`leg${S}${i}_${k}`, points[k], k ? `leg${S}${i}_0` : 'body'));
      for (const k of [0, 1]) {
        tube(s, {
          rows: grid(10), columns: grid(7), spot: (u) => points[k].map((c, n) => lerp(c, points[k + 1][n], u) + (n === 1 ? 0.25 * Math.sin(u * Math.PI) : 0)),
          radius: (u) => (k ? 0.12 * (1 - 0.75 * u) : 0.15 + 0.06 * smoothstep(0.8, 1, u)) + 0.01,
          paint: (u) => ({ color: mixed(INK, ASH, smoothstep(0.2, 0.7, 0.5 + 0.5 * Math.sin((u + k) * 11))), kind: KIND.SKIN }), skin: () => [[names[k], 1]],
        });
      }
    });
  }

  /* ---------- the web ---------- */
  const rim = (a) => { // where the spokes are tied: wider than high
    const [c, d] = [Math.cos(a), Math.sin(a)];
    return Math.min(23 / Math.max(0.01, Math.abs(c)), (d > 0 ? 12 : 11) / Math.max(0.01, Math.abs(d)));
  };
  const thread = (from, to, sag, thick, color, glow, rows) => tube(s, {
    rows, columns: 3, spot: (u) => from.map((c, k) => lerp(c, to[k], u) + (sag[k] ?? 0) * Math.sin(u * Math.PI)), radius: () => thick,
    paint: () => ({ color, glow, thin: 0.6, kind: KIND.WET }), skin: () => [['web', 1]],
  });
  const angle = (i) => ((i + 0.3 * noise(i * 1.7, 2, 2)) / SPOKES) * TAU;
  for (let i = 0; i < SPOKES; i++) {
    const [a, b] = [angle(i), angle(i + 1)];
    const p = (t, r) => [Math.cos(t) * r, Math.sin(t) * r, 0];
    thread(p(a, HOLE + 0.4), p(a, rim(a)), [0, 0, -0.5], 0.075, SILK, 0.42, 6);
    // Rows of cross threads that hang a little; some are missing.
    for (let k = 1; k < 9; k++) {
      const r = HOLE + 0.4 + k ** 1.25 * 1.15;
      if (r > Math.min(rim(a), rim(b)) || noise(i * 3.1, k * 2.3, 5) > 0.45) continue;
      thread(p(a, r), p(b, r + 0.35 * noise(i, k, 1)), [0, -0.22 - r * 0.02, 0], 0.05, SILK, 0.36, 4);
    }
    // The hole itself is bound with a thread that glows in the colour of a safe way.
    thread(p(a, HOLE + 0.4), p(b, HOLE + 0.4), p((a + b) / 2, 0.12), 0.11, SAFE, 0.85, 3);
  }
  for (let i = 0; i < 5; i++) { // what it caught before
    const a = angle(3 + i * 4);
    const r = 7.5 + i;
    const c = [Math.cos(a) * r, Math.min(9, Math.sin(a) * r), 0.1];
    s.flesh({
      field: (x, y, z) => blend(0.3, egg(c[0], c[1] - 0.8, c[2], 0.42, 1, 0.4), ball(c[0], c[1] + 0.2, c[2], 0.25))(x, y, z) + 0.06 * Math.sin(y * 13 + x * 5), size: 0.2 / fine, reach: 0.3,
      min: [c[0] - 0.8, c[1] - 2.1, c[2] - 0.8], max: [c[0] + 0.8, c[1] + 0.8, c[2] + 0.8],
      skin: () => [['web', 1]], paint: ([x, y]) => ({ color: mixed(SILK, BRUISE, 0.35 + 0.35 * Math.sin(y * 13 + x * 5)), kind: KIND.SKIN }),
    });
  }
  return s;
}
