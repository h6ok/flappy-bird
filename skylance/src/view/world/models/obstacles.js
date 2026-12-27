/**
 * Obstacle models, centred on the collision box and filling it: `hw`, `hh`, `hd`
 * are its half extents. Slate stone of an older people; amber light marks
 * everything that is solid.
 */
import * as THREE from 'three';
import { assemble, box, hash, pane, part, triangles } from '../shaping.js';

const LIGHT = 0x93a1b8;
const PLAIN = 0x7887a1;
const MID = 0x5d6d88;
const DARK = 0x2a3549;
const MOSS = 0x5f7f5c;
const AMBER = 0xff9a2e;
const lamp = { glow: 2.4, vary: 0 };

/** A square block whose corners are knocked off by different amounts. */
function block(w, h, d, y, seed = 1, cut = 0.14) {
  const [x, z] = [w / 2, d / 2];
  const c = [0, 1, 2, 3].map((i) => Math.min(w, d) * cut * (0.35 + hash(i, seed) * 1.3));
  const shape = new THREE.Shape([
    [-x + c[0], -z], [x - c[1], -z], [x, -z + c[1]], [x, z - c[2]], [x - c[2], z], [-x + c[3], z], [-x, z - c[3]], [-x, -z + c[0]],
  ].map(([px, pz]) => new THREE.Vector2(px, pz)));
  return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - h / 2, 0);
}

/** Do something for each of the four sides; `add` gets the turn, the distance of the face and its width. */
const sides = (w, d, add) => [0, 1, 2, 3].flatMap((i) => add((i * Math.PI) / 2, (i % 2 ? w : d) / 2, i % 2 ? d : w));

/** A V-shaped groove cut into a face. */
function chevron(width, height, y, depth, turn, tone, options) {
  const t = height * 0.36;
  const [w, h] = [width / 2, height / 2];
  const flat = [[-w, h], [0, -h + t], [0, -h], [-w, h - t], [0, -h + t], [w, h], [w, h - t], [0, -h]];
  const v = ([a, b]) => [a, b + y, depth];
  const [a, b, c, e, f, g, i, j] = flat.map(v);
  return part(triangles([a, e, c, a, c, b, f, j, i, f, i, g].flat()).rotateY(turn), tone, options);
}

/** Shared foot (down below the waterline) of a tower. */
const foot = (w, d, hh, height, seed) => [
  part(block(w * 0.985, height - 1, d * 0.985, -hh + height / 2 + 0.5, seed, 0.09), MID, { seed }),
  part(block(w * 0.97, 4, d * 0.97, -hh - 1, seed, 0.09), MOSS, { seed }),
  part(block(w, 0.35, d, -hh + 1.05, seed, 0.09), DARK),
  part(block(w * 0.93, 0.5, d * 0.93, -hh + height + 0.25, seed + 1), DARK),
];

/** Crumbled battlements within the top `height` metres; one corner still reaches the full height. */
function crown(w, d, top, height, seed) {
  const parts = [part(block(w, height * 0.4, d, top - height * 0.8, seed, 0.1), LIGHT)];
  for (let i = 0; i < 4; i += 1) {
    const [sx, sz] = [i % 2 ? 1 : -1, i > 1 ? 1 : -1];
    const tall = height * 0.6 * (i === seed % 4 ? 1 : 0.45 + hash(i, seed) * 0.5);
    parts.push(part(box(w * 0.36, tall, d * 0.36, sx * w * 0.31, top - height * 0.6 + tall / 2, sz * d * 0.31), PLAIN, { seed: i + seed }));
  }
  return parts;
}

/** Stacked drums with worn corners and chevrons. */
function drumTower(w, h, d) {
  const hh = h / 2;
  const [base, top] = [Math.min(2.8, h * 0.15), Math.min(2.6, h * 0.13)];
  const parts = [...foot(w, d, hh, base, 3), ...crown(w, d, hh, top, 6)];
  const span = h - base - top;
  const count = Math.max(2, Math.round(span / 3.4));
  const size = span / count;
  for (let i = 0; i < count; i += 1) {
    const y = -hh + base + (i + 0.5) * size;
    const slim = 0.9 + hash(i, count) * 0.07;
    parts.push(part(block(w * slim, size - 0.3, d * slim, y, i + 5, 0.17), i % 2 ? LIGHT : PLAIN, { seed: i + 3 }));
    const lit = i === 1 || i === count - 1;
    parts.push(part(block(w * (lit ? 0.96 : 0.82), 0.42, d * (lit ? 0.96 : 0.82), y - size / 2, i + 5, 0.17), lit ? AMBER : DARK, lit ? lamp : {}));
    parts.push(...sides(w * slim, d * slim, (turn, out, wide) => [chevron(wide * 0.46, size * 0.52, y, out + 0.03, turn, i % 2 ? MID : DARK, { vary: 0 })]));
  }
  return parts;
}

