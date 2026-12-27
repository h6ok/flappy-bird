/** Shrike: a black bird that never was one. Knives for feathers, a hooked beak, and where the eyes should be, nothing. */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { blend, carve, chain, egg, fbm, mirrored, limb, noise } from './field.js';
import { mixed, thorn, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const PITCH = [0.012, 0.012, 0.018];
const SLATE = [0.07, 0.08, 0.11];
const BONE = [0.5, 0.45, 0.34];
const GUM = [0.3, 0.02, 0.03];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('body', [0, 0, 0]);
  s.bone('head', [0, 0.12, 0.75], 'body');
  s.bone('jaw', [0, 0.0, 1.05], 'head');
  const trunk = blend(0.3, chain([[0, 0.05, 1.35, 0.27], [0, 0.12, 0.9, 0.3], [0, 0, 0.2, 0.42], [0, 0.02, -0.7, 0.3], [0, 0.05, -1.5, 0.1]], 0.3),
    // Heavy bones where the wings grow; a brow ridge with nothing under it.
    mirrored(limb([0.1, 0.12, 0.4], [0.75, 0.1, 0.25], 0.26, 0.16)), mirrored(limb([0.05, 0.36, 1.45], [0.27, 0.28, 0.95], 0.06, 0.09)));
  const sockets = mirrored(egg(0.23, 0.17, 1.28, 0.1, 0.08, 0.16));
  const rags = (x, y, z) => 0.06 * Math.abs(noise(x * 5, y * 5, z * 2.2)) + 0.03 * fbm(x * 9, y * 9, z * 4, 2);
  const body = (x, y, z) => carve(trunk(x, y, z) - rags(x, y, z), sockets(x, y, z), 0.05);
  s.flesh({
    field: body, size: 0.085 / fine, reach: 0.3, min: [-1.1, -0.65, -1.8], max: [1.1, 0.75, 1.8],
    skin: ([, , z]) => { const h = smoothstep(0.55, 1, z); return [['head', h], ['body', 1 - h]]; },
    paint: ([x, y, z]) => ({ color: mixed(mixed(PITCH, SLATE, 0.5 + 0.6 * noise(x * 4, y * 4, z * 1.5)), [0, 0, 0], smoothstep(0.09, 0, sockets(x, y, z))), kind: KIND.CORAL }),
  });
  // The beak, open: a long hook above, a shorter one below, saw teeth on both.
  for (const [bone, points, r] of [['head', [[0, 0.16, 1.3], [0, 0.25, 1.95], [0, 0.12, 2.45], [0, -0.22, 2.55]], 0.23], ['jaw', [[0, -0.06, 1.2], [0, -0.13, 1.7], [0, -0.16, 2.05], [0, -0.08, 2.25]], 0.17]]) {
    const spot = (u) => {
      const t = clamp(u, 0, 1) * 3;
      const i = Math.min(2, Math.floor(t));
      const f = t - i;
      const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(3, i + 2)]];
      return b.map((_, k) => b[k] + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k]))));
    };
    tube(s, {
      rows: grid(14), columns: grid(9), spot, radius: (u) => r * (1 - u) ** 0.7 + 0.004,
      paint: (u) => ({ color: mixed(mixed(PITCH, GUM, smoothstep(0.25, 0, u) * 0.6), BONE, smoothstep(0.35, 1, u) * 0.75), kind: KIND.WET }), skin: () => [[bone, 1]],
    });
    for (let i = 0; i < 12; i++) {
      const u = 0.18 + (i >> 1) * 0.115;
      const side = i % 2 ? 1 : -1;
      const p = spot(u);
      const w = r * (1 - u) ** 0.7;
      const way = bone === 'head' ? -1 : 1;
      thorn(s, { at: [side * w * 0.75, p[1] + way * w * 0.55, p[2]], to: [side * w * 0.7, p[1] + way * (w * 0.55 + 0.13), p[2] + 0.02], radius: 0.028, bone, color: BONE, rows: 2, columns: 3, kind: KIND.WET });
    }
  }
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    const names = [0, 1, 2].map((i) => s.bone(`wing${S}${i}`, [side * [0.35, 1.05, 1.75][i], 0.12, [0.3, 0.42, 0.2][i]], i ? `wing${S}${i - 1}` : 'body'));
    const arm = (u) => [side * lerp(0.35, 1.95, u), 0.12 + 0.05 * Math.sin(u * 3), 0.3 + 0.2 * Math.sin(u * Math.PI) - 0.15 * u];
    tube(s, { rows: grid(12), columns: grid(7), spot: arm, radius: (u) => 0.13 * (1 - 0.6 * u), paint: () => ({ color: SLATE, kind: KIND.CORAL }), skin: (u) => along(names, u * 2.2) });
    // Feathers like blades, split and frayed, the last ones as long as the bird.
    const count = 13;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const root = arm(0.08 + t * 0.92);
      const angle = lerp(-1.62, -0.2, t ** 1.5);
      const length = lerp(0.95, 1.95, t ** 0.8) * (1 + 0.14 * Math.sin(i * 5.3));
      const wide = lerp(0.2, 0.13, t);
      s.sheet({
        rows: grid(9), columns: 2,
        at: (u, v) => {
          const w = wide * (0.35 + 0.65 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.9)) * (1 - u ** 5) * (v - 0.5) * 2;
          const bend = angle - 0.28 * u * u;
          return [root[0] + side * (Math.cos(bend) * length * u - Math.sin(bend) * w), root[1] + 0.05 * Math.cos((v - 0.5) * 3) - 0.1 * u * u + (i % 2) * 0.025, root[2] + Math.sin(bend) * length * u + Math.cos(bend) * w];
        },
        paint: (u, v) => ({ color: mixed(mixed(PITCH, SLATE, smoothstep(0.3, 1, u) * 0.9), BONE, v === 0.5 ? 0.12 : 0), thin: 0.25, kind: KIND.WET }),
        skin: () => along(names, 0.2 + t * 2.1),
      });
    }
  }
  s.bone('tail', [0, 0.05, -1.3], 'body');
  for (let i = -3; i <= 3; i++) {
    s.sheet({
      rows: grid(8), columns: 2,
      at: (u, v) => { const w = 0.11 * (1 - u ** 4) * (v - 0.5) * 2; const a = i * 0.13; return [Math.sin(a) * u * 1.9 + w, 0.05 - 0.02 * Math.abs(i) - 0.12 * u * u, -1.15 - Math.cos(a) * u * (i % 2 ? 1.9 : 1.35)]; },
      paint: (u) => ({ color: mixed(PITCH, SLATE, u), thin: 0.25, kind: KIND.WET }), skin: () => [['tail', 1]],
    });
    if (i && Math.abs(i) < 3) thorn(s, { at: [i * 0.07, -0.35, -0.1], to: [i * 0.16, -0.75, -0.75], bend: [0, -0.12, 0], radius: 0.05, bone: 'body', color: PITCH, tip: BONE });
  }
  return s;
}
