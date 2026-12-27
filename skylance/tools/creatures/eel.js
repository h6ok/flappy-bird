/**
 * Storm eel: twenty-nine metres of muscle in an old hide. A skull all jaw, teeth
 * too long to shut it over, dead white eyes. Behind the skull lies a collar of
 * hide; lightning lifts it, and the gills lie bare.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, carve, chain, egg, fbm, limb, mirrored, noise } from './field.js';
import { TAU, mixed, thorn } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const INK = [0.008, 0.01, 0.016];
const MUD = [0.05, 0.05, 0.05];
const COPPER = [0.19, 0.12, 0.07];
const BELLY = [0.26, 0.23, 0.19];
const GUM = [0.26, 0.02, 0.04];
const TOOTH = [0.62, 0.62, 0.55];
const SPARK = [0.62, 0.74, 1];
const HEART = [1, 0.06, 0.42];
const POINTS = 16;
const SPACING = 1.9;
export const FLAPS = 7;
const girth = (u) => 1.5 * smoothstep(-0.25, 0.12, u) * (1 - 0.75 * smoothstep(0.35, 1, u));

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  const spine = Array.from({ length: POINTS }, (_, i) => s.bone(`spine${i}`, [0, 0, -i * SPACING]));
  s.bone('head', [0, 0.1, 0.6], 'spine0');
  s.bone('jaw', [0, -0.45, 0.9], 'head');
  const long = (POINTS - 1) * SPACING;
  s.sheet({
    rows: grid(150), columns: grid(26), closed: true, flip: true,
    at: (u, v) => {
      const a = v * TAU;
      const r = girth(u) * (1 + 0.05 * noise(u * 40, Math.sin(a) * 2, Math.cos(a) * 2)) * (1 - 0.2 * smoothstep(0.03, 0, u));
      return [Math.sin(a) * r * 0.86, Math.cos(a) * r, -u * long - 0.6];
    },
    paint: (u, v) => {
      const a = v * TAU;
      const wave = fbm(u * 26, Math.sin(a) * 1.6, Math.cos(a) * 1.6, 3);
      const under = smoothstep(-0.55, -0.85, Math.cos(a) + wave * 0.3);
      let color = mixed(mixed(INK, COPPER, smoothstep(0, 0.5, wave)), MUD, 0.3);
      color = mixed(color, BELLY, under * 0.8);
      const row = Math.abs(((u * 34) % 1) - 0.5);
      const light = smoothstep(0.12, 0.05, Math.hypot(row * 0.9, (Math.abs(Math.sin(a)) - 0.97) * 3)) * smoothstep(0.05, 0.1, u) * smoothstep(0.98, 0.9, u);
      return { color: mixed(color, SPARK, light), glow: light * 0.75, kind: KIND.SCALES };
    },
    skin: (u) => along(spine, (u * long + 0.6) / SPACING),
  });
  for (const way of [1, -1]) s.sheet({ // the fin: spines with torn skin between them
    rows: grid(8), columns: grid(150),
    at: (u, v) => {
      const w = lerp(0.12, 1, v);
      const rag = 1 - 0.4 * Math.abs(Math.sin(v * 38 * Math.PI)) * u - 0.35 * Math.max(0, noise(v * 60, way, 2)) * u;
      const tall = (way > 0 ? 1.55 : 0.8) * Math.sin(lerp(0.12, 0.99, v) * Math.PI) ** 0.5 * rag;
      return [0.06 * Math.sin(v * 38 * TAU) * u, way * (girth(w) * 0.93 + tall * u), -w * long - 0.6 - tall * u * 0.7];
    },
    paint: (u, v) => ({ color: mixed(mixed(INK, [0.16, 0.05, 0.06], u), SPARK, smoothstep(0.9, 1, u) * 0.35), glow: smoothstep(0.93, 1, u) * 0.25, thin: 0.9, kind: KIND.FIN, size: 76 / 255 }),
    skin: (u, v) => along(spine, (lerp(0.12, 1, v) * long + 0.6) / SPACING),
  });

  /* ---------- the skull ---------- */
  const upper = blend(0.4, egg(0, 0.42, 1.5, 1.25, 0.85, 1.7), egg(0, 0.35, 3.1, 0.82, 0.5, 1.5), mirrored(limb([0.2, 1.05, 3.3], [1.15, 0.95, 1.4], 0.16, 0.28)), mirrored(limb([0.75, 0.05, 3.2], [1.25, 0.1, 0.9], 0.2, 0.34)));
  const under = blend(0.35, chain([[0, -0.75, 0.7, 0.75], [0, -1.05, 2, 0.6], [0, -0.95, 3.6, 0.5], [0, -0.7, 4.7, 0.3]], 0.5), mirrored(limb([1, -0.6, 0.9], [0.5, -0.75, 4.2], 0.35, 0.25)));
  const palate = egg(0, -0.25, 3, 0.7, 0.32, 2.2);
  const tongue = egg(0, -0.25, 3, 0.55, 0.42, 2);
  const sockets = mirrored(ball(1.02, 0.55, 2.2, 0.36));
  for (const [bone, field, hole] of [['head', upper, palate], ['jaw', under, tongue]]) {
    const cut = (x, y, z) => carve(carve(field(x, y, z), hole(x, y, z), 0.12), bone === 'head' ? sockets(x, y, z) : 9, 0.1);
    s.flesh({
      field: cut, relief: (x, y, z) => cut(x, y, z) + 0.05 * fbm(x * 3, y * 3, z * 3, 4), size: 0.15 / fine, reach: 0.5, min: [-1.8, -1.9, -0.6], max: [1.8, 1.6, 5.4], skin: () => [[bone, 1]],
      paint: ([x, y, z]) => {
        const wave = fbm(x * 1.8, y * 1.8, z * 1.8, 3);
        const inner = smoothstep(0.12, 0, hole(x, y, z));
        const color = mixed(mixed(INK, COPPER, smoothstep(-0.05, 0.5, wave) * 0.8), BELLY, bone === 'jaw' ? smoothstep(-0.9, -1.4, y) * 0.5 : 0);
        return { color: mixed(color, GUM, inner), kind: inner > 0.5 ? KIND.WET : KIND.SKIN };
      },
    });
  }
  for (let i = 0; i < 26; i++) {
    const t = (i >> 1) / 12;
    const side = i % 2 ? 1 : -1;
    const [xu, zu] = [side * lerp(0.95, 0.12, t ** 1.6), lerp(1.5, 4.5, t)];
    const l = 0.55 + 0.75 * Math.abs(Math.sin(i * 1.9 + 0.6)) * smoothstep(0, 0.4, t);
    thorn(s, { at: [xu, 0.02, zu], to: [xu * 1.12, -l, zu + 0.12], bend: [side * 0.08, 0, 0.12], radius: 0.085, bone: 'head', color: TOOTH, rows: grid(5), columns: 5, kind: KIND.WET });
    const [xl, zl] = [side * lerp(0.9, 0.1, t ** 1.6), lerp(1.7, 4.9, t)];
    thorn(s, { at: [xl, -0.65, zl], to: [xl * 1.18, -0.6 + l * 1.15, zl + 0.2], bend: [side * 0.1, 0, 0.14], radius: 0.09, bone: 'jaw', color: TOOTH, rows: grid(5), columns: 5, kind: KIND.WET });
  }
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    s.bone(`eye${S}`, [side * 0.98, 0.55, 2.2], 'head', 'eyes');
    s.eye({ at: [side * 0.9, 0.52, 2.16], radius: 0.3, look: [side * 0.7, 0.1, 0.7], on: `eye${S}`, color: [0.8, 0.84, 0.86], glow: 0.55, detail: grid(10) });
  }
  /* ---------- collar and gills ---------- */
  s.bone('gills', [0, 0, -0.9], 'spine0', 'gills');
  for (let k = 0; k < FLAPS; k++) {
    const a = ((k + 0.5) / FLAPS) * TAU;
    const ray = [Math.sin(a), Math.cos(a)];
    const gill = s.bone(`gill${k}`, [ray[0] * 1, ray[1] * 1.1, -1.1], 'gills', 'gills');
    s.flesh({
      field: (x, y, z) => limb([ray[0] * 0.8, ray[1] * 0.9, -1.4], [ray[0] * 1.15, ray[1] * 1.25, 0.5], 0.55, 0.32)(x, y, z) + 0.1 * Math.sin(z * 9) + 0.05 * noise(x * 3, y * 3, z * 3), size: 0.16 / fine, reach: 0.4,
      min: [-1.9, -2, -2.2], max: [1.9, 2, 1.1], skin: () => [[gill, 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
    });
    const flap = s.bone(`flap${k}`, [ray[0] * 1.35, ray[1] * 1.55, -2.1], 'spine0');
    s.sheet({
      rows: grid(12), columns: grid(10), flip: true,
      at: (u, v) => {
        const b = a + ((v - 0.5) * TAU * 1.18) / FLAPS;
        const w = 1 - 0.35 * u ** 3 * Math.abs(v - 0.5) * 2;
        const r = 1.62 + 0.14 * Math.sin(u * 3) + 0.05 * Math.sin(v * 20);
        return [Math.sin(b) * r * 0.94, Math.cos(b) * r * 1.04, lerp(-2.4, 1.1, u * w) + 0.22 * Math.sin(v * 17) * u];
      },
      paint: (u, v) => ({ color: mixed(mixed(MUD, INK, 0.5 + 0.8 * noise(u * 5, v * 5, k)), GUM, smoothstep(0.8, 1, u) * 0.7), thin: 0.35, kind: KIND.SKIN }), skin: () => [[flap, 1]],
    });
    thorn(s, { at: [ray[0] * 1.55, ray[1] * 1.7, 0.4], to: [ray[0] * 2, ray[1] * 2.15, 1.7], radius: 0.13, bone: flap, color: MUD, tip: TOOTH });
  }
  return s;
}
