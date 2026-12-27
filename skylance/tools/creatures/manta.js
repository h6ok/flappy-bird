/** The rays of the storm: one shape, from six metres to a lid over the whole course. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { blend, both, fbm, noise } from './field.js';
import { along } from './sculpt.js';
import { tube, mixed } from './kit.js';
import { KIND } from './sculpt.js';

/** Leading and trailing edge at `a` = 0 on the spine .. 1 at the tip of the wing. */
export const edges = (a, long) => [long * (0.5 - 0.78 * a ** 1.9), long * (-0.42 + 0.62 * a ** 0.75 - 0.6 * a ** 3)];

/**
 * @param {{ half: number, long: number, thick: number, size: number, extra?: Function, paint: Function, relief?: number }} shape
 *   half span, length without tail, thickness on the spine; `extra` is joined to the wings
 */
export function manta(s, { half, long, thick, size, extra, paint, relief = 0.1, cut }) {
  s.bone('body', [0, 0, 0]);
  const wings = {};
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) wings[side] = [0, 1, 2, 3].map((i) => s.bone(`wing${S}${i}`, [side * half * [0.17, 0.4, 0.62, 0.82][i], 0, -long * 0.04 * i], i ? `wing${S}${i - 1}` : 'body'));
  const sheet = (x, y, z) => {
    const a = Math.abs(x) / half;
    if (a > 1.02) return (a - 1) * half + size;
    // The trailing edge is torn into rags.
    const [front, back0] = edges(Math.min(a, 1), long);
    const back = back0 + long * 0.045 * (Math.abs(noise(x * 9 / half, 3, half)) + 0.5 * noise(x * 26 / half, 7, half)) * smoothstep(0.1, 0.3, a);
    const chord = Math.max(front - back, 1e-3);
    const u = (front - z) / chord;
    if (u < 0 || u > 1) return Math.max((u < 0 ? -u : u - 1) * chord * 0.6, size * 0.2) + Math.max(0, Math.abs(y) - thick) * 0.5;
    const deep = thick * (0.08 + 0.92 * (1 - a) ** 1.7) * Math.min(1, 2.4 * Math.sqrt(u) * (1 - u) ** 0.8 + 0.12);
    return (Math.abs(y - 0.12 * thick * Math.sin(a * 5)) - Math.max(deep, size * 0.55)) * 0.75;
  };
  const whole = extra ? blend(thick * 0.45, sheet, extra) : sheet;
  const field = cut ? (x, y, z) => both(whole(x, y, z), -cut(x, y, z), thick * 0.12) : whole;
  const k = 9 / half;
  s.flesh({
    field, size, reach: thick * 0.45,
    relief: (x, y, z) => field(x, y, z) + relief * (fbm(x * k, y * k * 2, z * k, 4) + 0.6 * Math.abs(noise(x * k * 0.7, 2, z * k * 0.7))),
    min: [-half * 1.03, -thick * 2.6, -long * 0.62], max: [half * 1.03, thick * 1.7, long * 0.78],
    skin: ([x]) => { const a = Math.abs(x) / half; const w = smoothstep(0.08, 0.3, a); return [['body', 1 - w], ...along(wings[x < 0 ? -1 : 1], (a - 0.17) / 0.215).map(([n, v]) => [n, v * w])]; },
    paint: (p, n) => paint(p, n, Math.abs(p[0]) / half),
  });
  return wings;
}

/** The whip behind it, with thorns if `thorns` asks for them. */
export function whip(s, { from, long, radius, joints = 6, color, tip, rows, columns }) {
  const names = Array.from({ length: joints }, (_, i) => s.bone(`tail${i}`, [0, from[1], from[2] - (i * long) / joints], i ? `tail${i - 1}` : 'body'));
  tube(s, {
    rows, columns, spot: (u) => [0, from[1], from[2] - u * long], radius: (u, v) => radius * (1 - u) ** 0.75 * (1 + 0.22 * Math.abs(Math.sin(u * 40)) + 0.2 * Math.max(0, Math.cos((v - 0.25) * 6.2832)) ** 3) + 0.02,
    paint: (u, v) => ({ color: mixed(color, tip, 0.5 * smoothstep(0.5, 1, u) + 0.3 * noise(u * 30, v * 3, 1)), kind: KIND.SKIN }), skin: (u) => along(names, u * (joints - 0.4)),
  });
  return names;
}
export const between = (a, b, t) => a.map((c, k) => lerp(c, b[k], t));
