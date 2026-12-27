/**
 * Borer: seventeen metres of blind worm. Its joints hang one under the other from
 * the head; four jaws open like a flower that has only thorns. A mound of soil on a
 * bone of its own runs ahead of it.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { blend, carve, egg, fbm, noise } from './field.js';
import { TAU, mixed, thorn } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const CLAY = [0.2, 0.1, 0.075];
const PALE = [0.36, 0.24, 0.18];
const RUST = [0.07, 0.018, 0.015];
const PITCH = [0.018, 0.012, 0.012];
const GUM = [0.4, 0.03, 0.05];
const TOOTH = [0.66, 0.6, 0.42];
export const JOINT = 2.3;
export const JOINTS = 10;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  const names = Array.from({ length: JOINTS }, (_, i) => s.bone(`joint${i}`, [0, -i * JOINT, 0]));
  const long = (JOINTS - 1) * JOINT;
  // Rings: a thick fold, a deep groove, now and then a plate of old hide.
  const bulge = (y) => Math.abs(Math.sin((y * Math.PI) / 1.15)) ** 0.55;
  const radius = (y, v) => (1.45 + 0.35 * smoothstep(0, -4, y) + 0.4 * (bulge(y) - 0.6) + 0.1 * noise(y * 1.2, v * 7, 3)) * lerp(1, 0.82, smoothstep(-0.9, 0.4, y));
  s.sheet({
    rows: grid(92), columns: grid(26), closed: true,
    at: (u, v) => { const y = lerp(0.35, -long, u); const r = radius(y, Math.abs(v - 0.5)); return [Math.cos(v * TAU) * r, y, Math.sin(v * TAU) * r]; },
    paint: (u, v, [x, y, z]) => {
      const groove = smoothstep(0.55, 0.15, bulge(y));
      const plate = smoothstep(0.1, 0.45, noise(x * 0.7, y * 0.5, z * 0.7 + 4));
      let color = mixed(mixed(CLAY, PALE, 0.5 + 0.5 * noise(x * 1.4, y * 2.2, z * 1.4)), RUST, plate * 0.9);
      color = mixed(color, PITCH, groove * 0.85);
      return { color, thin: (1 - plate) * 0.4, kind: KIND.SKIN };
    },
    skin: (u, v, [, y]) => along(names, -y / JOINT),
  });
  for (let i = 0; i < 54; i++) { // bristles in the grooves
    const y = -0.7 - (i % 18) * 1.15;
    const a = i * 2.4;
    const r = radius(y, 0.2) + 0.05;
    const at = [Math.cos(a) * r, y, Math.sin(a) * r];
    thorn(s, { at, to: [Math.cos(a) * (r + 0.8), y + 0.5, Math.sin(a) * (r + 0.8)], radius: 0.1, bone: names[clamp(Math.round(-y / JOINT), 0, JOINTS - 1)], color: PITCH, tip: TOOTH, rows: 3, columns: 4, kind: KIND.WET });
  }
  // The gullet: a pit of teeth, ring under ring.
  s.sheet({
    rows: grid(8), columns: grid(22), closed: true, flip: true,
    at: (u, v) => { const r = lerp(1.22, 0.25, u ** 1.4); return [Math.cos(v * TAU) * r, 0.4 - u * 2.4, Math.sin(v * TAU) * r]; },
    paint: (u) => ({ color: mixed(GUM, PITCH, u * 1.2), glow: smoothstep(0.35, 0.8, u) * 0.45, kind: KIND.WET }), skin: () => [['joint0', 1]],
  });
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12; i++) {
    const a = ((i + ring * 0.5) / 12) * TAU;
    const r = 1.18 - ring * 0.24;
    const y = 0.35 - ring * 0.42;
    thorn(s, { at: [Math.cos(a) * r, y, Math.sin(a) * r], to: [Math.cos(a) * r * 0.42, y + 0.28, Math.sin(a) * r * 0.42], radius: 0.13, bone: 'joint0', color: TOOTH, tip: [0.8, 0.76, 0.6], rows: 3, columns: 4, kind: KIND.WET });
  }
  // Four jaws; each bone turns about the axis across it.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + TAU / 8;
    const [c, z0] = [Math.cos(a), Math.sin(a)];
    const name = s.bone(`jaw${k}`, [c * 1.25, 0.25, z0 * 1.25], 'joint0');
    const place = (out, up, aside) => [c * out - z0 * aside, up, z0 * out + c * aside];
    s.sheet({
      rows: grid(14), columns: grid(16), closed: true,
      at: (u, v) => {
        const wide = 0.95 * (1 - u ** 1.7) * (0.35 + 0.65 * smoothstep(-0.2, 0.4, u)) + 0.02;
        const b = v * TAU;
        return place(1.25 + 0.55 * Math.sin(u * 2.6) - 0.75 * u * u + Math.cos(b) * wide * 0.32, 0.1 + u * 3.1, Math.sin(b) * wide);
      },
      paint: (u, v, [x, y]) => {
        const inner = smoothstep(0.1, -0.4, Math.cos(v * TAU));
        return { color: mixed(mixed(CLAY, RUST, 0.5 + 0.5 * noise(x * 3, y * 3, k)), mixed(GUM, PITCH, u * 0.6), inner), kind: inner > 0.5 ? KIND.WET : KIND.SKIN };
      },
      skin: () => [[name, 1]],
    });
    for (let i = 0; i < 10; i++) {
      const t = 0.12 + (i >> 1) * 0.18;
      const side = i % 2 ? 1 : -1;
      const wide = 0.95 * (1 - t ** 1.7) * 0.82;
      const out = 1.25 + 0.55 * Math.sin(t * 2.6) - 0.75 * t * t;
      thorn(s, { at: place(out - 0.12, 0.1 + t * 3.1, side * wide), to: place(out - 0.95, 0.35 + t * 3.1, side * wide * 0.75), radius: 0.14, bone: name, color: TOOTH, tip: [0.8, 0.76, 0.6], rows: 3, kind: KIND.WET });
    }
    thorn(s, { at: place(0.98, 2.95, 0), to: place(0.35, 4.1, 0), radius: 0.24, bone: name, color: RUST, tip: TOOTH, kind: KIND.WET });
  }
  // The soil it throws up as it runs, and round its foot.
  s.bone('mound', [0, -long, 0]);
  const heap = blend(0.5, egg(0, 0, 0, 2.7, 1.45, 2.4), egg(0, -0.1, -3.2, 1.9, 1.05, 3.4));
  s.flesh({
    field: (x, y, z) => { const at = y + long; return Math.max(carve(heap(x, at, z), 9, 0.1) + 0.55 * fbm(x * 1.3, at * 1.3, z * 1.3, 3) + 0.25 * noise(x * 3.3, at * 3.3, z * 3.3), -at - 0.7); },
    size: 0.32 / fine, reach: 0.8, min: [-3.4, -long - 1, -7.2], max: [3.4, -long + 2.2, 3.2],
    skin: () => [['mound', 1]],
    paint: ([x, y, z]) => ({ color: mixed([0.07, 0.04, 0.025], [0.2, 0.13, 0.08], 0.5 + 0.7 * noise(x * 2.1, y * 2.1, z * 2.1)), kind: KIND.CORAL }),
  });
  return s;
}
