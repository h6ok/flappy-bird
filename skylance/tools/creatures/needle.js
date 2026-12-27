/** Needle: a slim silver hunter, all snout and speed, with a sail that shows above the water. */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, carve, chain, egg, fbm, mirrored } from './field.js';
import { TAU, lids, mixed, thorn } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const STEEL = [0.03, 0.07, 0.13];
const SILVER = [0.55, 0.64, 0.7];
const VIOLET = [0.2, 0.05, 0.3];
const CRIMSON = [0.42, 0.03, 0.05];
const INK = [0.008, 0.01, 0.02];
const SPINE = Array.from({ length: 8 }, (_, i) => `spine${i}`);
const FRONT = 1.4;
const STEP = 0.75;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  SPINE.forEach((name, i) => s.bone(name, [0, 0, FRONT - i * STEP], null));
  s.bone('jaw', [0, -0.18, 1.7], 'spine0');
  const onSpine = (p) => along(SPINE, clamp((FRONT - p[2]) / STEP, 0, 7));
  const trunk = chain([[0, 0, 2.2, 0.26], [0, 0.03, 1.2, 0.46], [0, 0.02, -0.4, 0.5], [0, 0, -2.4, 0.28], [0, 0, -3.9, 0.1]], 0.5);
  const snout = blend(0.15, chain([[0, 0.04, 2, 0.24], [0, 0.03, 3.2, 0.12], [0, 0, 5.1, 0.03]], 0.2), chain([[0, -0.22, 1.7, 0.2], [0, -0.2, 2.9, 0.09], [0, -0.17, 4.1, 0.03]], 0.2));
  const gape = (x, y, z) => Math.max(Math.abs(y + 0.09) - 0.015 - 0.03 * smoothstep(2, 4, z), 1.75 - z);
  const sockets = mirrored(ball(0.36, 0.13, 1.85, 0.17));
  const body = (x, y, z) => carve(carve(blend(0.3, (a, b, c) => trunk(a * 1.45, b, c) / 1.25, snout)(x, y, z), gape(x, y, z), 0.04), sockets(x, y, z), 0.05);
  s.flesh({
    field: body, relief: (x, y, z) => body(x, y, z) + fbm(x * 8, y * 8, z * 3, 3) * 0.012, size: 0.075 / fine, reach: 0.3, min: [-0.7, -0.75, -4.15], max: [0.7, 0.75, 5.3],
    skin: (p) => {
      const j = smoothstep(0, -0.1, p[1] + 0.09) * smoothstep(1.6, 2, p[2]);
      return [['jaw', j], ...onSpine(p).map(([name, w]) => [name, w * (1 - j)])];
    },
    paint: ([x, y, z]) => {
      const wave = fbm(x * 3, y * 4, z * 1.2, 3);
      let color = mixed(SILVER, STEEL, smoothstep(-0.12, 0.22, y + wave * 0.15));
      // Torn bars, like light through waves.
      color = mixed(color, INK, smoothstep(0.35, 0.7, Math.sin(z * 6.5 + wave * 4 + y * 3)) * smoothstep(-0.25, 0.1, y) * 0.8);
      color = mixed(color, CRIMSON, smoothstep(0.05, 0, Math.abs(gape(x, y, z))) * smoothstep(3.6, 1.8, z) * 0.9);
      const lights = smoothstep(0.09, 0.04, Math.hypot(((z * 2.2 + 40) % 1 - 0.5) / 2.2, y + 0.02)) * smoothstep(1.2, 0.8, z) * smoothstep(-3.8, -3, z);
      return { color: mixed(color, [0.65, 0.85, 1], lights), glow: lights * 0.7, kind: KIND.SKIN };
    },
  });
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    const at = [side * 0.3, 0.13, 1.86];
    s.bone(`eye${S}`, at, 'spine0', 'eyes');
    s.eye({ at, radius: 0.16, look: [side * 0.8, 0.1, 0.6], on: `eye${S}`, color: [0.75, 0.8, 0.12], glow: 0.8, detail: grid(9) });
    lids(s, { eye: `eye${S}`, at, radius: 0.16, yaw: side * 0.93, parent: 'spine0', color: STEEL, open: 0.6 });
    for (let i = 0; i < 9; i++) {
      const z = 2.1 + i * 0.22;
      const x = side * lerp(0.17, 0.05, i / 9);
      thorn(s, { at: [x, -0.05, z], to: [x * 1.25, -0.24 - 0.07 * (i % 3), z + 0.02], radius: 0.022, bone: 'spine0', color: [0.7, 0.7, 0.6], rows: 2, columns: 3, kind: KIND.WET });
      thorn(s, { at: [x, -0.14, z - 0.1], to: [x * 1.25, 0.06 + 0.06 * (i % 2), z - 0.08], radius: 0.02, bone: 'jaw', color: [0.7, 0.7, 0.6], rows: 2, columns: 3, kind: KIND.WET });
    }
    // Long pectoral blades that spread in the leap.
    const names = [0, 1, 2].map((i) => s.bone(`wing${S}${i}`, [side * (0.3 + i * 0.75), -0.1, 0.7 - i * 0.35], i ? `wing${S}${i - 1}` : 'spine1'));
    s.sheet({
      rows: grid(14), columns: grid(24), flip: side > 0,
      at: (u, v) => {
        const a = lerp(0.12, -1.25, v);
        const r = lerp(2.9, 0.9, v ** 0.7) * u * (1 - 0.1 * Math.abs(Math.sin(v * 8 * Math.PI)));
        return [side * (0.28 + Math.cos(a) * r), -0.1 + 0.22 * u, 0.75 + Math.sin(a) * r - v * 0.5];
      },
      paint: (u, v) => ({ color: mixed(mixed(STEEL, VIOLET, u * 1.3), CRIMSON, smoothstep(0.6, 1, u + 0.2 * Math.sin(v * 30))), glow: smoothstep(0.94, 1, u) * 0.3, thin: 1, kind: KIND.FIN, size: 8 / 255 }),
      skin: (u) => along(names, u * 2.4),
    });
  }
  // The sail and the tail.
  const sail = [0, 1].map((i) => s.bone(`sail${i}`, [0, 0.42 + i * 0.7, 0.3 - i * 0.3], i ? 'sail0' : 'spine2'));
  s.sheet({
    rows: grid(12), columns: grid(40),
    at: (u, v) => {
      const z = lerp(1.0, -2.2, v);
      const tall = 1.75 * Math.sin((0.12 + v * 0.88) * Math.PI) ** 0.8 * (1 - 0.35 * v) * (1 - 0.12 * Math.abs(Math.sin(v * 13 * Math.PI)) * u);
      return [Math.sin(v * 13 * TAU) * 0.012 * u, 0.36 - v * 0.12 + tall * u, z - tall * u * 0.45];
    },
    paint: (u, v) => ({ color: mixed(mixed(STEEL, VIOLET, u * 1.2), INK, smoothstep(0.4, 0.8, Math.sin(v * 40 + u * 9)) * 0.6), glow: smoothstep(0.93, 1, u) * 0.35, thin: 1, kind: KIND.FIN, size: 13 / 255 }),
    skin: (u, v, p) => [...along(sail, u * 1.6).map(([name, w]) => [name, w * smoothstep(0, 0.3, u)]), ...onSpine(p).map(([name, w]) => [name, w * (1 - smoothstep(0, 0.3, u))])],
  });
  for (const way of [1, -1]) {
    s.sheet({
      rows: grid(10), columns: grid(14),
      at: (u, v) => {
        const a = lerp(1.1, 0.05, v) * way;
        const r = lerp(2.1, 0.7, v) * u;
        return [0, Math.sin(a) * r, -3.7 - Math.cos(a) * r * 0.85];
      },
      paint: (u) => ({ color: mixed(STEEL, CRIMSON, smoothstep(0.3, 1, u)), glow: smoothstep(0.93, 1, u) * 0.3, thin: 1, kind: KIND.FIN, size: 6 / 255 }),
      skin: () => [['spine7', 1]],
    });
  }
  return s;
}
