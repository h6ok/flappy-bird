/**
 * Wings of moths. They rest spread out like a pinned moth's, in the plane across
 * the view, so that what is painted on them looks at the ship.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { fbm, noise } from './field.js';
import { TAU, mixed } from './kit.js';
import { KIND, along } from './sculpt.js';

/**
 * One wing. The outline runs through `points`, [x, y] seen from the root, from the
 * leading to the trailing edge; `side` mirrors it. `tatter` metres of its rim are frayed.
 * `paint(x, y, u, v)` gets the place on the wing, x outwards.
 */
export function wing(s, { side, root, points, names, rows, columns, tatter = 0, billow = 0.3, seed = 0, rays = 10, paint, thin = 0.55, back = 0, holes = 0 }) {
  const edge = (v) => {
    const t = clamp(v, 0, 1) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(t));
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const f = t - i;
    return [0, 1].map((k) => b[k] + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  };
  const place = (u, v) => {
    const [ex, ey] = edge(v);
    const far = Math.hypot(ex, ey);
    const torn = 1 - (tatter / far) * (0.5 + 0.5 * noise(v * 13, seed, 1) + 0.7 * Math.max(0, noise(v * 31, seed, 4))) * smoothstep(0.02, 0.15, v);
    const r = u * lerp(1, torn, u ** 3);
    return [ex * r, ey * r];
  };
  s.sheet({
    rows, columns, flip: side > 0,
    at: (u, v) => {
      const [x, y] = place(u, v);
      // It bellies out between the veins and bends back towards the rim.
      const z = billow * Math.sin(u * Math.PI) - back * u * u + 0.04 * billow * Math.cos(v * rays * TAU) * u;
      return [root[0] + side * x, root[1] + y, root[2] + z];
    },
    paint: (u, v) => {
      const [x, y] = place(u, v);
      return { thin, kind: KIND.FIN, size: rays / 255, ...paint(x, y, u, v) };
    },
    skin: (u) => along(names, u * (names.length - 0.6)),
    keep: (u, v) => !holes || u < 0.45 || noise(u * 9 + seed, v * 14, 7) < 1 - holes,
  });
}

/** Fur-like bands and dust over a base colour. */
export const velvet = (dark, light, x, y, scale = 1) => {
  const r = Math.hypot(x, y) * scale;
  const wave = fbm(x * 0.9 * scale, y * 0.9 * scale, 2, 3);
  const band = smoothstep(0.2, 0.8, 0.5 + 0.5 * Math.sin(r * 3.1 + wave * 3.5));
  return mixed(dark, light, band * 0.6 + 0.25 * noise(x * 5 * scale, y * 5 * scale, 1));
};

/** Paint of a false eye around x0, y0; `at` 0 in the middle .. 1 at its rim, more outside. */
export function falseEye(color, at, { pale, iris, dark }) {
  if (at > 1.25) return { color, glow: 0 };
  let c = mixed(color, dark, smoothstep(1.25, 1.05, at));
  c = mixed(c, pale, smoothstep(1.02, 0.96, at));
  c = mixed(c, dark, smoothstep(0.84, 0.78, at));
  c = mixed(c, iris, smoothstep(0.7, 0.6, at));
  c = mixed(c, dark, smoothstep(0.42, 0.32, at));
  return { color: c, glow: 0.45 * smoothstep(0.7, 0.55, at) * smoothstep(0.3, 0.42, at) };
}

/** Feathered feelers: a bent shaft with a comb on both sides. */
export function feeler(s, { at, to, bend, bones, width, color, tip, rows, teeth }) {
  const spot = (u) => at.map((c, k) => lerp(c, to[k], u) + bend[k] * Math.sin(u * Math.PI));
  s.sheet({
    rows: rows * 2, columns: 2,
    at: (u, v) => {
      const p = spot(u);
      const comb = width * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) ** 0.6 * (0.55 + 0.45 * Math.abs(Math.sin(u * teeth * Math.PI)));
      return [p[0] + (v - 0.5) * 2 * comb * 0.8, p[1] + Math.abs(v - 0.5) * comb * 0.9, p[2] - Math.abs(v - 0.5) * comb * 0.5];
    },
    paint: (u, v) => ({ color: mixed(color, tip, Math.abs(v - 0.5) * 2), thin: 0.8, kind: KIND.WET }),
    skin: (u) => along(bones, u * (bones.length - 0.5)),
  });
}
