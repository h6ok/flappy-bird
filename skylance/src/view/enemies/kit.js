/**
 * Modelling kit for enemy craft: every model is a few merged geometries with
 * baked vertex colours, so all craft share the materials below.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Dark bodies that stand out against sky and water, with hot accents. */
export const INK = {
  hull: 0x453c62, plate: 0x6e6494, dark: 0x272236, steel: 0x8d88a4,
  red: 0xe8322b, orange: 0xff7a1c, magenta: 0xe8267c, bone: 0xd9cfc0,
  stone: 0x6a6076, stoneLight: 0x9c90a6, verdigris: 0x3a9c88, copper: 0xb9642f,
};
/** Hot reds and magentas only: glowing amber belongs to solid scenery. Weak points are magenta. */
export const GLOW = { red: 0xff2a1c, orange: 0xff5a1a, magenta: 0xff2c86, rose: 0xff8fb4, white: 0xfff0f2, ember: 0x5c1a0c };

export const materials = {
  hull: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5, metalness: 0.25, emissive: 0x1a1220 }),
  // Above 1, so that bloom picks it up.
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(2.4) }),
  flash: new THREE.MeshBasicMaterial({ color: 0xfff3e2 }),
  charge: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a30).multiplyScalar(2.6), transparent: true, opacity: 0.75, depthWrite: false }),
  shield: new THREE.MeshBasicMaterial({ color: 0xff3f96, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
  foam: new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
};

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const scaling = new THREE.Vector3();

/** Mirror in x and restore the winding, so that faces still point outwards. */
function mirrored(geometry) {
  const copy = geometry.clone();
  const { array } = copy.attributes.position;
  const colors = copy.attributes.color.array;
  for (let i = 0; i < array.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      array[i + k * 3] *= -1;
    }
    for (let k = 0; k < 3; k++) {
      [array[i + 3 + k], array[i + 6 + k]] = [array[i + 6 + k], array[i + 3 + k]];
      [colors[i + 3 + k], colors[i + 6 + k]] = [colors[i + 6 + k], colors[i + 3 + k]];
    }
  }
  return copy;
}

/** Bake a soft top light into the vertex colours, face by face. */
function paint(geometry, color, shade) {
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const base = new THREE.Color(color);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const up = b.cross(c).normalize().y;
    const k = shade ? 0.86 + up * 0.22 : 1;
    for (let v = 0; v < 3; v++) colors.set([base.r * k, base.g * k, base.b * k], (i + v) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Collects shapes and merges them. `place` is { at, rot, scale }.
 * `both` adds a mirrored copy on the other side.
 */
export function sculpt({ shade = true } = {}) {
  const pieces = [];
  const prepare = (geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) => {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(piece.attributes)) if (name !== 'position') piece.deleteAttribute(name);
    scaling.fromArray(Array.isArray(scale) ? scale : [scale, scale, scale]);
    piece.applyMatrix4(matrix.compose(position.fromArray(at), quaternion.setFromEuler(euler.fromArray(rot)), scaling));
    paint(piece, color, shade);
    return piece;
  };
  const builder = {
    add(geometry, color, place) {
      pieces.push(prepare(geometry, color, place));
      return builder;
    },
    both(geometry, color, place) {
      const piece = prepare(geometry, color, place);
      pieces.push(piece, mirrored(piece));
      return builder;
    },
    done: () => mergeGeometries(pieces),
  };
  return builder;
}

export const hull = (geometry) => new THREE.Mesh(geometry, materials.hull);
export const glow = (geometry) => new THREE.Mesh(geometry, materials.glow);

/** Bevelled plate seen from above: points are [x, z], thickness goes along y. */
export function plate(points, thickness = 0.2, bevel = 0.07) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 })
    .rotateX(Math.PI / 2)
    .translate(0, thickness / 2, 0);
}

/** Bevelled profile facing the viewer: points are [x, y], depth goes along z. */
export function slab(points, depth = 1, bevel = 0.1) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 })
    .translate(0, 0, -depth / 2);
}

/** Box with bevelled edges. */
export function block(width, height, depth, bevel = Math.min(width, height, depth) * 0.16) {
  const x = width / 2 - bevel;
  const y = height / 2 - bevel;
  return slab([[-x, -y], [x, -y], [x, y], [-x, y]], depth - bevel * 2, bevel);
}

/** Tapered round piece along z, `front` radius towards +z. */
export const barrel = (front, back, length, sides = 8) =>
  new THREE.CylinderGeometry(front, back, length, sides).rotateX(Math.PI / 2);

/** Pointed piece along +z. */
export const spike = (radius, length, sides = 6) => new THREE.ConeGeometry(radius, length, sides).rotateX(Math.PI / 2);

/** Surface of revolution around y from [radius, y] pairs. */
export const turned = (profile, sides = 8) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

export const ball = (radius, detail = 1) => new THREE.IcosahedronGeometry(radius, detail);
export const hoop = (radius, tube, sides = 24, tubeSides = 6, arc = Math.PI * 2) => new THREE.TorusGeometry(radius, tube, tubeSides, sides, arc);

/** Build once, on first use. */
export function lazy(make) {
  let made;
  return () => (made ??= make());
}

const orb = lazy(() => new THREE.IcosahedronGeometry(1, 2));

/** Glowing ball at a muzzle that grows while an attack charges up. */
export function chargeOrb(at) {
  const mesh = new THREE.Mesh(orb(), materials.charge);
  mesh.position.fromArray(at);
  mesh.visible = false;
  return mesh;
}