/** Four corner piers around a dark core with standing light. */
function piers(w, h, d) {
  const hh = h / 2;
  const [base, top] = [Math.min(2.4, h * 0.13), Math.min(1.8, h * 0.1)];
  const parts = [
    ...foot(w, d, hh, base, 8), part(block(w * 0.72, h - base, d * 0.72, (base - top * 0.4) / 2, 4, 0.05), DARK),
    part(block(w, top * 0.55, d, hh - top * 0.28, 9, 0.12), LIGHT), part(block(w * 0.9, top * 0.45, d * 0.9, hh - top * 0.78, 7, 0.1), MID),
  ];
  const low = -hh + base;
  const span = h - base - top;
  const floors = Math.max(2, Math.round(span / 5));
  for (let i = 0; i < 4; i += 1) {
    const [sx, sz] = [i % 2 ? 1 : -1, i > 1 ? 1 : -1];
    for (let f = 0; f < floors; f += 1) {
      const inset = hash(i * 7 + f, 5) * 0.025;
      const size = span / floors;
      parts.push(part(block(w * 0.27, size - 0.16, d * 0.27, low + (f + 0.5) * size, i + f, 0.16).translate(sx * w * (0.355 - inset), 0, sz * d * (0.355 - inset)), (f + i) % 2 ? LIGHT : PLAIN, { seed: i * 9 + f }));
    }
  }
  for (let f = 1; f <= floors; f += 1) {
    const y = low + (f * span) / floors;
    if (f < floors) parts.push(part(block(w * 0.985, 0.75, d * 0.985, y, f, 0.1), MID, { seed: f }));
    parts.push(...sides(w * 0.72, d * 0.72, (turn, out, wide) => [
      part(pane(wide * 0.13, (span / floors) * 0.62, 0, y - span / floors / 2, out + 0.04, turn), AMBER, lamp),
      part(pane(wide * 0.5, 0.2, 0, y - span / floors * 0.12, out + 0.04, turn), MID),
    ]));
  }
  return parts;
}

/** Offset monoliths, each a little out of true, with a snapped top. */
function monolith(w, h, d) {
  const hh = h / 2;
  const base = Math.min(2.2, h * 0.12);
  const parts = foot(w, d, hh, base, 14);
  const cuts = [0, 0.3, 0.52, 0.8, 1];
  const span = h - base - Math.min(2.4, h * 0.12);
  for (let i = 0; i < 4; i += 1) {
    const [from, to] = [-hh + base + cuts[i] * span, -hh + base + cuts[i + 1] * span];
    const wide = i % 2 ? 0.86 : 0.97;
    const y = (from + to) / 2;
    parts.push(part(block(w * wide, to - from - 0.3, d * wide, y, i + 20, 0.2), [PLAIN, MID, LIGHT, PLAIN][i], { seed: i + 11 }));
    if (i) parts.push(part(block(w * 0.9, 0.44, d * 0.9, from, i + 20, 0.2), i % 2 ? AMBER : DARK, i % 2 ? lamp : {}));
    parts.push(...sides(w * wide, d * wide, (turn, out, face) => {
      const tall = to - from;
      return [
        part(pane(face * 0.52, 0.28, 0, y + tall * 0.3, out + 0.03, turn), DARK, { vary: 0 }), part(pane(face * 0.52, 0.28, 0, y - tall * 0.3, out + 0.03, turn), DARK, { vary: 0 }),
        part(pane(0.28, tall * 0.44, -face * 0.24, y, out + 0.03, turn), DARK, { vary: 0 }), part(pane(0.28, tall * 0.44, face * 0.24, y, out + 0.03, turn), DARK, { vary: 0 }),
        part(new THREE.CircleGeometry(Math.min(face, tall) * 0.12, 6).translate(0, y, out + 0.04).rotateY(turn), i === 2 ? AMBER : DARK, i === 2 ? lamp : { vary: 0 }),
      ];
    }));
  }
  // The break: a slanted stump on the last stone.
  const stump = block(w * 0.9, hh - (-hh + base + span), d * 0.9, (hh + (-hh + base + span)) / 2, 31, 0.18);
  const { position } = stump.attributes;
  const floor = -hh + base + span + 0.1;
  for (let i = 0; i < position.count; i += 1) {
    if (position.getY(i) > floor + 0.2) position.setY(i, floor + (hh - floor) * Math.max(0.12, 0.5 + position.getX(i) / w - (position.getZ(i) / d) * 0.4));
  }
  parts.push(part(stump, LIGHT, { seed: 5 }));
  return parts;
}

