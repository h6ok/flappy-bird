/**
 * Turns shapes into one skinned mesh: distance fields (`flesh`), thin fins
 * (`membrane`), long bodies (`tube`) and eyes. A creature rests with its nose
 * towards +Z; every bone rests unrotated at its own position.
 */
import { clamp, smoothstep } from '../../src/core/math.js';

/** Kinds of surface, see `creatures/skin.js`. */
export const KIND = { SKIN: 0, FIN: 1, EYE: 2, WET: 3, CORAL: 4, ORGAN: 5, SCALES: 6 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};

/** Gradient of a field. */
export function slope(field, x, y, z, e = 0.01) {
  return unit([
    field(x + e, y, z) - field(x - e, y, z),
    field(x, y + e, z) - field(x, y - e, z),
    field(x, y, z + e) - field(x, y, z - e),
  ]);
}

/** Weights of a smooth curve through evenly spaced bones; `t` counts in bones. */
export function along(names, t) {
  const last = names.length - 1;
  const at = clamp(t, 0, last);
  const i = Math.min(last, Math.floor(at));
  const f = at - i;
  const w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
  return w.map((weight, k) => [names[clamp(i - 1 + k, 0, last)], weight]);
}

export function createSculpture() {
  const bones = [];
  const byName = {};
  const vertices = []; // { p, n, uv, color, glow, ao, thin, kind, skin }
  const triangles = [];

  /** @param {string|null} parent @param {string} [part] whose look it shares: hit flash, damage, glow */
  function bone(name, at, parent = null, part = 'body') {
    byName[name] = bones.length;
    bones.push({ name, parent, at, part });
    return name;
  }

  function vertex({ p, n, uv = [0, 0], color = [1, 1, 1], glow = 0, ao = 1, thin = 0, kind = KIND.SKIN, skin }) {
    const merged = {};
    for (const [name, weight] of skin) if (weight > 0) merged[name] = (merged[name] ?? 0) + weight;
    const top = Object.entries(merged).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((total, [, weight]) => total + weight, 0);
    vertices.push({ p, n, uv, color, glow, ao, thin, kind, skin: top.map(([name, weight]) => {
      if (!(name in byName)) throw new Error(`no bone ${name}`);
      return [byName[name], weight / sum];
    }) });
    return vertices.length - 1;
  }

  /**
   * Mesh the surface of `field` inside a box with cells of `size`.
   * `relief` is a finer version of the field that only shapes the normals.
   * `paint(p, n)` returns { color, glow, thin, kind, uv }, `skin(p)` the bone weights.
   */
  function flesh({ field, relief = field, min, max, size, paint, skin, reach = 0.5 }) {
    const count = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / size) + 1);
    const [nx, ny, nz] = count;
    const grid = new Float32Array(nx * ny * nz);
    const index = (i, j, k) => i + nx * (j + ny * k);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      grid[index(i, j, k)] = field(min[0] + i * size, min[1] + j * size, min[2] + k * size);
    }
    const made = new Map();
    const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const d = corners.map(([a, b, c]) => grid[index(i + a, j + b, k + c)]);
      if (d.every((v) => v > 0) || d.every((v) => v <= 0)) continue;
      let n = 0;
      let [x, y, z] = [0, 0, 0];
      for (const [a, b] of edges) {
        if (d[a] > 0 === d[b] > 0) continue;
        const t = d[a] / (d[a] - d[b]);
        x += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
        y += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
        z += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
        n += 1;
      }
      const p = [min[0] + (i + x / n) * size, min[1] + (j + y / n) * size, min[2] + (k + z / n) * size];
      // Pull it onto the true surface, but not out of its cell.
      for (let turn = 0; turn < 3; turn++) {
        const g = slope(field, ...p, size * 0.2);
        const step = clamp(field(...p), -size * 0.4, size * 0.4);
        for (let a = 0; a < 3; a++) p[a] -= g[a] * step;
      }
      const flat = slope(field, ...p, size * 0.3);
      const n1 = slope(relief, ...p, size * 0.3);
      let shade = 0;
      for (const [h, weight] of [[0.12, 0.5], [0.35, 0.3], [0.9, 0.2]]) {
        const far = h * reach * 2;
        shade += weight * clamp(1 - field(p[0] + flat[0] * far, p[1] + flat[1] * far, p[2] + flat[2] * far) / far, 0, 1);
      }
      const inside = field(p[0] - flat[0] * reach * 0.4, p[1] - flat[1] * reach * 0.4, p[2] - flat[2] * reach * 0.4);
      const thin = clamp(1 + inside / (reach * 0.4), 0, 1);
      made.set(index(i, j, k), vertex({ p, n: n1, ao: 1 - shade, thin, skin: skin(p), ...paint(p, n1) }));
    }
    const quad = (a, b, c, d, flip) => {
      const [p, q, r, s] = [a, b, c, d].map((key) => made.get(key));
      if ([p, q, r, s].includes(undefined)) return;
      // Split along the shorter diagonal.
      const length = (u, v) => Math.hypot(...sub(vertices[u].p, vertices[v].p));
      const split = length(p, r) <= length(q, s) ? [[p, q, r], [p, r, s]] : [[p, q, s], [q, r, s]];
      for (const t of split) triangles.push(flip ? [t[0], t[2], t[1]] : t);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const here = grid[index(i, j, k)] > 0;
      if (here !== grid[index(i + 1, j, k)] > 0) quad(index(i, j - 1, k - 1), index(i, j, k - 1), index(i, j, k), index(i, j - 1, k), here);
      if (here !== grid[index(i, j + 1, k)] > 0) quad(index(i - 1, j, k - 1), index(i - 1, j, k), index(i, j, k), index(i, j, k - 1), here);
      if (here !== grid[index(i, j, k + 1)] > 0) quad(index(i - 1, j - 1, k), index(i, j - 1, k), index(i, j, k), index(i - 1, j, k), here);
    }
  }

  /**
   * A grid of `rows` x `columns` vertices from `at(u, v)`, both 0..1. `closed`
   * joins the last column to the first. `paint(u, v, p, n)` and `skin(u, v, p)`.
   */
  function sheet({ rows, columns, at, paint, skin, closed = false, ao = () => 1, flip = false, keep = () => true }) {
    const first = vertices.length;
    const e = 1e-3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
      const u = i / rows;
      const v = j / columns;
      const p = at(u, v);
      const [u0, u1] = [Math.max(0, u - e), Math.min(1, u + e)];
      const [v0, v1] = closed ? [v - e, v + e] : [Math.max(0, v - e), Math.min(1, v + e)];
      let n = unit(cross(sub(at(u1, v), at(u0, v)), sub(at(u, v1), at(u, v0))));
      if (!Number.isFinite(n[0]) || Math.hypot(...n) < 0.5) n = [0, 1, 0];
      if (flip) n = n.map((c) => -c);
      vertex({ p, n, uv: [u, v], ao: ao(u, v, p), skin: skin(u, v, p), ...paint(u, v, p, n) });
    }
    const w = columns + 1;
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      if (!keep((i + 0.5) / rows, (j + 0.5) / columns)) continue;
      const [a, b, c, d] = [first + i * w + j, first + (i + 1) * w + j, first + (i + 1) * w + j + 1, first + i * w + j + 1];
      for (const t of [[a, b, c], [a, c, d]]) triangles.push(flip ? [t[0], t[2], t[1]] : t);
    }
  }

  /**
   * An eyeball on its own bone, looking towards `look` at rest. The shader
   * draws iris and pupil from uv: angle off the axis / 180°, angle round it.
   * Lids close when their bones turn by about 1 rad towards each other.
   */
  function eye({ at, radius, look, on, color, glow = 0.3, detail = 16 }) {
    const forward = unit(look);
    const side = unit(cross([0, 1, 0], forward));
    const up = cross(forward, side);
    sheet({
      rows: detail,
      columns: detail * 2,
      at: (u, v) => {
        const a = u * Math.PI * 0.75;
        const b = v * Math.PI * 2;
        // The cornea bulges a little.
        const r = radius * (1 + 0.1 * smoothstep(0.5, 0, a));
        const [f, s, t] = [Math.cos(a) * r, Math.sin(a) * Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r];
        return [0, 1, 2].map((k) => at[k] + forward[k] * f + side[k] * s + up[k] * t);
      },
      paint: (u, v, p) => ({ color, glow, kind: KIND.EYE, uv: [u * 0.75, v], n: unit(sub(p, at)) }),
      skin: () => [[on, 1]],
    });
  }

  /** Bytes of the finished creature: a JSON head, then the arrays. See `creatures/load.js`. */
  function pack() {
    let used = triangles.filter(([a, b, c]) => {
      const area = Math.hypot(...cross(sub(vertices[b].p, vertices[a].p), sub(vertices[c].p, vertices[a].p)));
      return area > 1e-8;
    });
    const order = new Map();
    used = used.map((t) => t.map((v) => {
      if (!order.has(v)) order.set(v, order.size);
      return order.get(v);
    }));
    const list = [...order.keys()].map((v) => vertices[v]);
    const min = [0, 1, 2].map((k) => list.reduce((m, { p }) => Math.min(m, p[k]), Infinity));
    const max = [0, 1, 2].map((k) => list.reduce((m, { p }) => Math.max(m, p[k]), -Infinity));
    const n = list.length;
    const position = new Uint16Array(n * 3);
    const normal = new Int16Array(n * 3);
    const uv = new Uint16Array(n * 2);
    const color = new Uint8Array(n * 4);
    const surface = new Uint8Array(n * 4);
    const joints = new Uint8Array(n * 4);
    const weights = new Uint8Array(n * 4);
    const byte = (v) => Math.round(clamp(v, 0, 1) * 255);
    list.forEach((v, i) => {
      for (let k = 0; k < 3; k++) {
        position[i * 3 + k] = Math.round(((v.p[k] - min[k]) / (max[k] - min[k])) * 65535);
        normal[i * 3 + k] = Math.round(clamp(v.n[k], -1, 1) * 32767);
        color[i * 4 + k] = byte(Math.sqrt(v.color[k])); // squared again in the shader: finer steps in the dark
      }
      uv[i * 2] = Math.round(clamp(v.uv[0], 0, 1) * 65535);
      uv[i * 2 + 1] = Math.round(clamp(v.uv[1], 0, 1) * 65535);
      color[i * 4 + 3] = byte(v.glow);
      surface.set([byte(v.ao), byte(v.thin), v.kind * 32, byte(v.size ?? 0)], i * 4);
      let left = 255;
      v.skin.forEach(([joint, weight], k) => {
        joints[i * 4 + k] = joint;
        weights[i * 4 + k] = Math.min(left, Math.round(weight * 255));
        left -= weights[i * 4 + k];
      });
      weights[i * 4] += left;
    });
    const wide = n > 65535;
    const index = new (wide ? Uint32Array : Uint16Array)(used.flat());
    const arrays = { index, position, normal, uv, color, surface, joints, weights };
    const head = {
      bones, min, max, vertices: n, triangles: used.length, wide,
      arrays: Object.fromEntries(Object.entries(arrays).map(([name, array]) => [name, array.length])),
    };
    const text = Buffer.from(JSON.stringify(head));
    const pad = (length) => (4 - (length % 4)) % 4;
    const chunks = [Buffer.alloc(4), text, Buffer.alloc(pad(text.length), 32)];
    chunks[0].writeUInt32LE(text.length + pad(text.length));
    for (const array of Object.values(arrays)) {
      chunks.push(Buffer.from(array.buffer), Buffer.alloc(pad(array.byteLength)));
    }
    return { bytes: Buffer.concat(chunks), head };
  }

  return { bone, flesh, sheet, eye, pack };
}
