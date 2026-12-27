/**
 * Hard-surface modelling kit. Shapes are described in metres, nose towards -Z,
 * and collected into one geometry whose vertices also carry what the hull
 * shader needs: paint, finish, edge wear, decals and box-projected UVs.
 */
import * as THREE from 'three';
import { TILE } from './textures.js';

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
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mean = (points) => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);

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
  const position = [];
  const color = [];
  const surface = []; // rough, metal, occlusion, wear
  const decal = []; // u, v, cell, detail
  const flare = []; // how far the vertex moves out when the nozzle opens
  const vector = new THREE.Vector3();
  let matrix = new THREE.Matrix4();
  let mark = null;

  function vertex(p, paint, show, opening) {
    vector.set(p[0], p[1], p[2]).applyMatrix4(matrix);
    position.push(vector.x, vector.y, vector.z);
    color.push(...linear(paint.hex));
    surface.push(paint.rough, paint.metal, 1, p[3] ?? 0);
    if (show) {
      const d = subtract(p, mark.origin);
      decal.push(dot(d, mark.u) / dot(mark.u, mark.u), dot(d, mark.v) / dot(mark.v, mark.v), mark.cell);
    } else decal.push(0, 0, -1);
    decal.push(paint.detail ?? 1);
    flare.push(opening);
  }

  /** Mirrored copy of the vertices from..to; lettering stays readable. */
  function reflect(from, to) {
    for (let t = from; t < to; t += 3) {
      for (const v of [t, t + 2, t + 1]) {
        position.push(-position[v * 3], position[v * 3 + 1], position[v * 3 + 2]);
        for (let k = 0; k < 3; k++) color.push(color[v * 3 + k]);
        for (let k = 0; k < 4; k++) surface.push(surface[v * 4 + k]);
        decal.push(1 - decal[v * 4], decal[v * 4 + 1], decal[v * 4 + 2], decal[v * 4 + 3]);
        flare.push(flare[v]);
      }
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
      if (Math.hypot(...normal) < 1e-9) return; // collapsed, as at the tip of a cone
      const flip = dot(normal, subtract(a, inside)) < 0;
      const show = mark !== null && dot(unit(normal), mark.facing) * (flip ? -1 : 1) > 0.5;
      const paints = Array.isArray(paint) ? paint : [paint, paint, paint];
      const open = opening ?? [0, 0, 0];
      for (const i of flip ? [0, 2, 1] : [0, 1, 2]) vertex([a, b, c][i], paints[i], show, open[i]);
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
      const first = position.length / 3;
      draw();
      reflect(first, position.length / 3);
    },
    /** @returns {THREE.BufferGeometry} */
    build({ mirror = false } = {}) {
      const all = [['position', position, 3], ['color', color, 3], ['surface', surface, 4], ['decal', decal, 4], ['flare', flare, 1]];
      const start = mirror ? position.length / 3 : 0;
      if (mirror) reflect(0, start);
      const geometry = new THREE.BufferGeometry();
      for (const [name, list, size] of all) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list.slice(start * size), size));
      const points = geometry.getAttribute('position').array;
      geometry.setAttribute('uv', new THREE.BufferAttribute(boxProject(points), 2));
      geometry.setAttribute('normal', new THREE.BufferAttribute(creasedNormals(points), 3));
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
function creasedNormals(p) {
  const faces = new Float32Array(p.length / 3); // area-weighted, one vector per triangle
  const lengths = new Float32Array(p.length / 9);
  const meeting = new Map();
  const key = (v) => (Math.round((p[v] + 16) * 5000) * 262144 + Math.round((p[v + 1] + 16) * 5000)) * 262144 + Math.round((p[v + 2] + 16) * 5000);
  for (let t = 0, f = 0; t < p.length; t += 9, f++) {
    const [ax, ay, az] = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]];
    const [bx, by, bz] = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]];
    faces[f * 3] = ay * bz - az * by;
    faces[f * 3 + 1] = az * bx - ax * bz;
    faces[f * 3 + 2] = ax * by - ay * bx;
    lengths[f] = Math.hypot(faces[f * 3], faces[f * 3 + 1], faces[f * 3 + 2]) || 1e-12;
    for (let k = 0; k < 9; k += 3) {
      const at = key(t + k);
      const list = meeting.get(at);
      if (list) list.push(f);
      else meeting.set(at, [f]);
    }
  }
  const normals = new Float32Array(p.length);
  for (let v = 0; v < p.length; v += 3) {
    const own = Math.floor(v / 9);
    let x = 0;
    let y = 0;
    let z = 0;
    for (const f of meeting.get(key(v))) {
      const d = faces[own * 3] * faces[f * 3] + faces[own * 3 + 1] * faces[f * 3 + 1] + faces[own * 3 + 2] * faces[f * 3 + 2];
      if (d < CREASE * lengths[own] * lengths[f]) continue;
      x += faces[f * 3];
      y += faces[f * 3 + 1];
      z += faces[f * 3 + 2];
    }
    const l = Math.hypot(x, y, z) || 1;
    normals[v] = x / l;
    normals[v + 1] = y / l;
    normals[v + 2] = z / l;
  }
  return normals;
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
