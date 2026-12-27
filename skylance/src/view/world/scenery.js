/**
 * Coast that streams past outside the flight corridor. Each lane is an endless,
 * repeatable sequence: slot `k` always holds the same model at the same rail
 * distance, and only the slots in view are placed. Models are built when they
 * are first needed, or earlier by running `steps`.
 */
import * as THREE from 'three';
import { COAST } from './coast.js';
import { HUB } from './models/landmarks.js';
import { SCENERY } from './models/scenery.js';
import { hash } from './shaping.js';

const AHEAD = 560; // fully hazed by then
const BEHIND = 45;
/** Nothing decorative comes closer to the rail than this. */
const CORRIDOR = 24;
/** Copies further away than this use the light version. */
const NEAR = 96;
/** A missing model closer than this is built at once; further out it can wait. */
const URGENT = 330;
/** Distance from the rail for wide and for narrow screens, and between slots, for the lanes of every biome. */
const LANES = [
  { spacing: 62, wide: [36, 56], narrow: [25, 34] },
  { spacing: 90, wide: [100, 132], narrow: [74, 92] },
  { spacing: 130, wide: [195, 260], narrow: [130, 175] },
];
const SKY_SPACING = 210;
const BOAT_SPACING = 74;
const BOAT_SPEED = 1.7;
const BOAT_REACH = 6; // half a boat, whichever way it is turned
const BUOY_SPACING = 40;
/** Most copies of one model in view. */
const CAPACITY = 24;
/** Chimneys that can smoke at the same time. */
export const SMOKERS = 8;
const DIRECTIONS = 32;
/** The nearest lane stays free this far around the start: the title's craft and logo stand there. */
const STAGE_CLEAR = 85;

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

const { biomes: BIOMES, landmarks: LANDMARKS, gates: GATES, biomeAt } = COAST;

/** Names of everything a journey needs, in the order it comes into view. */
function itinerary() {
  const names = ['buoys', 'sailBoat', 'fishingBoat'];
  BIOMES.forEach(({ until, lanes, sky }, i) => {
    names.push(...lanes.flatMap(({ models }) => models), ...sky);
    const from = BIOMES[i - 1]?.until ?? 0;
    for (const { at, model, rotor } of LANDMARKS) if (at >= from && at < until) names.push(model, ...(rotor ? ['rotor'] : []));
  });
  return [...new Set([...names, 'gate', 'arc'])];
}

