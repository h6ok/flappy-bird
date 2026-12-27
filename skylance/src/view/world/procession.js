/**
 * Scenery that streams past: lanes of models beside the corridor, landmarks at
 * fixed places, spans high above the channel, and small things on the ground.
 * Slot `k` of a lane always holds the same model at the same rail distance, so a
 * place looks the same on every run, and only what is in view is placed.
 */
import * as THREE from 'three';
import { hash } from './shaping.js';

const AHEAD = 560; // fully hazed by then
const BEHIND = 45;
/** Nothing decorative comes closer to the rail than this. */
export const CORRIDOR = 24;
const CAPACITY = 24;
const DIRECTIONS = 32;
/** The nearest lane stays free this far around the start, where the title's craft stands. */
const STAGE_CLEAR = 85;
/** Ground cover is placed this far ahead; beyond, the water hides it. */
const COVER = { ahead: 150, behind: 24, near: 17, capacity: 64, row: 5, perRow: 4, wide: 62 };

const lerp = (a, b, t) => a + (b - a) * t;
const modulo = (a, b) => ((a % b) + b) % b;

/** How far a model reaches in each of DIRECTIONS directions around the vertical. */
function footprint({ attributes: { position } }) {
  const reach = new Float32Array(DIRECTIONS).fill(-Infinity);
  for (let d = 0; d < DIRECTIONS; d += 1) {
    const angle = (d / DIRECTIONS) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (let i = 0; i < position.count; i += 1) reach[d] = Math.max(reach[d], position.getX(i) * c + position.getZ(i) * s);
  }
  return reach;
}

/**
 * @typedef {object} Biome
 * @property {number} until rail distance
 * @property {{ models: string[], scale: [number, number], gap: number }[]} lanes near to far; `gap` is the share of empty slots
 * @property {string[]} [cover] small models on the ground
 * @property {number} [thick] how densely the ground is covered, 0..1
 *
 * @param {object} options
 * @param {{ near: (name: string) => THREE.BufferGeometry, far: (name: string) => THREE.BufferGeometry }} options.models
 * @param {THREE.Material} options.material
 * @param {{ biomeAt: (distance: number) => Biome, biomes: Biome[], landmarks: object[], spans?: object[] }} options.plan
 * @param {{ spacing: number, wide: [number, number], narrow: [number, number] }[]} options.lanes
 * @param {(x: number, along: number) => number} options.ground height of the ground
 * @param {number} [options.detail] copies further away than this use the light version
 * @param {number} [options.perRow] small models on every five metres of ground
 * @param {boolean} [options.rooted] models stand on the ground, which is land; otherwise they stand at sea level
 */