/** Machine-like pylon: buttress fins through a ribbed core. */
function pylon(w, h, d) {
  const hh = h / 2;
  const base = Math.min(2.6, h * 0.14);
  const low = -hh + base;
  const span = h - base;
  const parts = [...foot(w, d, hh, base, 17), part(block(w * 0.84, span, d * 0.84, low + span / 2, 2, 0.24), MID)];
  for (const [fw, fd] of [[1, 0.3], [0.3, 1]]) {
    parts.push(part(box(w * fw, span * 0.94, d * fd, 0, low + span * 0.47, 0), PLAIN));
    parts.push(part(box(w * fw * 0.9, span * 0.06, d * fd * 0.9, 0, hh - span * 0.03, 0), LIGHT));
  }
  const ribs = Math.max(4, Math.round(span / 1.9));
  for (let i = 0; i < ribs; i += 1) {
    const y = low + ((i + 0.5) / ribs) * span * 0.94;
    const lit = i % 4 === 2;
    parts.push(part(block(w * 0.93, lit ? 0.5 : 0.8, d * 0.93, y, 3, 0.26), lit ? AMBER : i % 2 ? LIGHT : DARK, lit ? lamp : {}));
  }
  // The corners between the fins: a recessed shaft with lamps, held by brackets.
  for (let i = 0; i < 4; i += 1) {
    const turn = Math.PI / 4 + (i * Math.PI) / 2;
    const out = Math.min(w, d) * 0.47;
    parts.push(part(box(w * 0.17, span * 0.86, 0.5, 0, low + span * 0.45, out).rotateY(turn), DARK));
    for (let k = 0; k < 4; k += 1) {
      const y = low + span * (0.12 + k * 0.22);
      parts.push(part(pane(w * 0.07, span * 0.11, 0, y, out + 0.27, turn), k % 2 ? MID : AMBER, k % 2 ? {} : lamp));
      parts.push(part(box(w * 0.26, 0.55, 0.9, 0, y + span * 0.11, out).rotateY(turn), LIGHT, { seed: k }));
    }
  }
  return parts.concat(sides(w, d, (turn, out, wide) => [
    part(pane(wide * 0.12, span * 0.8, 0, low + span * 0.45, out + 0.02, turn), DARK, { vary: 0 }),
    chevron(wide * 0.24, 1.6, low + span * 0.88, out + 0.05, turn, AMBER, lamp),
  ]));
}

/** Towers that carry a beam; they stand outside the flight corridor. */
function carriers(hw, hh, y, reach) {
  const parts = [];
  for (const side of [-1, 1]) {
    const tall = y + hh + 6;
    const tower = [
      part(block(6, tall + 2, 6, hh + 6 - tall / 2 - 1, 4 + side, 0.12), MID),
      part(block(7.2, 2.6, 7.2, -y + 1.9, 3), PLAIN), part(block(7.1, 3, 7.1, -y - 0.8, 3), MOSS), part(block(7, 1, 7, hh + 1.6, 5), PLAIN), part(block(7.2, 1.2, 7.2, hh + 5, 6), LIGHT),
      part(block(4.8, 2.6, 4.8, hh + 6.9, 7), PLAIN), part(new THREE.ConeGeometry(4.2, 3.6, 4).rotateY(Math.PI / 4).translate(0, hh + 10, 0), 0x3c4a66),
      part(box(0.5, 2, 0.5, 0, hh + 12.4, 0), LIGHT), part(new THREE.OctahedronGeometry(0.6).translate(0, hh + 13.8, 0), AMBER, lamp),
      ...sides(6, 6, (turn, out) => [
        part(pane(1.3, 2.4, 0, hh + 3.4, out + 0.05, turn), AMBER, lamp),
        chevron(3, 2, -hh - 2.6, out + 0.05, turn, DARK, { vary: 0 }), part(pane(0.6, Math.max(1, y - hh - 6), 0, (-hh - 4 - y) / 2 + 1, out + 0.05, turn), DARK, { vary: 0 }),
      ]),
    ];
    parts.push(...tower.map((p) => p.translate(side * (hw + reach), 0, 0)));
  }
  return parts;
}

