/**
 * Builds the geometry of a machine: shapes from the hull modelling kit, sorted
 * into joints that can move on their own, all in one geometry. A copy costs
 * one instance of one draw call, however many joints it has (see fleet.js).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createKit } from '../ship/model/kit.js';
import { bakeOcclusion } from './occlusion.js';

/**
 * The ship's plates have rounded corners; there are too many here, seen from
 * too far, for that. These have a sharp outline and one chamfer.
 */
function sparing(kit) {
  const { loft } = kit;
  kit.loft = (profile, sections, paint, options) => loft(profile, sections, paint, { bend: 1, smooth: 3, ...options });
  kit.plate = (corners, thickness, inset, top, bottom = top, edge = top) => {
    const n = corners.length;
    const middle = [0, 1, 2].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / n);
    const layer = (shrink, height, wear) => corners.map((p) => [
      p[0] + (middle[0] - p[0]) * shrink, p[1] + height, p[2] + (middle[2] - p[2]) * shrink, wear,
    ]);
    const under = layer(inset * 0.6, -thickness, 0.3);
    const rim = layer(0, thickness * 0.55, 0.8);
    const face = layer(inset, thickness, 0.8);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      kit.quad(under[i], under[j], rim[j], rim[i], edge, middle);
      kit.quad(rim[i], rim[j], face[j], face[i], edge, middle);
    }
    kit.fan(face.map(([x, y, z]) => [x, y, z, 0]), top, middle);
    kit.fan(under, bottom, middle);
  };
  // Follows its outline: outwards on the way up z, inwards on the way back, so one outline can draw lips and bores.
  kit.lathe = (rings, { segments = 20, hollow = false } = {}) => {
    const point = ([z, r], i) => {
      const a = (i / segments) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    };
    for (let s = 0; s < rings.length - 1; s++) {
      const [a, b] = [rings[s], rings[s + 1]];
      const way = hollow ? -1 : 1;
      const [out, up] = [(b[0] - a[0]) * way, (a[1] - b[1]) * way];
      for (let i = 0; i < segments; i++) {
        const angle = ((i + 0.5) / segments) * Math.PI * 2;
        const p = point(a[1] > b[1] ? a : b, i);
        const inside = [p[0] - Math.cos(angle) * out * 9, p[1] - Math.sin(angle) * out * 9, p[2] - up * 9];
        kit.quad(point(a, i), point(a, i + 1), point(b, i + 1), point(b, i), [a[2], a[2], b[2], b[2]], inside);
      }
    }
  };
  return kit;
}

/**
 * @typedef {object} Model
 * @property {THREE.BufferGeometry} geometry everything at rest, in metres
 * @property {{ name: string, parent: string | null, rest: THREE.Matrix4, part: string }[]} joints
 *
 * @param {{ scale?: number, turned?: boolean }} [options] `scale` from
 *   modelling units to metres; `turned` models are drawn nose to -Z like the
 *   ship and are turned round to face it
 */
export function createForge({ scale = 1, turned = false } = {}) {
  const joints = [];
  const pieces = [];
  const place = new THREE.Matrix4().makeRotationY(turned ? Math.PI : 0);
  const sized = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(place);
  const unsized = sized.clone().invert();
  const world = new Map(); // rest matrices in modelling units

  const forge = {
    /**
     * A node that can move. Its shapes are drawn relative to `move`/`turn`.
     * @param {{ move?: number[], turn?: number[], parent?: string, part?: string }} [rest]
     *   `part` names the weak point whose damage the joint shows
     */
    joint(name, { move = [0, 0, 0], turn = [0, 0, 0], parent = null, part } = {}) {
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(...move),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
        new THREE.Vector3(1, 1, 1),
      );
      world.set(name, parent ? world.get(parent).clone().multiply(local) : local);
      // Conjugated, so that the node's own axes keep pointing the way the game's do.
      joints.push({
        name, parent, rest: sized.clone().multiply(local).multiply(unsized),
        part: part ?? joints.find((j) => j.name === parent)?.part ?? 'body',
      });
      return forge;
    },
    /**
     * @param {(kit: ReturnType<typeof createKit>) => void} draw
     * @param {{ shed?: number, apart?: boolean }} [options] the piece falls off
     *   at that damage (0..1); wrecks are shaded `apart` from what they replace
     */
    add(name, draw, { shed = 0, apart = false } = {}) {
      const kit = sparing(createKit());
      draw(kit);
      pieces.push({ geometry: kit.build(), joint: joints.findIndex((j) => j.name === name), name, shed, apart });
      return forge;
    },
    /** @returns {Model} */
    build() {
      for (const { geometry, joint, name, shed } of pieces) {
        geometry.applyMatrix4(world.get(name));
        const { count } = geometry.attributes.position;
        // The kit's spare channel carries when the piece comes off.
        geometry.setAttribute('flare', new THREE.BufferAttribute(new Float32Array(count).fill(shed), 1));
        geometry.setAttribute('joint', new THREE.BufferAttribute(new Float32Array(count).fill(joint), 1));
      }
      bakeOcclusion(pieces.filter((p) => !p.apart).map((p) => p.geometry));
      for (const piece of pieces) if (piece.apart) bakeOcclusion([piece.geometry]);
      const geometry = mergeGeometries(pieces.map((p) => p.geometry));
      geometry.applyMatrix4(sized);
      return { geometry, joints };
    },
  };
  return forge;
}

/** Build once, on first use. */
export function lazy(make) {
  let made;
  return () => (made ??= make());
}

/** Six-sided and chined outlines for `kit.loft`, starting right and going up. */
export const HEX = [[1, 0], [0.5, 0.9], [-0.5, 0.9], [-1, 0], [-0.5, -0.9], [0.5, -0.9]];
export const CHINE = [[1, -0.1], [0.5, 0.7], [0, 1], [-0.5, 0.7], [-1, -0.1], [0, -0.75]];

/** Bevelled plate that faces ±z, from [x, y] corners. */
export function slab(kit, corners, depth, top, { bottom = top, edge = top, inset = 0.1, round = 0.08 } = {}) {
  kit.at({ turn: [Math.PI / 2, 0, 0] }, () => kit.plate(corners.map(([x, y]) => [x, 0, -y]), depth / 2, inset, top, bottom, edge, round));
}

/** Body of revolution around y from [height, radius, paint] rings. */
export function spun(kit, rings, options) {
  kit.at({ turn: [-Math.PI / 2, 0, 0] }, () => kit.lathe(rings, options));
}

/** Round gun barrel along ±z from `from` to `to`, with a brake and a dark bore. */
export function barrel(kit, [x, y, from], to, radius, paint, brake, bore) {
  const way = Math.sign(to - from);
  const length = Math.abs(to - from);
  kit.at({ move: [x, y, from], turn: [0, way < 0 ? Math.PI : 0, 0] }, () => {
    kit.lathe([
      [0, 0, paint], [0, radius * 1.35, paint], [length * 0.3, radius * 1.3, paint], [length * 0.34, radius, paint],
      [length * 0.8, radius * 0.86, paint], [length * 0.81, radius * 1.4, brake], [length, radius * 1.32, brake],
      [length, radius * 0.75, bore], [length * 0.93, 0, bore],
    ], { segments: 12 });
  });
}
