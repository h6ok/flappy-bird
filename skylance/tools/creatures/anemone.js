/** Anemone: a muscular foot on a lump of dead coral, a crown of arms in three rings, and a gullet that glows. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { blend, egg, fbm, noise } from './field.js';
import { TAU, mixed, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const WINE = [0.2, 0.02, 0.1];
const RUST = [0.5, 0.12, 0.06];
const SAND = [0.62, 0.5, 0.34];
const VIOLET = [0.2, 0.09, 0.45];
const CREAM = [0.92, 0.82, 0.62];
const GHOST = [0.72, 0.8, 1];
const HEART = [0.6, 0.02, 0.22];
export const ARMS = 12;
export const JOINTS = 3;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('foot', [0, -1.7, 0]);
  s.bone('trunk', [0, -0.6, 0], 'foot');
  s.bone('crown', [0, 1, 0.15], 'trunk');
  s.bone('gullet', [0, 1.35, 0.15], 'crown', 'gullet');

  const rock = blend(0.5, egg(0, -2.4, 0, 2.5, 1.1, 2.2), egg(1.4, -2.2, 0.9, 1.1, 0.8, 1), egg(-1.5, -2.3, -0.5, 1.2, 0.9, 1.1));
  s.flesh({
    field: (x, y, z) => rock(x, y, z) + fbm(x * 1.4, y * 1.4, z * 1.4, 3) * 0.35, size: 0.3 / fine, reach: 0.7, min: [-3.2, -3.8, -3], max: [3.2, -1, 3],
    skin: () => [['foot', 1]],
    paint: ([x, y, z]) => ({ color: mixed([0.05, 0.05, 0.06], SAND, smoothstep(-2.6, -1.3, y) * (0.45 + 0.4 * noise(x * 2, y * 2, z * 2))), kind: KIND.CORAL }),
  });
  // The foot: folds that run up to a rolled collar, with sticky warts in rows.
  s.sheet({
    rows: grid(22), columns: grid(40), closed: true,
    at: (u, v) => {
      const a = v * TAU;
      const fold = Math.cos(a * 14) * 0.05 * (1 - u * 0.5);
      const r = lerp(1.55, 1.12, smoothstep(0, 0.55, u)) + 0.42 * smoothstep(0.6, 0.95, u) + fold + 0.12 * Math.max(0, noise(a * 3, u * 9, 1));
      return [Math.sin(a) * r, lerp(-1.9, 1.05, u) - 0.12 * smoothstep(0.93, 1, u), Math.cos(a) * r + u * 0.15];
    },
    paint: (u, v) => {
      const stripe = smoothstep(-0.2, 0.7, Math.cos(v * TAU * 14 + noise(v * 9, u * 5, 2)));
      const color = mixed(mixed(WINE, RUST, stripe * 0.8), CREAM, smoothstep(0.85, 1, u) * 0.6);
      return { color, thin: 0.5, kind: KIND.WET };
    },
    skin: (u) => along(['foot', 'trunk', 'crown'], u * 2),
  });
  // The disc with the mouth in the middle.
  s.sheet({
    rows: grid(9), columns: grid(36), closed: true,
    at: (u, v) => {
      const a = v * TAU;
      const r = lerp(1.5, 0.5, u);
      return [Math.sin(a) * r, 0.95 + 0.42 * smoothstep(0, 0.85, u) - 0.75 * smoothstep(0.82, 1, u) + Math.cos(a * 18) * 0.03, 0.15 + Math.cos(a) * r];
    },
    paint: (u, v) => ({ color: mixed(mixed(VIOLET, CREAM, 0.35 + 0.3 * Math.cos(v * TAU * 18)), HEART, smoothstep(0.6, 0.95, u)), glow: smoothstep(0.8, 1, u) * 0.5, thin: 0.6, kind: KIND.WET }),
    skin: () => [['crown', 1]],
  });
  const throat = egg(0, 1.1, 0.15, 0.62, 0.5, 0.62);
  s.flesh({
    field: (x, y, z) => throat(x, y, z) + noise(x * 3, y * 3, z * 3) * 0.07, size: 0.17 / fine, reach: 0.4, min: [-0.9, 0.3, -0.8], max: [0.9, 1.9, 1.1],
    skin: () => [['gullet', 1]], paint: () => ({ color: HEART, glow: 0.9, kind: KIND.ORGAN }),
  });
  // Arms: three rings; those of one sector share their bones.
  for (let k = 0; k < ARMS; k++) {
    const a = (k / ARMS) * TAU;
    const names = Array.from({ length: JOINTS }, (_, i) => s.bone(`arm${k}_${i}`, [Math.sin(a) * (1.2 + i * 0.95), 1.05 + i * 0.55, 0.15 + Math.cos(a) * (1.2 + i * 0.95)], i ? `arm${k}_${i - 1}` : 'crown'));
    for (const [ring, turn] of [[0, 0], [1, 0.5], [2, 0.25]]) {
      if (ring === 2 && fine < 0.6) continue;
      const b = a + (turn / ARMS) * TAU;
      const long = 2.7 - ring * 0.45 + 0.25 * noise(k * 3.1, ring, 5);
      tube(s, {
        rows: grid(16), columns: grid(7),
        spot: (u) => {
          const out = 1.25 - ring * 0.24 + long * 0.92 * u;
          return [Math.sin(b) * out, 1.0 + ring * 0.12 + long * 0.75 * u - 0.5 * u * u, 0.15 + Math.cos(b) * out];
        },
        radius: (u) => (lerp(0.22, 0.07, u) + 0.05 * smoothstep(0.84, 0.93, u)) * Math.sqrt(Math.max(0, 1 - ((u - 0.93) / 0.07) ** 2 * (u > 0.93 ? 1 : 0))),
        paint: (u) => {
          const band = smoothstep(0.3, 0.8, Math.sin(u * 24 + ring));
          const color = mixed(mixed(VIOLET, CREAM, u * 0.9), WINE, band * 0.45 * (1 - u));
          const tip = smoothstep(0.82, 0.92, u);
          return { color: mixed(color, GHOST, tip), glow: tip * 0.6, thin: 0.9, kind: KIND.WET };
        },
        skin: (u) => along(names, u * (JOINTS - 0.3)),
      });
    }
  }
  return s;
}