export function createScenery(material) {
  const root = new THREE.Group();
  const kinds = {};
  for (const [name, { faces = false, far }] of Object.entries(SCENERY)) kinds[name] = { name, faces, near: null, light: null, reach: null, smoke: null, hasLight: Boolean(far) };
  const names = itinerary();
  /** Smoke sources: x, y, z and a seed each; `count` of them are in use. */
  const smoke = { at: new Float32Array(SMOKERS * 4), count: 0 };
  const boats = { count: 0, name: [], data: new Float32Array(48 * 6) }; // x, z, scale, turn, heading, phase

  const helper = new THREE.Object3D();
  let placedAt = null;
  let screen = 0; // how narrow the screen is
  let narrow = 0; // the same, but the title view stands back far enough
  let behind = BEHIND;
  let stale = true;

  function instanced(geometry) {
    const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  }
  function buildNear(kind) {
    if (kind.near) return;
    const geometry = SCENERY[kind.name].build();
    kind.reach = footprint(geometry);
    kind.smoke = geometry.userData.smoke ?? null;
    kind.near = instanced(geometry);
    stale = true;
  }
  function buildLight(kind) {
    if (kind.light) return;
    if (!kind.hasLight) buildNear(kind);
    kind.light = kind.hasLight ? instanced(SCENERY[kind.name].far()) : kind.near;
    stale = true;
  }

  /** The mesh for a copy `away` metres ahead and `aside` of the rail, or null while it can still wait. */
  function meshFor(kind, away, aside = 0) {
    const close = Math.hypot(away, aside) < NEAR;
    if (!(close ? kind.near : kind.light)) {
      if (away > URGENT) return null;
      if (close) buildNear(kind);
      else buildLight(kind);
    }
    return close ? kind.near : kind.light;
  }
  /** Reach of a model turned by `turn` in the direction of the rail. */
  function reachOf(kind, turn, side) {
    if (!kind.reach) buildNear(kind);
    // Direction to the rail in the model's own frame.
    const angle = (side > 0 ? Math.PI : 0) + turn;
    return kind.reach[modulo(Math.round((angle / (Math.PI * 2)) * DIRECTIONS), DIRECTIONS)];
  }

  function put(name, away, x, y, z, scale, turn, stretch = 1) {
    const mesh = meshFor(kinds[name], away, x);
    if (!mesh || mesh.count >= CAPACITY) return;
    helper.position.set(x, y, z);
    helper.rotation.set(0, turn, 0);
    helper.scale.set(scale, scale * stretch, scale);
    helper.updateMatrix();
    mesh.setMatrixAt(mesh.count, helper.matrix);
    mesh.count += 1;
    const chimneys = kinds[name].smoke;
    if (!chimneys || away > 300 || away < -70) return;
    for (const [cx, cy, cz] of chimneys) {
      if (smoke.count >= SMOKERS) return;
      const [c, s] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
      smoke.at.set([x + cx * c + cz * s, y + cy * scale * stretch, z - cx * s + cz * c, hash(z, cx) * 10], smoke.count * 4);
      smoke.count += 1;
    }
  }

  /** Calls `visit(k, side, along, roll)` for the slots in view; `roll(n)` are the slot's dice. */
  function eachSlot(distance, spacing, seed, visit, margin = 0) {
    const last = Math.ceil((distance + AHEAD + margin) / spacing);
    for (let k = Math.floor((distance - behind - margin) / spacing) - 1; k <= last; k += 1) {
      for (const side of [-1, 1]) {
        const roll = (n) => hash(k, (seed + side * 7) * 13 + n);
        visit(k, side, (k + 0.5 + (roll(3) - 0.5) * 0.4 + (side > 0 ? 0.4 : 0)) * spacing, roll);
      }
    }
  }

  /** Whether a landmark needs this stretch of coast for itself. */
  function taken(along, side, lane) {
    if (lane > 1) return false;
    const inGate = along > GATES.from - GATES.clear && modulo(along - GATES.from + GATES.clear, GATES.every) < GATES.clear * 2;
    return inGate || LANDMARKS.some((mark) => mark.side === side && Math.abs(mark.at - along) < mark.clear * (lane ? 0.8 : 1));
  }

  function place(distance) {
    for (const mesh of root.children) mesh.count = 0;
    smoke.count = 0;
    for (const { model, at, side, x, turn = 0 } of LANDMARKS) {
      if (at < distance - behind || at > distance + AHEAD) continue;
      const kind = kinds[model];
      if (!kind.near && at - distance > URGENT) continue;
      const facing = kind.faces ? (side > 0 ? Math.PI : 0) + turn : side > 0 ? -turn : turn;
      put(model, at - distance, side * Math.max(lerp(x, 0, narrow), CORRIDOR + 1 + reachOf(kind, facing, side)), 0, -at, 1, facing);
    }
    for (let n = 0, at = GATES.from; at < distance + AHEAD; n += 1, at = GATES.from + n * GATES.every) {
      if (at < distance - behind) continue;
      for (const side of [-1, 1]) put('gate', at - distance, side * GATES.x, 0, -at, 1, side > 0 ? Math.PI : 0);
    }
    LANES.forEach((lane, index) => {
      eachSlot(distance, lane.spacing, index * 40 + 11, (k, side, along, roll) => {
        // Neighbouring biomes mingle at the border.
        const { models, scale, gap } = biomeAt(along + (roll(6) - 0.5) * 80).lanes[index];
        if (roll(0) < gap || taken(along, side, index) || (index === 0 && Math.abs(along) < STAGE_CLEAR)) return;
        // Walk the list so neighbours differ, with the other side out of step.
        const kind = kinds[models[modulo(k + (side > 0 ? 2 : 0), models.length)]];
        const size = scale[0] + roll(2) * (scale[1] - scale[0]);
        const turn = kind.faces ? (side > 0 ? Math.PI : 0) + (roll(4) - 0.5) * 0.12 : roll(4) * Math.PI * 2;
        const away = along - distance;
        if (away > URGENT && !kind.near) return;
        const from = lerp(lane.wide[0], lane.narrow[0], narrow);
        const to = lerp(lane.wide[1], lane.narrow[1], narrow);
        // Narrow screens see less of the sides: closer and taller there.
        const tall = (0.85 + roll(5) * 0.35) * (1 + narrow * 0.22);
        put(kind.name, away, side * Math.max(lerp(from, to, roll(1)), CORRIDOR + 1 + reachOf(kind, turn, side) * size), 0, -along, size, turn, tall);
      });
    });
    eachSlot(distance, SKY_SPACING, 290, (k, side, along, roll) => {
      const { sky } = biomeAt(along);
      if (!sky.length || roll(0) < 0.2) return;
      const x = lerp(75 + roll(1) * 110, 42 + roll(1) * 45, narrow);
      put(sky[Math.floor(roll(2) * sky.length)], along - distance, side * x, 40 + roll(4) * 38, -along, 0.85 + roll(5) * 0.5, (roll(7) - 0.5) * 1.6 + (side > 0 ? 0 : Math.PI));
    });
    boats.count = 0;
    eachSlot(distance, BOAT_SPACING, 170, (k, side, along, roll) => {
      if (roll(0) > biomeAt(along).boats || boats.count >= 48 || taken(along, side, 0)) return;
      boats.name[boats.count] = roll(1) < 0.6 ? 'sailBoat' : 'fishingBoat';
      // The right side of the channel leaves port, the left side comes home.
      const x = side * (CORRIDOR + BOAT_REACH + roll(2) * 6);
      boats.data.set([x, -along, 0.85 + roll(4) * 0.4, (side > 0 ? Math.PI : 0) + (roll(5) - 0.5) * 0.4, -side, roll(7) * 6], boats.count * 6);
      boats.count += 1;
    }, 250);
    for (let k = Math.floor((distance - behind) / BUOY_SPACING); k * BUOY_SPACING < distance + 420; k += 1) {
      put('buoys', k * BUOY_SPACING - distance, 0, 0, -k * BUOY_SPACING, 1, 0);
    }
    for (const mesh of root.children) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = mesh.count > 0;
    }
  }

  /** Everything that moves by itself: boats, the wind tower's sails and the gates' lightning. */
  function animate(distance, time, underway, strike) {
    for (const name of ['sailBoat', 'fishingBoat', 'rotor', 'arc']) if (kinds[name].near) kinds[name].near.count = 0;
    for (let i = 0; i < boats.count; i += 1) {
      const o = i * 6;
      const { data } = boats;
      const phase = data[o + 5];
      const z = data[o + 1] + data[o + 4] * underway * BOAT_SPEED;
      const away = -z - distance;
      if (away > AHEAD || away < -behind) continue;
      const mesh = meshFor(kinds[boats.name[i]], 0);
      if (mesh.count >= CAPACITY) continue;
      helper.position.set(data[o], Math.sin(time * 1.1 + phase) * 0.28 - 0.1, z);
      helper.rotation.set(Math.sin(time * 0.9 + phase) * 0.05, data[o + 3], Math.sin(time * 1.3 + phase * 2) * 0.07);
      helper.scale.setScalar(data[o + 2]);
      helper.updateMatrix();
      mesh.setMatrixAt(mesh.count, helper.matrix);
      mesh.count += 1;
    }
    for (const mark of LANDMARKS) {
      if (!mark.rotor || mark.at < distance - behind || mark.at > distance + AHEAD || !kinds.rotor.near || !kinds[mark.model].near) continue;
      const turn = mark.side > 0 ? -mark.turn : mark.turn;
      const x = mark.side * Math.max(lerp(mark.x, 0, narrow), CORRIDOR + 1 + reachOf(kinds[mark.model], turn, mark.side));
      helper.position.set(x + Math.sin(turn) * HUB.z, HUB.y, -mark.at + Math.cos(turn) * HUB.z);
      helper.rotation.set(0, turn, time * 0.5, 'YXZ');
      helper.scale.setScalar(1);
      helper.updateMatrix();
      const mesh = kinds.rotor.near;
      mesh.setMatrixAt(mesh.count, helper.matrix);
      mesh.count += 1;
    }
    if (strike > 0.12 && distance + AHEAD > GATES.from && kinds.arc.near) {
      const n = Math.max(0, Math.ceil((distance - 10 - GATES.from) / GATES.every));
      helper.position.set(0, 86, -(GATES.from + n * GATES.every));
      helper.rotation.set(0, 0, 0);
      // Its shape changes from strike to strike, never within one: no flicker.
      helper.scale.set((GATES.x - 18) * (n % 2 ? 1 : -1), 0.6 + strike * 0.7, 1);
      helper.updateMatrix();
      kinds.arc.near.setMatrixAt(0, helper.matrix);
      kinds.arc.near.count = 1;
    }
    for (const name of ['sailBoat', 'fishingBoat', 'rotor', 'arc']) {
      const mesh = kinds[name].near;
      if (!mesh) continue;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    object: root,
    smoke,
    /** Model building in small pieces, most urgent first; harmless to run twice. */
    steps: names.flatMap((name) => (kinds[name].hasLight ? [() => buildNear(kinds[name]), () => buildLight(kinds[name])] : [() => buildLight(kinds[name])])),
    /** @param {number} value 0 wide screen .. 1 upright phone */
    setNarrow(value) {
      stale ||= value !== screen;
      screen = value;
    },
    /**
     * @param {number} distance along the rail
     * @param {{ time?: number, underway?: number, strike?: number, lookBack?: boolean }} [now] seconds on the clock
     *   and since the mission began, strength of a lightning strike, and whether the camera sees what lies behind
     * @returns {boolean} whether the static scenery was placed anew
     */
    update(distance, { time = 0, underway = 0, strike = 0, lookBack = false } = {}) {
      const step = Math.floor(distance / 20);
      const wanted = lookBack ? 330 : BEHIND;
      const fresh = stale || step !== placedAt || wanted !== behind;
      if (fresh) {
        stale = false;
        placedAt = step;
        behind = wanted;
        narrow = lookBack ? 0 : screen;
        place(step * 20);
        stale = false; // models built on the way are already in place
      }
      animate(distance, time, underway, strike);
      return fresh;
    },
  };
}
