/**
 * Hard-surface modelling kit. Shapes are described in metres, nose towards -Z,
 * and collected into one geometry whose vertices also carry what the hull
 * shader needs: paint, finish, edge wear, decals and box-projected UVs.
 */
import * as THREE from 'three';
import { finish, inPortions } from '../steps.js';
import { TILE } from './textures.js';

/** What a vertex record holds: [attribute, offset, size]. */
const LAYOUT = [
  ['position', 0, 3],
  ['color', 3, 3],
  ['surface', 6, 4], // rough, metal, occlusion, wear
  ['decal', 10, 4], // u, v, cell, detail
  ['flare', 14, 1], // how far the vertex moves out when the nozzle opens
];
const STRIDE = 15;
const PORTION = 4096; // vertices handled between two yields
const CREASE = Math.cos(0.55); // flatter joints are shaded smooth

/**
 * @typedef {object} Paint
 * @property {string} hex
 * @property {number} rough 0..1; above 1 the surface is a lamp of strength (rough - 1) * 10
 * @property {number} metal 0..1; for lamps 1 means "driven by the engines"
 * @property {number} [detail] how much of the panel pattern shows, 1 by default
 */

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
  const l = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mean = (points) => {
  const sum = [0, 0, 0];
  for (const p of points) for (let k = 0; k < 3; k++) sum[k] += p[k];
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
};

/** Replace corners of a closed outline by short arcs; the 4th number is edge wear. */
export function roundCorners(outline, amount, steps) {
  const n = outline.length;
  return outline.flatMap((corner, i) => {
    const c = [corner[0], corner[1], corner[2] ?? 0];
    const before = outline[(i + n - 1) % n];
    const after = outline[(i + 1) % n];
    const a = lerp3(c, [before[0], before[1], before[2] ?? 0], amount);
    const b = lerp3(c, [after[0], after[1], after[2] ?? 0], amount);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      return [...lerp3(lerp3(a, c, t), lerp3(c, b, t), t), 1 - Math.abs(t * 2 - 1)];
    });
  });
}