export function createProcession({ models, material, plan, lanes, ground, detail = 60, perRow = COVER.perRow, rooted = false }) {
  const root = new THREE.Group();
  const kinds = new Map();
  const { biomeAt, biomes, landmarks, spans = [] } = plan;
  const covers = new Set(biomes.flatMap(({ cover = [] }) => cover));
  const names = new Set([
    ...biomes.flatMap((b) => b.lanes.flatMap((lane) => lane.models)), ...[...landmarks, ...spans].map(({ model }) => model), ...covers,
  ]);

  function instanced(geometry, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  }
  function build(name) {
    const capacity = covers.has(name) ? COVER.capacity * (perRow / COVER.perRow) : CAPACITY;
    const geometry = models.near(name);
    kinds.set(name, { near: instanced(geometry, capacity), far: instanced(models.far(name), capacity), reach: footprint(geometry) });
  }

  const nearest = new Map(); // how near the nearest copy of each mesh is
  let eye = 0;
  const helper = new THREE.Object3D();
  function put(name, close, x, y, z, scale, turn, stretch = 1) {
    const kind = kinds.get(name);
    const mesh = close ? kind.near : kind.far;
    if (mesh.count >= mesh.instanceMatrix.count) return;
    helper.position.set(x, y, z);
    helper.rotation.set(0, turn, 0);
    helper.scale.set(scale, scale * stretch, scale);
    helper.updateMatrix();
    mesh.setMatrixAt(mesh.count, helper.matrix);
    nearest.set(mesh, Math.min(nearest.get(mesh) ?? Infinity, Math.hypot(x, eye - z)));
    mesh.count += 1;
  }
  /** Distance from the rail that keeps a turned model out of the corridor. */
  function beside(name, x, turn, side, size) {
    const angle = (side > 0 ? Math.PI : 0) + turn;
    const reach = kinds.get(name).reach[modulo(Math.round((angle / (Math.PI * 2)) * DIRECTIONS), DIRECTIONS)];
    return side * Math.max(x, CORRIDOR + 1 + reach * size);
  }
  const taken = (along, side, lane) => lane < 2
    && landmarks.some((mark) => mark.side === side && Math.abs(mark.at - along) < mark.clear * (lane ? 0.7 : 1));

  let lightFrom = detail;
  let screen = 0; // how narrow the screen is
  let placedAt = null;
  let behind = BEHIND;

  function placeSights(distance, narrow) {
    for (const { model, at, side, x, turn = 0, size = 1 } of landmarks) {
      const away = at - distance;
      if (away < -behind - 60 || away > AHEAD + 60) continue;
      const facing = side > 0 ? -turn : turn;
      const place = beside(model, lerp(x, 0, narrow), facing, side, size);
      put(model, Math.abs(away) < lightFrom * 1.7, place, rooted ? ground(place, at) : 0, -at, size, facing);
    }
    for (const { model, at, every = Infinity, size = 1, turn = 0 } of spans) {
      const step = every === Infinity ? 0 : every;
      const first = step ? Math.max(0, Math.ceil((distance - behind - at) / step)) : 0;
      const last = step ? Math.floor((distance + AHEAD - at) / step) : 0;
      for (let n = first; n <= last; n += 1) {
        const away = at + n * step - distance;
        if (away >= -behind && away <= AHEAD) put(model, Math.abs(away) < lightFrom * 1.25, 0, 0, -(away + distance), size, turn + (n % 2) * Math.PI);
      }
    }
  }
  function placeLane(lane, index, distance, narrow) {
    const last = Math.ceil((distance + AHEAD) / lane.spacing);
    for (let k = Math.floor((distance - behind) / lane.spacing) - 1; k <= last; k += 1) {
      for (const side of [-1, 1]) {
        const roll = (n) => hash(k, (index * 40 + 11 + side * 7) * 13 + n);
        const along = (k + 0.5 + (roll(3) - 0.5) * 0.4 + (side > 0 ? 0.4 : 0)) * lane.spacing;
        // Neighbouring biomes mingle at the border.
        const { models: list, scale, gap } = biomeAt(along + (roll(6) - 0.5) * 80).lanes[index];
        if (roll(0) < gap || taken(along, side, index) || (index === 0 && Math.abs(along) < STAGE_CLEAR)) continue;
        // Walk the list so neighbours differ, with the other side out of step.
        const name = list[modulo(k + (side > 0 ? 2 : 0), list.length)];
        const size = lerp(...scale, roll(2));
        const turn = roll(4) * Math.PI * 2;
        const x = lerp(lerp(lane.wide[0], lane.narrow[0], narrow), lerp(lane.wide[1], lane.narrow[1], narrow), roll(1));
        const at = beside(name, x, turn, side, size);
        put(name, Math.hypot(along - distance, at) < lightFrom, at, rooted ? ground(at, along) : 0, -along, size, turn, (0.88 + roll(5) * 0.3) * (1 + narrow * 0.22));
      }
    }
  }
  function placeCover(distance) {
    for (let k = Math.floor((distance - COVER.behind) / COVER.row); k * COVER.row < distance + COVER.ahead; k += 1) {
      const { cover = [], thick = 0 } = biomeAt(k * COVER.row);
      for (let i = 0; i < perRow && cover.length; i += 1) {
        const roll = (n) => hash(k, 900 + i * 17 + n);
        if (roll(0) > thick) continue;
        const x = (roll(1) + roll(2) - 1) * COVER.wide;
        const along = (k + roll(3)) * COVER.row;
        const y = ground(x, along);
        // Always well below the water, or it could be taken for something solid; on land it is low where the craft flies.
        const size = Math.min(0.8 + roll(4) * 1.2, rooted ? 0.3 + Math.max(0, Math.abs(x) - 17) * 0.1 : (-y - 1.7) / 3.4);
        if (size < (rooted ? 0.25 : 0.35)) continue;
        put(cover[Math.floor(roll(5) * cover.length)], along - distance < COVER.near, x, y - 0.1, -along, size, roll(6) * 6.28);
      }
    }
  }

  /** Hidden, so that a second material is compiled ahead. */
  const sample = instanced(new THREE.BufferGeometry(), 1);
  root.remove(sample);

  return {
    sample,
    /** Draw everything with another material. @param {number} [from] metres from which the light models are used */
    wear(next, from = detail) {
      for (const mesh of root.children) mesh.material = next;
      material = next;
      lightFrom = from;
      placedAt = null;
    },
    object: root,
    names,
    /** One building step per model. */
    steps: [...names].map((name) => () => build(name)),
    /** @param {number} value 0 wide screen .. 1 upright phone */
    setNarrow(value) {
      if (value !== screen) placedAt = null;
      screen = value;
    },
    /** @param {number} distance along the rail @param {boolean} [lookBack] the camera sees what lies behind */
    update(distance, lookBack = false) {
      const step = Math.floor(distance / 15);
      const wanted = lookBack ? 330 : BEHIND;
      if (step === placedAt && wanted === behind) return;
      placedAt = step;
      behind = wanted;
      const narrow = lookBack ? 0 : screen;
      for (const mesh of root.children) mesh.count = 0;
      nearest.clear();
      eye = -step * 15;
      placeSights(step * 15, narrow);
      lanes.forEach((lane, index) => placeLane(lane, index, step * 15, narrow));
      placeCover(step * 15);
      for (const mesh of root.children) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.visible = mesh.count > 0;
        // From near to far, so that little is painted twice. Whole numbers are for the rest of the world.
        mesh.renderOrder = mesh.visible ? Math.min(0.9, nearest.get(mesh) / 1000) : 0;
      }
    },
  };
}
