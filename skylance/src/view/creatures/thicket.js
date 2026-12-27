/** What waits in the valley for others to come near: borers, pods and spinners. */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { lookAt } from './motion.js';

const JOINTS = 10;
const JOINT = 2.3;
const TAU = Math.PI * 2;

/** Under the ground a running mound; above it a swaying column with four jaws. */
export function animateBorer(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const seed = body.seed * 8;
  body.scale = 0.5;
  body.object.position.set(e.x, 0, e.z);
  body.object.rotation.y = 0;
  const up = e.up;
  const listening = e.spot && up === 0 && !e.broke;
  // It rises too far and settles; the lower joints follow the head.
  const reach = e.y + (up > 0.9 ? Math.sin(Math.min(1, (e.t % 100) * 2)) * 0.2 : 0);
  for (let i = 0; i < JOINTS; i++) {
    const bone = bones[`joint${i}`];
    const y = reach - i * JOINT;
    const high = Math.max(0, y) / 17;
    const swing = (t) => Math.sin(time * 2.2 + seed - t * 0.45) * 1.3 * high * high;
    bone.position.set(swing(i), y - 2.6, Math.cos(time * 1.7 + seed - i * 0.4) * 0.9 * high * high + 1.6 * high ** 3);
    bone.rotation.set(0.5 * high ** 2 * (i ? 0.5 : 1.6), i * 0.12, -swing(i) * 0.12);
    const breath = 1 + 0.06 * Math.sin(time * 7 - i * 1.1) * up;
    bone.scale.set(breath, up > 0 || i ? 1 : 0.9, breath);
  }
  view.jaw = damp(view.jaw ?? 0, up > 0.4 ? 1 : 0, 9, dt);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + TAU / 8;
    const open = view.jaw * (0.75 + 0.12 * Math.sin(time * 9 + k)) - 0.1;
    bones[`jaw${k}`].rotation.set(Math.sin(a) * open, 0, -Math.cos(a) * open);
  }
  // The mound shakes while it listens, and is scattered as the worm goes through it.
  const { mound } = bones;
  view.heap = damp(view.heap ?? 0, e.broke ? 0.75 : e.furrow, 8, dt);
  const shiver = listening ? 0.12 + 0.2 * e.telegraph : 0.05;
  mound.position.set(Math.sin(time * 43) * shiver, -0.35, Math.cos(time * 37) * shiver);
  mound.rotation.y = Math.sin(time * 21) * 0.08;
  const swell = listening ? 1 + 0.5 * e.telegraph : 1;
  mound.scale.set(view.heap * (e.broke ? 1.35 : 1) * swell + 0.001, view.heap * swell * (0.9 + 0.2 * Math.abs(Math.sin(time * 17))) + 0.001, view.heap * swell + 0.001);
  looks.body[2] = 0.6 + e.telegraph;
  return 'borer';
}

/** It breathes; every hit blows it up, and the light in it presses through the seams. */
export function animatePod(view, e, _state, dt, time) {
  const { body, bones, looks } = view;
  const seed = body.seed * 9;
  const { swell } = e;
  body.scale = 0.9;
  body.object.position.set(e.x, e.y, e.z);
  body.object.scale.setScalar(1.15);
  const pulse = Math.sin(time * (1.7 + swell * 9) + seed) * (0.03 + 0.05 * swell);
  const flinch = e.hitFlash > 0 ? 0.12 : 0;
  bones.sac.scale.set(1 + swell * 0.55 + pulse, 1 + swell * 0.25 - pulse + flinch, 1 + swell * 0.55 + pulse);
  bones.sac.rotation.set(0.12 + Math.sin(time * 0.9 + seed) * 0.09, seed, Math.cos(time * 0.7 + seed) * 0.09 + Math.sin(time * 41) * 0.07 * swell);
  bones.stalk.scale.y = Math.max(0.2, (e.y / 1.15 - 1.3) / 5); // down to the ground
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) bones[`whip${k}_${i}`].rotation.set(Math.sin(time * 1.4 - i * 0.8 + k + seed) * 0.2, 0, Math.cos(time * 1.2 - i * 0.7 + k * 2) * 0.2 + swell * 0.3);
  looks.sac[0] = looks.body[0];
  looks.sac[2] = 0.75 + swell * 1.6 + pulse * 3;
  return 'pod';
}

/** Hangs over the hole in its web, feels along the threads, and bows down towards whoever comes. */
export function animateSpinner(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const seed = body.seed * 9;
  const { web } = e;
  body.scale = 0.9;
  body.object.position.set(web.x, web.y, e.z);
  const below = e.seat.y < web.y ? -1 : 1;
  bones.body.position.set(e.x - web.x, e.y - web.y, 0.6 + e.stretch * 0.5);
  bones.body.rotation.set(-0.25 * e.stretch + Math.sin(time * 1.2 + seed) * 0.05, 0, (below < 0 ? Math.PI : 0) + Math.sin(time * 0.9 + seed) * 0.12);
  bones.tail.rotation.set(Math.sin(time * 2.1 + seed) * 0.07 + 0.2 * e.stretch, 0, 0);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    for (let i = 0; i < 4; i++) {
      // One leg after the other lets go, feels and takes hold again.
      const step = Math.max(0, Math.sin(time * (1.6 + e.stretch * 3) + i * 1.9 + (side > 0 ? 2.4 : 0))) ** 4;
      const raised = e.stretch * (i === 0 ? 0.5 : 0);
      bones[`leg${S}${i}_0`].rotation.set(-0.3 * step - raised * 0.8, 0, side * (0.22 * step + raised * 0.5));
      bones[`leg${S}${i}_1`].rotation.set(0, 0, side * (-0.35 * step + 0.05 * Math.sin(time * 2 + i)));
    }
    bones[`fang${S}`].rotation.z = side * (0.25 * e.stretch + 0.1 * Math.max(0, Math.sin(time * 6)));
  }
  // The web trembles with every step; torn by the ship, it hangs in rags and drifts off.
  view.torn = e.torn ? (view.torn ?? 0) + dt : 0;
  bones.web.rotation.set(Math.sin(time * 1.3 + seed) * 0.02 + view.torn * 0.8, 0, Math.sin(time * 9) * 0.004);
  bones.web.scale.set(1, 1 - 0.5 * smoothstep(0, 0.8, view.torn), 1);
  body.object.updateMatrixWorld(true);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) for (let i = 0; i < 3; i++) lookAt(bones[`eye${S}${i}`], side * 0.2, state.player, dt, 0.4);
  looks.eyes[2] = 0.9 + e.telegraph;
  looks.eyes[3] = 1;
  looks.web[2] = clamp(0.55 + 0.45 * e.stretch, 0, 1);
  return 'spinner';
}
