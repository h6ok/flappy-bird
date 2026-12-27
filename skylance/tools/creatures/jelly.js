/** Jelly: a bell of glass with a clover of light in it, frilled arms and long threads. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { fbm, noise } from './field.js';
import { TAU, mixed, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const GLASS = [0.3, 0.42, 0.75];
const VIOLET = [0.34, 0.12, 0.62];
const PEARL = [0.85, 0.88, 1];
const GOLD = [1, 0.62, 0.28];
export const SECTORS = 8;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('bell', [0, 0, 0]);
  const rims = Array.from({ length: SECTORS }, (_, k) => {
    const a = (k / SECTORS) * TAU;
    return s.bone(`rim${k}`, [Math.sin(a) * 1.35, 0.25, Math.cos(a) * 1.35], 'bell');
  });
  const around = (v) => {
    const t = v * SECTORS;
    const i = Math.floor(t);
    const f = t - i;
    const w = f * f * (3 - 2 * f);
    return [[rims[i % SECTORS], 1 - w], [rims[(i + 1) % SECTORS], w]];
  };
  // `u` from the top of the bell to its hem; inner = the lining.
  const dome = (u, v, inner) => {
    const a = v * TAU;
    const b = u * 1.95;
    const lobe = 1 + 0.05 * Math.cos(a * 16) * smoothstep(0.5, 1, u);
    const r = Math.sin(b) * (2 - inner * 0.22) * lobe * (1 + 0.1 * smoothstep(0.75, 1, u));
    return [Math.sin(a) * r, Math.cos(b) * (1.65 - inner * 0.3) + 0.35 - 0.12 * smoothstep(0.85, 1, u) * Math.cos(a * 16), Math.cos(a) * r];
  };
  for (const inner of [0, 1]) {
    s.sheet({
      rows: grid(20), columns: grid(64), closed: true, flip: inner > 0,
      at: (u, v) => dome(u, v, inner),
      paint: (u, v) => {
        const veil = fbm(u * 4, Math.sin(v * TAU) * 3, Math.cos(v * TAU) * 3, 3);
        const freckles = smoothstep(0.35, 0.6, noise(u * 13, Math.sin(v * TAU) * 8, Math.cos(v * TAU) * 8));
        let color = mixed(GLASS, VIOLET, smoothstep(0.2, 0.9, u + veil * 0.3));
        color = mixed(color, GOLD, freckles * 0.5 * (1 - inner) * smoothstep(0.9, 0.3, u));
        const hem = smoothstep(0.93, 1, u);
        // Light from the clover inside shines through the glass: four loops round the top.
        const a = (((v * 4) % 1) - 0.5) * (TAU / 4);
        const loop = Math.abs(Math.hypot(u * Math.cos(a) - 0.27, u * Math.sin(a) * 1.15) - 0.13);
        const clover = smoothstep(0.075, 0.02, loop) * (1 - inner);
        color = mixed(mixed(color, [0.02, 0.02, 0.1], smoothstep(0.75, 0.4, u) * 0.55 * (1 - inner)), [1, 0.5, 0.3], clover);
        return { color: mixed(color, PEARL, hem * 0.6), glow: Math.max(hem * 0.5, clover * 0.8, 0.12), thin: 1, kind: KIND.FIN, size: 16 / 255 };
      },
      skin: (u, v) => {
        const k = smoothstep(0.35, 0.95, u);
        return [['bell', 1 - k], ...around(v).map(([name, w]) => [name, w * k])];
      },
    });
  }
  // The clover: four loops of light under the top.
  s.bone('clover', [0, 0.9, 0], 'bell', 'clover');
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    tube(s, {
      rows: grid(16), columns: grid(6),
      spot: (u) => {
        const b = u * TAU * 0.86 + 0.44;
        const [x, z] = [0.72 - Math.cos(b) * 0.44, Math.sin(b) * 0.4];
        return [Math.sin(a) * x + Math.cos(a) * z, 1.0 + 0.1 * Math.cos(b), Math.cos(a) * x - Math.sin(a) * z];
      },
      radius: () => 0.13,
      paint: () => ({ color: [1, 0.55, 0.32], glow: 0.95, kind: KIND.WET }),
      skin: () => [['clover', 1]],
    });
  }
  // Frilled arms from the middle.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const names = [0, 1, 2, 3].map((i) => s.bone(`arm${k}_${i}`, [Math.sin(a) * 0.35, -0.1 - i * 0.95, Math.cos(a) * 0.35], i ? `arm${k}_${i - 1}` : 'bell'));
    s.sheet({
      rows: grid(26), columns: grid(6),
      at: (u, v) => {
        const wide = (0.5 * (1 - u) + 0.14) * (v - 0.5) * 2;
        const frill = Math.sin(u * 42 + k * 2) * 0.17 * Math.abs(v - 0.5) * 2 * (1 - u * 0.6);
        const out = 0.35 + 0.25 * Math.sin(u * 3);
        return [Math.sin(a) * (out + frill) + Math.cos(a) * wide, 0.35 - u * 4, Math.cos(a) * (out + frill) - Math.sin(a) * wide];
      },
      paint: (u, v) => ({ color: mixed(mixed(VIOLET, PEARL, Math.abs(v - 0.5) * 1.7), GOLD, smoothstep(0.4, 0, u) * 0.4), glow: 0.2 + 0.25 * Math.abs(v - 0.5), thin: 1, kind: KIND.WET }),
      skin: (u) => along(names, u * 3.6),
    });
  }
  // Threads from the hem.
  for (let k = 0; k < SECTORS; k++) {
    const a = (k / SECTORS) * TAU;
    const at = [Math.sin(a) * 1.95, -0.25, Math.cos(a) * 1.95];
    const names = [0, 1, 2].map((i) => s.bone(`thread${k}_${i}`, [at[0], at[1] - i * 1.7, at[2]], i ? `thread${k}_${i - 1}` : rims[k]));
    for (const off of fine > 0.6 ? [-0.1, 0.12] : [0]) {
      const b = a + off * 2;
      tube(s, {
        rows: grid(20), columns: 3,
        spot: (u) => [Math.sin(b) * 1.95 + Math.sin(u * 5 + k) * 0.1, -0.2 - u * (5.2 + off * 6), Math.cos(b) * 1.95],
        radius: (u, v) => lerp(0.045, 0.02, u) + (0.04 * smoothstep(0.6, 1, Math.sin(u * 60))),
        paint: (u) => ({ color: mixed(GLASS, VIOLET, u * 0.7), glow: 0.25 + 0.4 * smoothstep(0.6, 1, Math.sin(u * 60)), thin: 1, kind: KIND.WET }),
        skin: (u) => along(names, u * 2.7),
      });
    }
  }
  return s;
}
