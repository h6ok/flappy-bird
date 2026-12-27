/**
 * Staged looks at something huge: it breaks out of the sea, winds around the
 * course, goes under, or hangs in the sky ahead. Each moment fades in and out by itself, so they may
 * follow each other or overlap in any order.
 *
 * The events, all with `id` and `radius` (of the body): `breach` and `dive`
 * with `x, z`, `coil` and `loom` with `seconds`. Bodies thinner than `LARGE` move nothing.
 */
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../core/math.js';

export const LARGE = 5;
const KINDS = ['breach', 'coil', 'dive', 'loom'];
const SECONDS = { breach: 2.1, coil: 5, dive: 1.9, loom: 4.5 };
/** How far each moment turns the view towards its subject. */
const PULL = { breach: 0.32, coil: 0.16, dive: 0.34, loom: 0.42 };
/** Slow, wide views; the others are quick. */
const CALM = { coil: 1, loom: 1 };
/** Below this share nothing is left to see of a moment. */
const GONE = 0.002;

export function createMoments() {
  const left = { breach: 0, coil: 0, dive: 0, loom: 0 }; // seconds to go
  const rising = { breach: 0, coil: 0, dive: 0, loom: 0 }; // half way smoothed, so that the lens eases into motion
  const share = { breach: 0, coil: 0, dive: 0, loom: 0 };
  // What it looks at, relative to the craft along the course.
  const gaze = new THREE.Vector3(0, 6, -50);
  const wanted = new THREE.Vector3();
  const point = new THREE.Vector3();
  let id = null;
  let side = 1;
  let fresh = false;

  return {
    /** Whether any staging shows, so that the aim markers need holding. */
    active: () => KINDS.some((kind) => share[kind] > GONE),
    /** 0..1 of the entrance: it takes the place of the usual staging for a boss. */
    entrance: () => Math.max(share.breach, share.loom),
    clear() {
      for (const kind of KINDS) left[kind] = rising[kind] = share[kind] = 0;
      id = null;
    },
    onEvent(event, player) {
      if (!KINDS.includes(event.type) || !(event.radius >= LARGE)) return;
      if (!CALM[event.type]) for (const kind of KINDS) left[kind] = 0; // the next one relieves the last
      left[event.type] = event.seconds ?? SECONDS[event.type];
      id = event.id;
      if (CALM[event.type]) {
        fresh = event.type === 'loom' && !KINDS.some((kind) => share[kind] > 0.05);
        return;
      }
      fresh = !KINDS.some((kind) => share[kind] > 0.05);
      wanted.set(event.x, event.type === 'dive' ? 1 : 7, event.z - player.z);
      if (share.breach < 0.05) side = event.x > player.x ? -1 : 1;
    },
    /** @returns {number} what to add to the field of view */
    apply({ enemies, player: p }, dt, { from, look }, tall, room) {
      const foe = left.dive > 0 ? null : enemies.find((e) => e.id === id);
      if (foe) wanted.set(foe.x, foe.y, foe.z - p.z);
      // It may well wind around the craft: only ever look ahead.
      wanted.set(clamp(wanted.x, p.x - 24, p.x + 24), clamp(wanted.y, 1, left.loom > 0 || share.loom > 0.05 ? 34 : 15), Math.min(wanted.z, -28));
      if (fresh) gaze.copy(wanted);
      fresh = false;
      for (const axis of ['x', 'y', 'z']) gaze[axis] = damp(gaze[axis], wanted[axis], 3.5, dt);
      for (const kind of KINDS) {
        rising[kind] = damp(rising[kind], left[kind] > 0 ? 1 : 0, CALM[kind] ? 3.5 : 6, dt);
        share[kind] = damp(share[kind], rising[kind], CALM[kind] ? 3 : 5, dt);
        left[kind] = Math.max(0, left[kind] - dt);
      }
      const { breach, coil, dive, loom } = share;
      const wide = 1 - tall;
      // Breach: low over the water, gazing up. Coil: further back, with room on
      // all sides. Dive: a little higher, to look down into the foam.
      // Loom: low and far back, looking up, with a wide lens.
      from.x += side * (breach * 2.4 - dive * 1.2) * wide;
      from.y += (Math.max(1.4, p.y + 0.8) - from.y) * breach * 0.5 + coil * 0.7 + dive * 1.3 - loom * 0.9;
      from.z += breach * 2.2 + coil * 3.6 + dive * 1.4 + loom * 4;
      for (const kind of KINDS) look.lerp(point.set(gaze.x, gaze.y, p.z + gaze.z), share[kind] * PULL[kind]);
      return -7 * breach * wide * room + coil * 6 * lerp(1, 0.4, tall) + loom * 10 * lerp(1, 0.3, tall) - dive * 2 * wide * room;
    },
    /** Radians the horizon tilts while it winds around the course. */
    tilt: (time) => share.coil * 0.05 * Math.sin(time * 0.9),
  };
}
