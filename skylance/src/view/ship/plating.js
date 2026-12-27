/** Builds smooth, bevelled hull geometry from sections and plates, coloured per face. */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const CREASE = 0.62; // radians; flatter joints are shaded smooth

/** Replace every corner of a closed outline by a short curve. */
function roundCorners(outline, amount, steps) {
  const n = outline.length;
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  return outline.flatMap((corner, i) => {
    const a = mix(corner, outline[(i + n - 1) % n], amount);
    const b = mix(corner, outline[(i + 1) % n], amount);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      return mix(mix(a, corner, t), mix(corner, b, t), t);
    });
  });
}

/** Catmull-Rom through the sections, so hulls swell instead of kinking. */
function refineSections(sections, steps) {
  const full = sections.map(([z, w, h, x = 0, y = 0]) => [z, w, h, x, y]);
  const out = [];
  for (let i = 0; i < full.length - 1; i++) {
    const [a, b, c, d] = [full[Math.max(0, i - 1)], full[i], full[i + 1], full[Math.min(full.length - 1, i + 2)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  out.push(full.at(-1));
  // Overshoot must not turn a tapering end inside out.
  return out.map(([z, w, h, x, y]) => [z, Math.max(0.004, w), Math.max(0.004, h), x, y]);
}

export function createPlating() {
  const positions = [];
  const colors = [];
  const uvs = [];
  const colour = new THREE.Color();

  const api = {
    /** `inside` is any point behind the face; it decides which way it looks. */
    tri(a, b, c, hex, inside) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const facing = (uy * vz - uz * vy) * (a[0] - inside[0]) + (uz * vx - ux * vz) * (a[1] - inside[1]) + (ux * vy - uy * vx) * (a[2] - inside[2]);
      colour.set(hex);
      for (const p of facing < 0 ? [a, c, b] : [a, b, c]) {
        positions.push(p[0], p[1], p[2]);
        colors.push(colour.r, colour.g, colour.b);
        uvs.push(p[0] / 8 + 0.5, p[2] / 8 + 0.5); // panel lines are projected from above
      }
    },
    quad(a, b, c, d, hex, inside) {
      api.tri(a, b, c, hex, inside);
      api.tri(a, c, d, hex, inside);
    },
    fan(points, hex, inside) {
      for (let i = 1; i < points.length - 1; i++) api.tri(points[0], points[i], points[i + 1], hex, inside);
    },
    /**
     * Skin over cross-sections from nose to tail.
     * @param {number[][]} profile unit outline, one [x, y] per corner
     * @param {number[][]} sections [z, halfWidth, halfHeight, centreX, centreY]
     * @param {string[]} paint one colour per profile corner
     */
    loft(profile, sections, paint, { round = 0.22, bend = 3, smooth = 5, front = paint[0] } = {}) {
      const outline = roundCorners(profile, round, bend);
      const refined = refineSections(sections, smooth);
      const rings = refined.map(([z, w, h, cx, cy]) => outline.map(([x, y]) => [cx + x * w, cy + y * h, z]));
      const per = bend + 1;
      for (let s = 0; s < rings.length - 1; s++) {
        const [z, , , cx, cy] = refined[s];
        const inside = [cx, cy, (z + refined[s + 1][0]) / 2];
        for (let i = 0; i < outline.length; i++) {
          const j = (i + 1) % outline.length;
          api.quad(rings[s][i], rings[s][j], rings[s + 1][j], rings[s + 1][i], paint[Math.floor(i / per) % paint.length], inside);
        }
      }
      const [first, last] = [refined[0], refined.at(-1)];
      api.fan(rings[0], front, [first[3], first[4], first[0] + 1]);
      api.fan(rings.at(-1), '#20242e', [last[3], last[4], last[0] - 1]);
    },
    /** Flat ellipse facing backwards. */
    disc([x, y, z], rx, ry, hex) {
      const rim = Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 12) * Math.PI) * rx, y + Math.sin((i / 12) * Math.PI) * ry, z]);
      api.fan(rim, hex, [x, y, z - 1]);
    },
    /**
     * Plate with rounded corners and a soft bevel over an outline of [x, y, z].
     * @param {number} inset 0..1 how far the raised face shrinks to the middle
     */
    plate(corners, thickness, inset, top, bottom, edge, round = 0.12) {
      const outline = roundCorners(corners, round, 3);
      const n = outline.length;
      const middle = [0, 1, 2].map((k) => outline.reduce((sum, p) => sum + p[k], 0) / n);
      const layer = (shrink, height) => outline.map((p) => [
        p[0] + (middle[0] - p[0]) * shrink,
        p[1] + (middle[1] - p[1]) * shrink + height,
        p[2] + (middle[2] - p[2]) * shrink,
      ]);
      for (const [side, paint, rim] of [[1, top, edge], [-1, bottom, bottom]]) {
        const layers = [outline, layer(inset * 0.18, side * thickness * 0.6), layer(inset * 0.5, side * thickness * 0.9), layer(inset, side * thickness)];
        for (let l = 0; l < 3; l++) {
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            api.quad(layers[l][i], layers[l][j], layers[l + 1][j], layers[l + 1][i], l < 2 ? rim : paint, middle);
          }
        }
        api.fan(layers[3], paint, middle);
      }
    },
    /** Repeat everything `draw` adds on the other side as well. */
    bothSides(draw) {
      const first = positions.length;
      draw();
      api.reflect(first, positions.length);
    },
    /** Append a mirrored copy of the vertices from..to, keeping them facing out. */
    reflect(from, to) {
      for (let t = from; t < to; t += 9) {
        for (const v of [0, 6, 3]) {
          const k = t + v;
          positions.push(-positions[k], positions[k + 1], positions[k + 2]);
          colors.push(colors[k], colors[k + 1], colors[k + 2]);
          uvs.push(1 - uvs[(k / 3) * 2], uvs[(k / 3) * 2 + 1]);
        }
      }
    },
    build({ mirror = false } = {}) {
      if (mirror) {
        const end = positions.length;
        api.reflect(0, end);
        positions.splice(0, end);
        colors.splice(0, end);
        uvs.splice(0, (end / 3) * 2);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      return toCreasedNormals(geometry, CREASE);
    },
  };
  return api;
}