/** Catmull-Rom through [z, halfWidth, halfHeight, x, y] sections, so hulls swell instead of kinking. */
function refineSections(sections, steps) {
  const full = sections.map(([z, w, h, x = 0, y = 0]) => [z, w, h, x, y]);
  if (steps <= 1) return full;
  const out = [];
  for (let i = 0; i < full.length - 1; i++) {
    const [a, b, c, d] = [full[Math.max(0, i - 1)], full[i], full[i + 1], full[Math.min(full.length - 1, i + 2)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  out.push(full.at(-1));
  return out.map(([z, w, h, x, y]) => [z, Math.max(0.003, w), Math.max(0.003, h), x, y]);
}

/** Half thickness along the chord of a blade: sharp edges, flat middle. */
const SECTION = [[0, 0.04], [0.1, 0.62], [0.24, 1], [0.7, 1], [0.9, 0.5], [1, 0.1]];
const sectionAt = (c) => {
  const i = Math.max(1, SECTION.findIndex(([x]) => x >= c));
  const [[x0, t0], [x1, t1]] = [SECTION[i - 1], SECTION[i]];
  return t0 + ((c - x0) / (x1 - x0)) * (t1 - t0);
};

const colours = new Map();
/** Linear RGB of a hex colour. */
function linear(hex) {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex).toArray());
  return colours.get(hex);
}

export function createKit() {
  let data = new Float32Array(STRIDE * 4096); // one record per vertex, see LAYOUT
  let count = 0;
  const vector = new THREE.Vector3();
  let matrix = new THREE.Matrix4();
  let mark = null;

  /** Start of `more` new records. */
  function reserve(more) {
    const start = count * STRIDE;
    count += more;
    if (count * STRIDE > data.length) {
      const larger = new Float32Array(Math.max(data.length * 2, count * STRIDE));
      larger.set(data);
      data = larger;
    }
    return start;
  }

  function vertex(p, paint, show, opening) {
    const at = reserve(1);
    vector.set(p[0], p[1], p[2]).applyMatrix4(matrix);
    data[at] = vector.x;
    data[at + 1] = vector.y;
    data[at + 2] = vector.z;
    const rgb = linear(paint.hex);
    data[at + 3] = rgb[0];
    data[at + 4] = rgb[1];
    data[at + 5] = rgb[2];
    data[at + 6] = paint.rough;
    data[at + 7] = paint.metal;
    data[at + 8] = 1;
    data[at + 9] = p[3] ?? 0;
    if (show) {
      const d = subtract(p, mark.origin);
      data[at + 10] = dot(d, mark.u) / dot(mark.u, mark.u);
      data[at + 11] = dot(d, mark.v) / dot(mark.v, mark.v);
      data[at + 12] = mark.cell;
    } else data[at + 12] = -1;
    data[at + 13] = paint.detail ?? 1;
    data[at + 14] = opening;
  }

  /** Mirrored copy of the vertices from..to; lettering stays readable. */
  function reflect(from, to) {
    const start = reserve(to - from);
    for (let v = from; v < to; v++) {
      // The last two corners change places, so that faces still look outwards.
      const corner = (v - from) % 3;
      const source = (v + (corner === 1 ? 1 : corner === 2 ? -1 : 0)) * STRIDE;
      const at = start + (v - from) * STRIDE;
      for (let k = 0; k < STRIDE; k++) data[at + k] = data[source + k];
      data[at] = -data[at];
      data[at + 10] = 1 - data[at + 10];
    }
  }

  const kit = {
    /** Draw with an extra transform. @param {{ move?: number[], turn?: number[], scale?: number }} t */
    at({ move = [0, 0, 0], turn = [0, 0, 0], scale = 1 }, draw) {
      const outer = matrix;
      matrix = outer.clone().multiply(new THREE.Matrix4().compose(
        new THREE.Vector3(...move),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
        new THREE.Vector3(scale, scale, scale),
      ));
      draw();
      matrix = outer;
    },
    /**
     * Stencil a decal on everything `draw` adds that faces `facing`. `origin`
     * is the top left corner; `u` and `v` span the decal to the right and down.
     */
    decal(cell, { origin, u, v, facing = [0, 1, 0] }, draw) {
      mark = { cell, origin, u, v, facing };
      draw();
      mark = null;
    },
    /** The same, centred on a blade and `size` square, reading along the span. */
    decalOn(surfaceAt, cell, [span, chord], size, draw, side = 1) {
      const middle = surfaceAt(span, chord, side);
      const [a, b] = [surfaceAt(span - 0.05, 0, 0), surfaceAt(span + 0.05, 0, 0)];
      const along = unit([b[0] - a[0], 0, b[2] - a[2]]);
      // Seen from below, left and right change places.
      const u = [along[0] * size * side, 0, along[2] * size * side];
      const v = [-along[2] * size, 0, along[0] * size];
      kit.decal(cell, { origin: middle.map((m, k) => m - (u[k] + v[k]) / 2), u, v, facing: [0, side, 0] }, draw);
    },
    /** `inside` is any point behind the face. Paint may differ per corner. */
    tri(a, b, c, paint, inside, opening = null) {
      const normal = cross(subtract(b, a), subtract(c, a));
      if (Math.sqrt(dot(normal, normal)) < 1e-9) return; // collapsed, as at the tip of a cone
      const flip = dot(normal, subtract(a, inside)) < 0;
      const show = mark !== null && dot(unit(normal), mark.facing) * (flip ? -1 : 1) > 0.5;
      const each = Array.isArray(paint);
      const put = (p, i) => vertex(p, each ? paint[i] : paint, show, opening ? opening[i] : 0);
      put(a, 0);
      put(flip ? c : b, flip ? 2 : 1);
      put(flip ? b : c, flip ? 1 : 2);
    },
    quad(a, b, c, d, paint, inside, opening = null) {
      const p = Array.isArray(paint) ? paint : [paint, paint, paint, paint];
      const o = opening ?? [0, 0, 0, 0];
      kit.tri(a, b, c, [p[0], p[1], p[2]], inside, [o[0], o[1], o[2]]);
      kit.tri(a, c, d, [p[0], p[2], p[3]], inside, [o[0], o[2], o[3]]);
    },
    fan(points, paint, inside) {
      const middle = mean(points);
      points.forEach((p, i) => kit.tri(middle, p, points[(i + 1) % points.length], paint, inside));
    },
    /**
     * Skin over cross-sections from nose to tail.
     * @param {number[][]} profile unit outline, one [x, y] per corner
     * @param {number[][]} sections [z, halfWidth, halfHeight, centreX, centreY]
     * @param {Paint[]} paint one per profile corner
     * @param {object} [options] `front`/`back` paint of the caps, null leaves
     *   them open; `rake` leans the sections; `hollow` turns the skin inwards
     */
    loft(profile, sections, paint, { round = 0.14, bend = 2, smooth = 4, front = paint[0], back = paint[0], rake = 0, hollow = false } = {}) {
      const outline = bend > 0 ? roundCorners(profile, round, bend) : profile.map(([x, y]) => [x, y, 0, 0]);
      const refined = refineSections(sections, smooth);
      const rings = refined.map(([z, w, h, cx, cy]) => outline.map(([x, y, , wear]) => [cx + x * w, cy + y * h, z + y * h * rake, wear * 0.8]));
      const per = bend > 0 ? bend + 1 : 1;
      for (let s = 0; s < rings.length - 1; s++) {
        const [z, , , cx, cy] = refined[s];
        const axis = [cx, cy, (z + refined[s + 1][0]) / 2];
        for (let i = 0; i < outline.length; i++) {
          const j = (i + 1) % outline.length;
          const middle = mean([rings[s][i], rings[s + 1][j]]);
          const inside = hollow ? middle.map((v, k) => 2 * v - axis[k]) : axis;
          kit.quad(rings[s][i], rings[s][j], rings[s + 1][j], rings[s + 1][i], paint[Math.floor(i / per) % paint.length], inside);
        }
      }
      const [first, last] = [refined[0], refined.at(-1)];
      const way = hollow ? -1 : 1;
      if (front) kit.fan(rings[0], front, [first[3], first[4], first[0] + way]);
      if (back) kit.fan(rings.at(-1), back, [last[3], last[4], last[0] - way]);
    },
    /**
     * Horizontal plate with rounded corners and a chamfer over an outline of [x, y, z].
     * @param {number} inset 0..1 how far the raised face shrinks to the middle
     */
    plate(corners, thickness, inset, top, bottom = top, edge = top, round = 0.1) {
      const outline = roundCorners(corners, round, 2).map(([x, y, z]) => [x, y, z, 0.35]);
      const n = outline.length;
      const middle = mean(outline);
      const layer = (shrink, height, wear) => outline.map((p) => {
        const q = lerp3(p, middle, shrink);
        return [q[0], q[1] + height, q[2], wear];
      });
      for (const [side, paint, rim] of [[1, top, edge], [-1, bottom, bottom]]) {
        const layers = [outline, layer(inset * 0.15, side * thickness * 0.72, 0.5), layer(inset, side * thickness, 0.95)];
        for (let l = 0; l < 2; l++) {
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            kit.quad(layers[l][i], layers[l][j], layers[l + 1][j], layers[l + 1][i], rim, middle);
          }
        }
        kit.fan(layers[2].map(([x, y, z]) => [x, y, z, 0]), paint, middle);
      }
    },
    /** Bevelled box around the origin; use with `at`. */
    box(width, height, depth, paint, inset = 0.12) {
      const [w, d] = [width / 2, depth / 2];
      kit.plate([[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d]], height / 2, inset, paint, paint, paint, 0.06);
    },
    /**
     * Body of revolution around the z axis at the origin.
     * @param {[number, number, Paint, number?][]} rings [z, radius, paint, opening]; paints blend between rings
     */
    lathe(rings, { segments = 20, hollow = false } = {}) {
      const point = ([z, r], i) => {
        const a = (i / segments) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r, z];
      };
      for (let s = 0; s < rings.length - 1; s++) {
        const [a, b] = [rings[s], rings[s + 1]];
        const open = [a[3] ?? 0, a[3] ?? 0, b[3] ?? 0, b[3] ?? 0];
        const flat = Math.abs(a[0] - b[0]) < 1e-4;
        for (let i = 0; i < segments; i++) {
          const corners = [point(a, i), point(a, i + 1), point(b, i + 1), point(b, i)];
          const middle = mean(corners);
          const inside = flat ? [middle[0], middle[1], a[0] - 1] : hollow ? [middle[0] * 2, middle[1] * 2, middle[2]] : [0, 0, middle[2]];
          kit.quad(...corners, [a[2], a[2], b[2], b[2]], inside, open);
        }
      }
    },
    /** Round rod between two points. */
    rod(from, to, radius, paint, end = radius, segments = 8) {
      const axis = unit(subtract(to, from));
      const side = unit(cross(axis, Math.abs(axis[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
      const up = cross(axis, side);
      const ring = (c, r) => Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2;
        return [0, 1, 2].map((k) => c[k] + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * r);
      });
      const [a, b] = [ring(from, radius), ring(to, end)];
      const middle = lerp3(from, to, 0.5);
      for (let i = 0; i < segments; i++) kit.quad(a[i], a[(i + 1) % segments], b[(i + 1) % segments], b[i], paint, middle);
      kit.fan(a, paint, middle);
      kit.fan(b, paint, middle);
    },
    /**
     * Wing-like surface through stations from root to tip.
     * @param {{ edge: number[], chord: number, thick: number }[]} stations
     *   leading-edge point, length along +z and half thickness
     * @param {(chord: number, span: number, side: number) => Paint} paint
     */
    blade(stations, paint, { steps = 3 } = {}) {
      const surfaceAt = bladeSurface(stations);
      const last = (stations.length - 1) * steps;
      const spans = Array.from({ length: last + 1 }, (_, i) => i / last);
      const n = SECTION.length;
      const worn = (i) => (i === 0 ? 1 : i === n - 1 ? 0.7 : 0);
      const rings = spans.map((t) => [
        ...SECTION.map(([c], i) => [...surfaceAt(t, c, 1), worn(i)]),
        ...SECTION.map(([c], i) => [...surfaceAt(t, c, -1), worn(i)]).reverse(),
      ]);
      for (let s = 0; s < last; s++) {
        const span = (spans[s] + spans[s + 1]) / 2;
        const inside = surfaceAt(span, 0.5, 0);
        for (let i = 0; i < n * 2; i++) {
          const j = (i + 1) % (n * 2);
          // Going round: over the top, trailing edge, back underneath, leading edge.
          const top = i < n;
          const from = top ? i : n * 2 - 2 - i;
          const chord = from >= n - 1 ? 1 : from < 0 ? 0 : (SECTION[from][0] + SECTION[from + 1][0]) / 2;
          kit.quad(rings[s][i], rings[s][j], rings[s + 1][j], rings[s + 1][i], paint(chord, span, top ? 1 : -1), inside);
        }
      }
      kit.fan(rings[0], paint(0.5, 0, 1), surfaceAt(0.1, 0.5, 0));
      kit.fan(rings.at(-1), paint(0.5, 1, 1), surfaceAt(0.9, 0.5, 0));
      return surfaceAt;
    },
    /**
     * Raised armour that follows a blade.
     * @param {number[][]} outline [span, chord] corners, 0..1
     */
    panel(surfaceAt, outline, height, paint, { side = 1, inset = 0.1, edge = paint } = {}) {
      const middle = [0, 1].map((k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length);
      const corners = outline.flatMap((p, i) => {
        const q = outline[(i + 1) % outline.length];
        return [0, 1 / 3, 2 / 3].map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      });
      const shrink = ([t, c], k) => [t + (middle[0] - t) * k, c + (middle[1] - c) * k];
      const foot = corners.map(([t, c]) => surfaceAt(t, c, side, -0.01));
      const top = corners.map((p) => surfaceAt(...shrink(p, inset), side, height));
      const inside = surfaceAt(...middle, 0);
      corners.forEach((_, i) => {
        const j = (i + 1) % corners.length;
        kit.quad([...foot[i], 0.2], [...foot[j], 0.2], [...top[j], 0.95], [...top[i], 0.95], edge, inside);
      });
      kit.fan(top, paint, inside);
    },
    /** Repeat everything `draw` adds on the other side as well. */
    bothSides(draw) {
      const first = count;
      draw();
      reflect(first, count);
    },
    /**
     * @param {{ mirror?: boolean, welded?: boolean }} [options] `mirror` gives the
     *   left one of a pair; `welded` shares equal vertices through an index
     * @returns {THREE.BufferGeometry}
     */
    build: (options) => finish(kit.buildInSteps(options)),
    /** The same as a generator that yields wherever it may be interrupted. */
    *buildInSteps({ mirror = false, welded = false } = {}) {
      const start = mirror ? count : 0;
      if (mirror) reflect(0, start);
      const all = new Uint32Array(count - start).map((_, i) => start + i);
      yield;
      const points = pick(data, STRIDE, 0, 3, all);
      yield;
      const uv = boxProject(points);
      yield;
      const normal = yield* creasedNormals(points);
      yield;
      const { index, kept } = welded ? yield* weld([[data.subarray(start * STRIDE, count * STRIDE), STRIDE], [uv, 2], [normal, 3]], all.length) : { kept: all };
      const geometry = new THREE.BufferGeometry();
      const add = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
      if (welded) geometry.setIndex(new THREE.BufferAttribute(index, 1));
      const own = welded ? kept.map((v) => v + start) : all;
      for (const [name, offset, size] of LAYOUT) {
        yield;
        add(name, pick(data, STRIDE, offset, size, own), size);
      }
      yield;
      add('uv', welded ? pick(uv, 2, 0, 2, kept) : uv, 2);
      add('normal', welded ? pick(normal, 3, 0, 3, kept) : normal, 3);
      return geometry;
    },
  };
  return kit;
}

/** Point on a blade: span 0..1, chord 0..1, side 1 top, -1 bottom, 0 middle; `lift` metres above the skin. */
export function bladeSurface(stations) {
  const intervals = stations.length - 1;
  return (span, chord, side, lift = 0) => {
    const i = Math.min(Math.max(0, Math.floor(span * intervals)), intervals - 1);
    const t = span * intervals - i;
    const [a, b] = [stations[i], stations[i + 1]];
    const edge = lerp3(a.edge, b.edge, t);
    const length = a.chord + (b.chord - a.chord) * t;
    const thick = a.thick + (b.thick - a.thick) * t;
    // Up is square to the span and the chord; keep it on the upper side.
    let up = unit(cross([0, 0, 1], unit(subtract(b.edge, a.edge))));
    if (up[1] < 0) up = up.map((v) => -v);
    const h = side * (thick * sectionAt(chord) + lift);
    return [edge[0] + up[0] * h, edge[1] + up[1] * h, edge[2] + length * chord];
  };
}

/**
 * Normals averaged over the faces that meet at a point, large ones counting
 * more, but not across edges sharper than CREASE.
 */
function* creasedNormals(p) {
  const count = p.length / 3;
  const faces = new Float32Array(count); // area-weighted, one vector per triangle
  const lengths = new Float32Array(count / 3);
  // Faces around each point as linked lists in a hash table: `first` holds a
  // corner per point, `next` the following corner there, `point` the slot of a corner.
  const slots = 2 ** Math.ceil(Math.log2(count + 1));
  const keys = new Float64Array(slots);
  const first = new Int32Array(slots).fill(-1);
  const next = new Int32Array(count);
  const point = new Int32Array(count);
  const grid = (v) => Math.round((v + 16) * 5000);
  // Last corner first, so every list runs in the order the faces were drawn.
  yield* inPortions(count, PORTION, (from, to) => {
    for (let c = count - 1 - from; c > count - 1 - to; c--) {
      const [x, y, z] = [grid(p[c * 3]), grid(p[c * 3 + 1]), grid(p[c * 3 + 2])];
      const key = (x * 262144 + y) * 262144 + z;
      let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (slots - 1);
      while (first[slot] >= 0 && keys[slot] !== key) slot = (slot + 1) & (slots - 1);
      keys[slot] = key;
      next[c] = first[slot];
      first[slot] = c;
      point[c] = slot;
    }
  });
  for (let t = 0, f = 0; t < p.length; t += 9, f++) {
    const ax = p[t + 3] - p[t];
    const ay = p[t + 4] - p[t + 1];
    const az = p[t + 5] - p[t + 2];
    const bx = p[t + 6] - p[t];
    const by = p[t + 7] - p[t + 1];
    const bz = p[t + 8] - p[t + 2];
    const x = faces[f * 3] = ay * bz - az * by;
    const y = faces[f * 3 + 1] = az * bx - ax * bz;
    const z = faces[f * 3 + 2] = ax * by - ay * bx;
    lengths[f] = Math.sqrt(x * x + y * y + z * z) || 1e-12;
  }
  yield;
  const normals = new Float32Array(p.length);
  yield* inPortions(count, PORTION, (from, to) => {
    for (let c = from; c < to; c++) {
      const own = Math.floor(c / 3);
      const ox = faces[own * 3];
      const oy = faces[own * 3 + 1];
      const oz = faces[own * 3 + 2];
      let x = 0;
      let y = 0;
      let z = 0;
      for (let other = first[point[c]]; other >= 0; other = next[other]) {
        const f = Math.floor(other / 3);
        const fx = faces[f * 3];
        const fy = faces[f * 3 + 1];
        const fz = faces[f * 3 + 2];
        if (ox * fx + oy * fy + oz * fz < CREASE * lengths[own] * lengths[f]) continue;
        x += fx;
        y += fy;
        z += fz;
      }
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      normals[c * 3] = x / l;
      normals[c * 3 + 1] = y / l;
      normals[c * 3 + 2] = z / l;
    }
  });
  return normals;
}

/**
 * Finds vertices that agree in every attribute, so that they are shaded,
 * uploaded and occluded once.
 * @param {[Float32Array, number][]} attributes values and their count per vertex
 * @returns {{ index: Uint16Array | Uint32Array, kept: Uint32Array }} kept lists the vertices to keep
 */
function* weld(attributes, count) {
  const bits = attributes.map(([list]) => new Uint32Array(list.buffer, list.byteOffset, list.length));
  const sizes = attributes.map(([, size]) => size);
  const hash = new Uint32Array(count);
  for (const [a, list] of bits.entries()) {
    const size = sizes[a];
    yield* inPortions(count, PORTION, (from, to) => {
      for (let v = from; v < to; v++) {
        let h = hash[v];
        for (let k = v * size; k < (v + 1) * size; k++) h = Math.imul(h ^ list[k] ^ (h >>> 15), 0x9e3779b1);
        hash[v] = h;
      }
    });
  }
  const equal = (v, w) => {
    for (let a = 0; a < bits.length; a++) {
      const [list, size] = [bits[a], sizes[a]];
      for (let k = 0; k < size; k++) if (list[v * size + k] !== list[w * size + k]) return false;
    }
    return true;
  };
  const slots = 2 ** Math.ceil(Math.log2(count * 1.5 + 1));
  const table = new Int32Array(slots).fill(-1);
  const kept = new Uint32Array(count);
  const all = new Uint32Array(count);
  let used = 0;
  yield* inPortions(count, PORTION, (from, to) => {
    for (let v = from; v < to; v++) {
      let slot = (hash[v] ^ (hash[v] >>> 15)) & (slots - 1);
      while (table[slot] >= 0 && !(hash[kept[table[slot]]] === hash[v] && equal(kept[table[slot]], v))) slot = (slot + 1) & (slots - 1);
      if (table[slot] < 0) {
        table[slot] = used;
        kept[used++] = v;
      }
      all[v] = table[slot];
    }
  });
  return { index: used < 65536 ? Uint16Array.from(all) : all, kept: kept.subarray(0, used) };
}

/** `size` values from `offset` in the records of the given vertices. */
function pick(list, stride, offset, size, vertices) {
  const out = new Float32Array(vertices.length * size);
  for (let v = 0, w = 0; v < vertices.length; v++) {
    const at = vertices[v] * stride + offset;
    for (let k = 0; k < size; k++) out[w++] = list[at + k];
  }
  return out;
}

/** Each face takes its texture from the direction it looks in, at one scale everywhere. */
function boxProject(p) {
  const uv = new Float32Array((p.length / 3) * 2);
  for (let t = 0, w = 0; t < p.length; t += 9) {
    const [ax, ay, az] = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]];
    const [bx, by, bz] = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]];
    const nx = Math.abs(ay * bz - az * by);
    const ny = Math.abs(az * bx - ax * bz);
    const nz = Math.abs(ax * by - ay * bx);
    const u = ny >= nx && ny >= nz ? 0 : nx >= nz ? 2 : 0;
    const v = ny >= nx && ny >= nz ? 2 : 1;
    for (let k = 0; k < 9; k += 3) {
      uv[w++] = p[t + k + u] / TILE;
      uv[w++] = p[t + k + v] / TILE;
    }
  }
  return uv;
}
