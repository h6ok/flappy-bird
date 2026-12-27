/**
 * Models made of thin shells: caps with real gills, stems, skirts and rags, laid
 * out as bent grids. Crisper than a distance field and with fewer triangles.
 * What the shells hide from each other is measured at the end.
 */
import { mix } from './sculpt.js';

const TAU = Math.PI * 2;
const KEYS = ['position', 'normal', 'thin', 'color', 'shade', 'glow', 'sway', 'amber', 'field', 'index'];
const RAYS = Array.from({ length: 22 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 22) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
});
export const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((c) => c / l);
};
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Two directions across `d`, the first as level as can be. */
export function across(d) {
  const u = unit(cross(d, Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [0, 0, 1]));
  return [u, cross(d, u)];
}

export class Shell {
  constructor() {
    this.mesh = Object.fromEntries(KEYS.map((key) => [key, []]));
  }

  /**
   * A grid bent into a surface.
   * @param {number} wide columns @param {number} long rows
   * @param {(u: number, v: number, column: number) => number[]} at place for 0..1 across and along
   * @param {(u: number, v: number, p: number[], column: number) => { color: number[], glow?: number, sway?: number, thin?: number, amber?: number, field?: number, shade?: number }} look
   * @param {{ closed?: boolean, face?: 'up' | 'down' | 'out' }} [options] `closed` joins the last column to the first; `face` is where the normals point
   */
  grid(wide, long, at, look, { closed = true, face = 'out' } = {}) {
    const { mesh } = this;
    const from = mesh.position.length / 3;
    const columns = closed ? wide : wide + 1;
    const points = [];
    for (let r = 0; r <= long; r += 1) {
      for (let c = 0; c < columns; c += 1) {
        const [u, v] = [c / wide, r / long];
        const p = at(u, v, c);
        points.push(p);
        mesh.position.push(...p);
        const { color, glow = 0, sway = 0, thin = 0.4, amber = 0, field = 0, shade = 1 } = look(u, v, p, c);
        mesh.color.push(...color);
        mesh.glow.push(glow);
        mesh.sway.push(sway);
        mesh.thin.push(thin);
        mesh.amber.push(amber);
        mesh.field.push(field);
        mesh.shade.push(shade);
      }
    }
    const normals = points.map(() => [0, 0, 0]);
    const add = (a, b, c) => {
      const [p, q, s] = [points[a], points[b], points[c]];
      const n = cross(q.map((v, i) => v - p[i]), s.map((v, i) => v - p[i]));
      if (Math.hypot(...n) < 1e-9) return;
      mesh.index.push(from + a, from + b, from + c);
      for (const i of [a, b, c]) for (let k = 0; k < 3; k += 1) normals[i][k] += n[k];
    };
    for (let r = 0; r < long; r += 1) {
      for (let c = 0; c < wide; c += 1) {
        const d = (c + 1) % columns;
        const [a, b, e, f] = [r * columns + c, r * columns + d, (r + 1) * columns + c, (r + 1) * columns + d];
        add(a, e, b);
        add(b, e, f);
      }
    }
    // Which way round the grid runs depends on the shape, so look at the outcome.
    let sum = 0;
    for (let r = 0; r <= long; r += 1) {
      const row = points.slice(r * columns, (r + 1) * columns);
      const middle = [0, 1, 2].map((k) => row.reduce((s, p) => s + p[k], 0) / columns);
      row.forEach((p, c) => {
        const n = normals[r * columns + c];
        sum += face === 'out' ? n.reduce((s, v, k) => s + v * (p[k] - middle[k]), 0) : n[1] * (face === 'up' ? 1 : -1);
      });
    }
    for (const n of normals) mesh.normal.push(...(Math.hypot(...n) < 1e-9 ? [0, 1, 0] : unit(n.map((v) => (sum < 0 ? -v : v)))));
    return this;
  }

  /** A tube along points. @param {(u: number, v: number) => number} radius */
  tube(path, wide, radius, look) {
    const long = path.length - 1;
    const frames = path.map((_, i) => across(unit(path[Math.min(i + 1, long)].map((v, k) => v - path[Math.max(i - 1, 0)][k]))));
    // Carried along, or the tube would twist where the path turns.
    for (let i = 1; i <= long; i += 1) {
      const [u, v] = frames[i];
      const was = frames[i - 1][0];
      const [a, b] = [was[0] * u[0] + was[1] * u[1] + was[2] * u[2], was[0] * v[0] + was[1] * v[1] + was[2] * v[2]];
      const next = unit(u.map((c, k) => c * a + v[k] * b));
      frames[i] = [next, unit(v.map((c, k) => c * a - u[k] * b))];
    }
    return this.grid(wide, long, (u, v) => {
      const i = Math.round(v * long);
      const a = u * TAU;
      const r = radius(u, v);
      return path[i].map((c, k) => c + (frames[i][0][k] * Math.cos(a) + frames[i][1][k] * Math.sin(a)) * r);
    }, look);
  }

  /** A strip that hangs or stands, seen from both sides. @param {number[]} side half its width as a vector */
  strip(path, side, width, look) {
    const long = path.length - 1;
    return this.grid(1, long, (u, v) => path[Math.round(v * long)].map((c, k) => c + side[k] * (u * 2 - 1) * width(v)), look, { closed: false, face: 'up' });
  }

  /** @param {number} reach metres a shell throws contact shade @param {number} [ground] height below which all is dark */
  finish(reach, ground = -Infinity) {
    const { mesh } = this;
    const cell = reach / 7;
    const full = new Set();
    const key = (x, y, z) => (Math.floor(x / cell) + 512) * 1048576 + (Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512;
    const { position: p, normal: n, index } = mesh;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const size = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]));
      const steps = Math.min(24, Math.ceil(size / cell));
      for (let i = 0; i <= steps; i += 1) {
        for (let j = 0; j <= steps - i; j += 1) {
          const [u, v] = [i / steps, j / steps];
          full.add(key(...[0, 1, 2].map((k) => p[a + k] * (1 - u - v) + p[b + k] * u + p[c + k] * v)));
        }
      }
    }
    for (let i = 0; i < mesh.shade.length; i += 1) {
      const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
      const [nx, ny, nz] = [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]];
      let [hidden, weight] = [0, 0];
      for (const [dx, dy, dz] of RAYS) {
        const facing = dx * nx + dy * ny + dz * nz;
        if (facing < 0.12) continue;
        weight += facing;
        for (let d = cell * 2.2; d < reach; d += cell) {
          const [px, py, pz] = [x + dx * d + nx * cell, y + dy * d + ny * cell, z + dz * d + nz * cell];
          if (py > ground && !full.has(key(px, py, pz))) continue;
          hidden += facing * (1 - (d / reach) ** 2);
          break;
        }
      }
      mesh.shade[i] *= 1 - Math.min(0.9, (hidden / (weight || 1)) * 0.95);
    }
    return mesh;
  }
}

/** A curve through a few points, as `count + 1` points. */
export function curve(points, count) {
  const last = points.length - 1;
  return Array.from({ length: count + 1 }, (_, n) => {
    const t = (n / count) * last;
    const i = Math.min(Math.floor(t), last - 1);
    const f = t - i;
    const [a, b, c, d] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, last)]];
    return b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * f * f + (3 * v - a[k] - 3 * c[k] + d[k]) * f * f * f));
  });
}
export const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
