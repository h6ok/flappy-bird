/** Everything that floats. */
import * as THREE from 'three';
import { assemble, box, column, flag, pane, part, triangles } from '../shaping.js';

/** Hull parts from cross sections: pointed bow at +z, flat stern. */
function hull(length, beam, height, stripe) {
  const cuts = [[-0.5, 0.72, 0.1], [-0.25, 0.95, 0], [0.1, 1, 0], [0.34, 0.68, 0.14], [0.5, 0.04, 0.42]];
  const ring = ([t, w, lift]) => {
    const z = t * length;
    const x = (w * beam) / 2;
    return [[-x, height * (1 + lift), z], [-x * 0.92, height * 0.42, z], [-x * 0.4, -height * 0.5, z * 0.94], [x * 0.4, -height * 0.5, z * 0.94], [x * 0.92, height * 0.42, z], [x, height * (1 + lift), z]];
  };
  // One list of triangles per colour, so the paint runs in clean lines.
  const faces = { side: [], white: [], keel: [], deck: [] };
  const strakes = ['side', 'white', 'keel', 'white', 'side'];
  const quad = (list, a, b, c, d) => list.push(...a, ...b, ...c, ...a, ...c, ...d);
  const sink = ([x, y, z]) => [x * 0.86, y - height * 0.3, z];
  const sections = cuts.map(ring);
  for (let i = 1; i < sections.length; i += 1) {
    const [p, q] = [sections[i - 1], sections[i]];
    for (let k = 0; k < 5; k += 1) quad(faces[strakes[k]], p[k], p[k + 1], q[k + 1], q[k]);
    quad(faces.deck, sink(p[5]), sink(p[0]), sink(q[0]), sink(q[5]));
    quad(faces.side, p[5], sink(p[5]), sink(q[5]), q[5]);
    quad(faces.side, sink(p[0]), p[0], q[0], sink(q[0]));
  }
  const s = sections[0];
  quad(faces.side, s[0], s[5], s[4], s[1]);
  quad(faces.white, s[1], s[4], s[3], s[2]);
  const paint = { side: stripe, white: 0xfff6e6, keel: 0xb0472f, deck: 0xd2a56c };
  return Object.entries(faces).map(([name, list]) => part(triangles(list), paint[name], { vary: 0.03 }));
}

/** Striped cloth of a bellied sail between three corners, visible from both sides. */
function sail(foot, height, z, tone, belly) {
  const at = (u, v) => [Math.sin(u * Math.PI) * (1 - v) * belly, 2.1 + v * height, z + (1 - v) * u * foot];
  const cloth = [[], []];
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const out = cloth[j % 2];
      const [a, b, c, d] = [at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)];
      out.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  return cloth.map((list, i) => part(triangles(list), i ? tone : 0xfff8ec, { vary: 0.03 }));
}

export function sailBoat() {
  return assemble([
    ...hull(10, 3, 1.3, 0x2f7fb0),
    part(column(0.09, 0.14, 10.5, 6, 0, 0.6, 0.3), 0x8a6242), part(box(0.14, 0.14, 4.6, 0, 1.95, -2), 0x8a6242),
    ...sail(-4.4, 8, 0.2, 0xf28a5c, 0.8), ...sail(3.6, 6.4, 0.6, 0xffd9a0, 0.6),
    part(box(1.5, 0.8, 2.2, 0, 1.4, -1.8), 0xf4ead6), part(pane(1, 0.4, 0, 1.45, -0.68), 0x34506e),
    flag(1.8, 0.8, 0, 10.8, 0.3, 0xe2574c, Math.PI / 2),
  ], { shade: 0.6, cells: 30 });
}

export function fishingBoat() {
  const parts = [
    ...hull(12, 4, 1.8, 0x2c8f83),
    part(box(2.5, 2.6, 3, 0, 2.5, -2.2), 0xfff4e2), part(box(3, 0.3, 3.8, 0, 3.95, -2.1), 0xd9503c),
    part(pane(2, 0.8, 0, 3, -0.68), 0x34506e),
    part(pane(2.2, 0.8, 2.2, 3, 1.27, Math.PI / 2), 0x34506e), part(pane(2.2, 0.8, -2.2, 3, 1.27, -Math.PI / 2), 0x34506e),
    part(column(0.1, 0.15, 6, 6, 0, 1.2, 1.4), 0x8a6242),
    part(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 5).rotateX(0.95).translate(0, 4.4, 3.4), 0x8a6242),
    part(box(1.4, 0.9, 1.4, 0.5, 1.7, 2.4), 0xe8a13c), part(box(1, 0.7, 1, -0.8, 1.6, 1.8), 0x4d7f9e),
    part(new THREE.OctahedronGeometry(0.25).translate(0, 7.4, 1.4), 0xffe0a0, { glow: 2.4 }), flag(1.6, 0.9, 0, 6.4, 1.4, 0xffc64a, Math.PI / 2),
  ];
  for (const side of [-1, 1]) for (const z of [-3.4, -0.6, 2]) parts.push(part(new THREE.TorusGeometry(0.34, 0.13, 5, 8).rotateY(Math.PI / 2).translate(side * 2.05, 1.1, z), 0x35455c));
  return assemble(parts, { shade: 0.6, cells: 30 });
}

/** Channel marker: float, caged mast, solar collar and lamp. */
function buoy(tone, detail) {
  if (!detail) {
    return [
      part(column(1.6, 1.3, 1, 6, 0, 0.2, 0), 0xfff2e0), part(column(0.35, 1.3, 3.2, 4, 0, 1.2, 0), tone),
      part(new THREE.OctahedronGeometry(0.55).translate(0, 4.7, 0), tone, { glow: 2.6 }),
    ];
  }
  const parts = [
    part(column(1.5, 1.2, 0.7, 12, 0, 0.3, 0), 0xfff2e0), part(column(1.62, 1.62, 0.28, 12, 0, 0.1, 0), 0x35455c), part(column(1.25, 1.5, 0.35, 12, 0, 1, 0), tone),
    part(column(0.22, 0.3, 3.3, 6, 0, 1.2, 0), 0x55657e), part(column(0.8, 0.8, 0.12, 8, 0, 3.1, 0), 0x55657e),
    part(new THREE.IcosahedronGeometry(0.46, 1).translate(0, 4.7, 0), tone, { glow: 2.6 }),
    part(new THREE.ConeGeometry(0.6, 0.5, 8).translate(0, 5.4, 0), tone),
  ];
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    parts.push(part(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 4).rotateZ(0.24).translate(0.85, 2.3, 0).rotateY(angle), tone));
    parts.push(part(box(0.06, 0.9, 0.7).rotateZ(-0.5).translate(0.62, 3.6, 0).rotateY(angle), 0x2c4a7a));
  }
  return parts;
}

/** Both markers of the channel, red to the left and green to the right of the rail. */
export function buoyPair(detail) {
  const place = (parts, x) => parts.map((p) => p.scale(0.62, 0.62, 0.62).translate(x, 0, 0));
  // Too far apart to shade each other, and too small for one voxel grid.
  return assemble([...place(buoy(0xff5a3c, detail), -22), ...place(buoy(0x3fe0a0, detail), 22)], { shade: 0 });
}
