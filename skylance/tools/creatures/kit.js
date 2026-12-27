/** Shapes several creatures share. */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { KIND } from './sculpt.js';

export const TAU = Math.PI * 2;
export const mixed = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));

const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
export const unit = (v) => v.map((c) => c / (Math.hypot(...v) || 1));

/**
 * A round, tapering body along `spot(u)`; `radius(u, v)`. `paint(u, v)` and
 * `skin(u)` as in `sheet`.
 */
export function tube(s, { rows, columns, spot, radius, paint, skin }) {
  const frame = (u) => {
    const e = 0.02;
    const [a, b] = [spot(Math.max(0, u - e)), spot(Math.min(1, u + e))];
    const f = unit(b.map((c, k) => c - a[k]));
    const side = unit(cross(f, Math.abs(f[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    return [side, cross(side, f)];
  };
  s.sheet({
    rows, columns, closed: true,
    at: (u, v) => {
      const c = spot(u);
      const [side, up] = frame(u);
      const r = radius(u, v);
      return c.map((x, k) => x + (side[k] * Math.cos(v * TAU) + up[k] * Math.sin(v * TAU)) * r);
    },
    paint, skin,
  });
}

/** A straight or bent thorn. */
export function thorn(s, { at, to, radius, bend = [0, 0, 0], bone, color, tip = color, rows = 4, columns = 5, kind = KIND.CORAL }) {
  tube(s, {
    rows, columns,
    spot: (u) => at.map((c, k) => lerp(c, to[k], u) + bend[k] * Math.sin(u * Math.PI)),
    radius: (u) => radius * (1 - u) ** 0.8,
    paint: (u) => ({ color: mixed(color, tip, u), kind }),
    skin: () => [[bone, 1]],
  });
}

/** Two lids over an eye that looks `yaw` to the side; see `turnLid` in view/creatures/motion.js. */
export function lids(s, { eye, at, radius, yaw, parent, color, rows = 5, columns = 12, open = 0.9, kind = KIND.WET, part, flat = 1 }) {
  for (const [name, way] of [['Up', 1], ['Low', -1]]) {
    const bone = s.bone(`${eye}Lid${name}`, at, parent, part);
    s.sheet({
      rows, columns, flip: way < 0,
      at: (u, v) => {
        const a = lerp(open, 2.1, u) * way;
        const b = (v - 0.5) * Math.PI;
        const r = radius * 1.09;
        const [x, y, z] = [Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * Math.cos(b) * r * flat];
        return [at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), at[1] + y, at[2] - x * Math.sin(yaw) + z * Math.cos(yaw)];
      },
      paint: (u) => ({ color: mixed(color, [0.01, 0.01, 0.02], smoothstep(0.3, 0, u) * 0.5), kind }),
      skin: () => [[bone, 1]],
    });
  }
}