/** Stone bridge: panelled web between two courses. */
function stoneBeam({ hw, hh, hd, y }) {
  const [w, h, d] = [hw * 2, hh * 2, hd * 2];
  const parts = [part(box(w, h * 0.6, d * 0.84), MID), ...carriers(hw, hh, y, 2.4)];
  const bays = Math.max(3, Math.round(w / 6));
  const bay = w / bays;
  for (let i = 0; i < bays; i += 1) {
    const x = -hw + (i + 0.5) * bay;
    // Courses of slightly uneven stones.
    for (const [side, tone] of [[1, LIGHT], [-1, PLAIN]]) {
      for (const half of [-1, 1]) parts.push(part(box(bay / 2 - 0.08, h * 0.2, d * (0.96 + hash(i + half, side + 4) * 0.04), x + (half * bay) / 4, side * h * 0.4, 0), tone, { seed: i * 3 + half + 2 }));
    }
    parts.push(part(box(bay - 2, h * 0.2, d * 0.9, x, 0, 0), AMBER, lamp));
    parts.push(part(box(bay - 1.7, h * 0.07, d * 0.95, x, h * 0.14, 0), DARK), part(box(bay - 1.7, h * 0.07, d * 0.95, x, -h * 0.14, 0), DARK));
  }
  for (let i = 0; i <= bays; i += 1) {
    const x = Math.max(-hw + 0.5, Math.min(hw - 0.5, -hw + i * bay));
    parts.push(part(box(1, h * 0.98, d, x, 0, 0), PLAIN, { seed: i }));
  }
  return parts;
}

/** Truss bridge: crossed braces over a lit core. */
function trussBeam({ hw, hh, hd, y }) {
  const [w, h, d] = [hw * 2, hh * 2, hd * 2];
  const parts = [
    part(box(w, h * 0.5, d * 0.5), DARK), part(box(w, h * 0.17, d, 0, hh - h * 0.085, 0), LIGHT), part(box(w, h * 0.17, d, 0, -hh + h * 0.085, 0), LIGHT),
    ...carriers(hw, hh, y, 2.4),
  ];
  const bays = Math.max(4, Math.round(w / 4));
  const bay = w / bays;
  const slope = Math.atan2(h * 0.66, bay * 0.9);
  for (let i = 0; i < bays; i += 1) {
    const x = -hw + (i + 0.5) * bay;
    parts.push(part(box(0.5, h, d * 0.98, x - bay / 2 + 0.25, 0, 0), PLAIN, { seed: i }));
    for (const z of [-1, 1]) {
      for (const lean of [-1, 1]) parts.push(part(box(Math.hypot(bay * 0.9, h * 0.66), 0.3, 0.26).rotateZ(slope * lean).translate(x, 0, z * hd * (lean > 0 ? 0.88 : 0.8)), PLAIN));
      parts.push(part(box(bay * 0.5, h * 0.2, 0.2, x, 0, z * d * 0.26), AMBER, lamp));
    }
  }
  parts.push(part(box(0.5, h, d * 0.98, hw - 0.25, 0, 0), PLAIN));
  return parts;
}

const tower = (shape) => ({ hw, hh, hd }, materials) => ({ geometry: assemble(shape(hw * 2, hh * 2, hd * 2), { shade: 0.7 }), material: materials.obstacle });
const bridge = (shape) => (o, materials) => ({ geometry: assemble(shape(o), { shade: 0.7, cells: 72 }), material: materials.obstacle });

/** Designs by obstacle type: `(obstacle, materials) => ({ geometry, material })`; one is picked per place. */
export const OBSTACLES = {
  pillar: [drumTower, piers, monolith, pylon].map(tower),
  beam: [stoneBeam, trussBeam].map(bridge),
};
