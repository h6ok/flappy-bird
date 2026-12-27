/**
 * Nimbus: a jellyfish as large as a thunderhead, sixty-eight metres across. The
 * bell is cloud and glass over a dark hollow that looks like the inside of a
 * skull; a curtain of threads hangs from the hem like rain. Four arms carry the
 * knots, three lobes the lamps, and in front of the throat, shut, sits the heart.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { blend, carve, cells, egg, fbm, limb, mirrored, noise } from './field.js';
import { TAU, mixed, petals, thorn, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const CLOUD = [0.035, 0.037, 0.052];
const PALE = [0.16, 0.16, 0.2];
const VIOLET = [0.032, 0.014, 0.052];
const INK = [0.005, 0.004, 0.01];
const FLESH = [0.13, 0.06, 0.09];
const SKIN = [0.05, 0.035, 0.055];
const SPARK = [0.66, 0.74, 1];
const BONE = [0.42, 0.37, 0.33];
const HEART = [1, 0.06, 0.42];
export const HEMS = 14;
export const THREADS = 28;
const RADIUS = 34;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('body', [0, 0, 0]);
  s.bone('bell', [0, 4, 0], 'body', 'bell');
  const hems = Array.from({ length: HEMS }, (_, k) => { const a = (k / HEMS) * TAU; return s.bone(`hem${k}`, [Math.sin(a) * 27, 3, Math.cos(a) * 27], 'bell', 'bell'); });
  const around = (v) => { const t = v * HEMS; const i = Math.floor(t); const f = smoothstep(0, 1, t - i); return [[hems[i % HEMS], 1 - f], [hems[(i + 1) % HEMS], f]]; };

  /* ---------- the bell ---------- */
  // Sockets in the front of the dome, and folds that fall from them like a drawn face.
  const socket = (u, v) => {
    const a = (((v + 0.5) % 1) - 0.5) * TAU;
    return Math.hypot((Math.abs(a) - 0.5) / 0.3, (u - 0.6 + 0.22 * (Math.abs(a) - 0.5)) / 0.1);
  };
  const dome = (u, v, inner) => {
    const a = v * TAU;
    const b = u * 1.86;
    const heap = 1 + 0.07 * fbm(Math.sin(a) * 3 * Math.sin(b), Math.cos(b) * 4, Math.cos(a) * 3 * Math.sin(b), 4) * smoothstep(1, 0.7, u);
    const fold = 1 - 0.03 * (0.5 + 0.5 * Math.cos(a * HEMS * 2)) * smoothstep(0.55, 0.9, u);
    const r = Math.sin(b) * RADIUS * heap * fold * (1 - 0.03 * inner) * (1 - 0.16 * smoothstep(1.1, 0.5, socket(u, v)) * (1 - inner));
    const lobe = -3.2 * Math.abs(Math.cos(a * HEMS * 0.5)) ** 0.6 * smoothstep(0.82, 1, u);
    return [Math.sin(a) * r, Math.cos(b) * (22 - inner) * heap + 3 + lobe, Math.cos(a) * r];
  };
  for (const inner of [0, 1]) s.sheet({
    rows: grid(44), columns: grid(150), closed: true, flip: inner > 0, at: (u, v) => dome(u, v, inner),
    paint: (u, v) => {
      const a = v * TAU;
      const [x, y, z] = [Math.sin(a) * Math.sin(u * 1.86), Math.cos(u * 1.86), Math.cos(a) * Math.sin(u * 1.86)];
      const wave = fbm(x * 5, y * 6, z * 5, 5);
      const eye = socket(u, v);
      const dark = smoothstep(1.05, 0.7, eye) * (1 - inner);
      const hem = smoothstep(0.955, 1, u);
      // Where the cloud lights up from inside when it is struck.
      const crack = smoothstep(0.09, 0.02, cells(x * 4 + wave * 1.5, y * 4, z * 4).edge) * smoothstep(0, 0.35, noise(x * 2 + 5, y * 2, z * 2));
      let color = mixed(mixed(CLOUD, PALE, smoothstep(-0.25, 0.55, wave) * (1 - inner * 0.6)), VIOLET, smoothstep(0.5, 0.95, u) * 0.75);
      color = mixed(color, INK, dark);
      color = mixed(color, SPARK, hem * 0.35);
      return { color, glow: Math.max(crack * 0.5 * (1 - dark), hem * 0.3), thin: 0.75 * (1 - dark), kind: KIND.FIN, size: (HEMS * 2) / 255 };
    },
    skin: (u, v) => { const k = smoothstep(0.45, 0.95, u); return [['bell', 1 - k], ...around(v).map(([n, w]) => [n, w * k])]; },
  });
  // Threads like rain.
  for (let k = 0; k < THREADS; k++) {
    const v = (k + 0.5) / THREADS;
    const top = dome(0.985, v, 0);
    const long = 17 + 13 * Math.abs(Math.sin(k * 2.39));
    const names = [0, 1, 2].map((i) => s.bone(`thread${k}_${i}`, [top[0], top[1] - (i * long) / 3, top[2]], i ? `thread${k}_${i - 1}` : hems[Math.round(v * HEMS) % HEMS], 'threads'));
    for (const off of fine > 0.6 ? [-1, 0, 1] : [0]) tube(s, {
      rows: grid(20), columns: 3, spot: (u) => [top[0] + off * 1.1 + 0.5 * Math.sin(u * 5 + k + off), top[1] + 0.6 - u * long * (1 - 0.2 * Math.abs(off)), top[2] + 0.4 * Math.cos(u * 4 + k)],
      radius: (u) => lerp(0.24, 0.05, u) + 0.12 * smoothstep(0.75, 1, Math.sin(u * 46 + k)), paint: (u) => ({ color: mixed(PALE, VIOLET, 0.3 + u * 0.5), glow: 0.35 * smoothstep(0.75, 1, Math.sin(u * 46 + k)), thin: 0.8, kind: KIND.WET }), skin: (u) => along(names, u * 2.7),
    });
  }

  /* ---------- the throat ---------- */
  s.bone('throat', [0, 0, 0], 'body');
  const folds = (x, y, z) => 0.55 * Math.sin(Math.atan2(x, z) * 9 + y * 0.35 + noise(x * 0.3, y * 0.3, z * 0.3) * 2);
  const mass = blend(2.4, egg(0, 4, -1, 14, 5.5, 13), egg(0, -2.5, 1, 8, 6.5, 7), egg(0, -6, 4, 5, 4.2, 4.6), mirrored(limb([4, -3, 2], [8.5, -9.4, 2], 2.4, 1.7)), limb([0, -7, 2], [0, -9.6, 2.6], 2.4, 1.7));
  // Slits like closed eyes above the heart, one over the other.
  const slits = mirrored((x, y, z) => Math.min(...[0, 1, 2].map((i) => Math.max(Math.abs(y + 1.6 - i * 1.7 - 0.25 * (x - 3)) - 0.22, Math.abs(x - 3.6 - i * 0.9) - 1.7, 3 - z))));
  const flesh = (x, y, z) => carve(mass(x, y, z) + folds(x, y, z), slits(x, y, z), 0.3);
  s.flesh({
    field: flesh, relief: (x, y, z) => flesh(x, y, z) + 0.35 * fbm(x * 0.9, y * 0.9, z * 0.9, 4), size: 0.6 / fine, reach: 1.8, min: [-16, -13, -15], max: [16, 11, 13], skin: () => [['throat', 1]],
    paint: ([x, y, z]) => {
      const wave = fbm(x * 0.4, y * 0.5, z * 0.4, 4);
      const lid = smoothstep(0.5, 0, slits(x, y, z));
      return { color: mixed(mixed(mixed(SKIN, FLESH, 0.5 + wave * 1.5), INK, smoothstep(0, -0.5, folds(x, y, z)) * 0.6), SPARK, lid * 0.6), glow: lid * 0.4, thin: 0.3, kind: KIND.SKIN };
    },
  });
  // Broad ragged veils behind it.
  for (let k = 0; k < 7; k++) {
    const x0 = (k - 3) * 4.4;
    const z0 = -5 - 3 * Math.abs(Math.sin(k * 2));
    const names = [0, 1, 2, 3].map((i) => s.bone(`veil${k}_${i}`, [x0, -1 - i * 6, z0], i ? `veil${k}_${i - 1}` : 'throat', 'threads'));
    s.sheet({
      rows: grid(40), columns: grid(7),
      at: (u, v) => { const w = lerp(3.1, 0.5, u) * (v - 0.5) * 2; const frill = Math.sin(u * 44 + k * 2) * 0.9 * Math.abs(v - 0.5) * 2 * (1 - 0.5 * u); return [x0 + w, 0 - u * 25, z0 + frill + 1.3 * Math.sin(u * 4 + k)]; },
      paint: (u, v) => ({ color: mixed(mixed(FLESH, VIOLET, u), PALE, Math.abs(v - 0.5) * 0.9), glow: 0.06, thin: 0.85, kind: KIND.WET }), skin: (u) => along(names, u * 3.7),
    });
  }

  /* ---------- arms, knots, lamps, heart ---------- */
  [-12, -4.2, 4.2, 12].forEach((x, i) => {
    const end = [x, i % 3 ? -18 : -16, i % 3 ? 7 : 5];
    const root = [x * 0.72, 0, 1];
    const spot = (u) => [lerp(root[0], end[0], u) + 1.3 * Math.sin(u * Math.PI * 2) * Math.sign(x), lerp(root[1], end[1], u), lerp(root[2], end[2], u ** 1.5) + 2 * Math.sin(u * Math.PI)];
    const names = [0, 1, 2, 3].map((n) => s.bone(`arm${i}_${n}`, spot(n / 4), n ? `arm${i}_${n - 1}` : 'throat', 'arms'));
    tube(s, {
      rows: grid(44), columns: grid(12), spot, radius: (u, v) => lerp(1.35, 0.8, u) * (1 + 0.16 * Math.sin(u * 52) + 0.12 * Math.cos(v * TAU * 5)) + 0.5 * smoothstep(0.86, 1, u),
      paint: (u, v) => ({ color: mixed(mixed(SKIN, FLESH, 0.5 + 0.7 * noise(u * 14, v * 5, i)), PALE, 0.35 * smoothstep(0.4, 1, Math.sin(u * 52))), kind: KIND.SKIN }), skin: (u) => along(names, u * 4),
    });
    for (let j = 0; j < 16; j++) { // hooks on the inner side
      const u = 0.15 + j * 0.05;
      const p = spot(u);
      thorn(s, { at: [p[0] + (j % 2 ? 0.6 : -0.6), p[1], p[2] + 0.8], to: [p[0] + (j % 2 ? 1.1 : -1.1), p[1] - 0.5, p[2] + 2.3], radius: 0.26, bone: names[Math.min(3, Math.floor(u * 4))], color: SKIN, tip: BONE, rows: grid(4), columns: 5, kind: KIND.WET });
    }
    bud(s, `knot${i}`, end, 2, 4, names[3], fine);
    for (let j = 0; j < 3; j++) tube(s, { // what is left of its fingers
      rows: grid(16), columns: 4, spot: (u) => [end[0] + (j - 1) * (0.9 + u * 1.6), end[1] - 1.4 - u * (5 + j), end[2] - 0.6 + Math.sin(u * 6 + j)], radius: (u) => 0.3 * (1 - u) + 0.03,
      paint: (u) => ({ color: mixed(FLESH, PALE, u * 0.6), thin: 0.5, kind: KIND.WET }), skin: () => [[names[3], 1]],
    });
  });
  [[-8.5, -11.5, 4], [0, -10.8, 4.6], [8.5, -11.5, 4]].forEach((at, i) => bud(s, `lamp${i}`, at, 2.15, 5, 'throat', fine));
  bud(s, 'heart', [0, -6.3, 8.6], 2.9, 6, 'throat', fine);
  return s;
}

function bud(s, name, at, r, n, parent, fine) {
  s.bone(name, at, parent, name);
  s.flesh({
    field: (x, y, z) => egg(...at, r * 0.86, r * 0.92, r * 0.84)(x, y, z) + noise(x * 1.5, y * 1.5, z * 1.5) * 0.18, size: 0.3 / fine, reach: 0.6,
    min: at.map((c) => c - r - 0.4), max: at.map((c) => c + r + 0.4), skin: () => [[name, 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
  });
  petals(s, { name, at, radius: r, n, parent, color: [0.09, 0.05, 0.07], tip: BONE, rows: Math.max(4, Math.round(9 * fine)), columns: Math.max(4, Math.round(8 * fine)) });
}
