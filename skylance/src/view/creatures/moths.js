/** Moths and their queen: wings on chains of bones, fur, and eyes that follow the ship. */
import { Vector3 } from 'three';
import { clamp, damp } from '../../core/math.js';
import { blink, lookAt, turnLid } from './motion.js';

const SIDES = [[-1, 'Left'], [1, 'Right']];
const FAR = 75;
/** How far above its middle a sleeping moth is hung up; the vines of the scenery end there. */
const FEET = 1.1;
const hook = new Vector3();

/** Bend a wing: `angle` at its root, forwards when positive; every joint follows a little later. */
function bend(bones, name, count, side, angle, follow, lift = 0) {
  for (let i = 0; i < count; i++) bones[`${name}${i}`].rotation.set(0, -side * (i ? follow * i : angle), i ? 0 : side * lift);
}

/** Beats its wings towards the ship, shuts them when it sleeps, spreads them wide before it stoops. */
export function animateMoth(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const seed = body.seed * 9;
  const roosting = e.mode === 'roost';
  const staring = e.mode === 'stoop' && e.telegraph < 1;
  const diving = e.mode === 'stoop' && e.telegraph === 1;
  object.position.set(e.x, e.y, e.z);
  object.scale.setScalar(1.12);
  const lean = roosting ? 0 : clamp(-e.vx * 0.025, -0.6, 0.6);
  view.lean = view.fresh ? lean : damp(view.lean, lean, 6, dt);
  view.dive = damp(view.fresh ? 0 : view.dive, diving ? 1 : 0, 12, dt);
  view.shut = damp(view.fresh ? (roosting ? 1 : 0) : view.shut, roosting ? 1 - 0.75 * e.stir : 0, 7, dt);
  view.stare = damp(view.fresh ? 0 : view.stare, staring ? 1 : 0, 9, dt);
  // Asleep it hangs flat against its trunk, turned a little inwards.
  object.rotation.set(0.25 + view.dive * 0.9 - view.shut * 0.2, view.shut * (e.x > 0 ? -0.5 : 0.5), view.lean + Math.sin(time * 3 + seed) * 0.1 * (1 - view.shut));
  const calm = Math.max(view.stare, view.dive);
  if (view.shut > 0.01) {
    // It hangs by its feet from the end of a vine, and swings about that point.
    object.rotation.z += Math.sin(time * 0.9 + seed) * 0.05 * view.shut;
    hook.set(0, FEET, 0).applyEuler(object.rotation);
    object.position.x -= hook.x * view.shut;
    object.position.y += (FEET - hook.y) * view.shut;
    object.position.z -= hook.z * view.shut;
  }
  view.beat = (view.beat ?? seed) + dt * (roosting ? 1.2 : 15 + 7 * e.drawn) * (1 - 0.9 * calm);
  const stroke = Math.sin(view.beat);
  const swing = roosting ? 0.05 : 0.8 * (1 - calm);
  const shiver = view.stare * Math.sin(time * 38) * 0.05 + e.stir * Math.sin(time * 31 + seed) * 0.08 * view.shut;
  const closed = -1.32 * view.shut - 0.95 * view.dive;
  for (const [side, S] of SIDES) {
    bend(bones, `fore${S}`, 3, side, stroke * swing + closed + shiver, Math.cos(view.beat) * swing * -0.22, 0.2 * view.stare - 0.5 * view.shut);
    bend(bones, `hind${S}`, 2, side, Math.sin(view.beat - 0.5) * swing * 0.85 + closed + shiver, Math.cos(view.beat - 0.5) * swing * -0.2, 0.25 * view.shut);
    for (let i = 0; i < 2; i++) bones[`horn${S}${i}`].rotation.set(Math.sin(time * 4 + seed + i) * 0.1 - view.dive * 0.7, 0, side * (Math.sin(time * 2.7 + side + i) * 0.08 + 0.5 * view.shut));
  }
  for (let i = 0; i < 3; i++) bones[`tail${i}`].rotation.x = 0.1 + Math.sin(view.beat - 1 - i * 0.6) * 0.1 * (1 - view.shut) + Math.sin(time * 2 + seed) * 0.04;
  object.updateMatrixWorld(true);
  for (const [side, S] of SIDES) lookAt(bones[`eye${S}`], side * 0.5, state.player, dt, 0.35);
  looks.body[2] = 0.25 + 1.1 * view.stare + 0.5 * e.drawn + (roosting ? 0.35 * e.stir : 0.2);
  looks.eyes[1] = 0.2;
  looks.eyes[2] = (roosting ? 0.15 + e.stir : 0.9) + view.stare;
  looks.eyes[3] = 1;
  return state.player.z - e.z > FAR ? 'mothFar' : 'moth';
}

const ORGANS = [['eyeHighLeft', 0], ['eyeHighRight', 1], ['eyeLowLeft', 2], ['eyeLowRight', 3]];
const YAWS = [0.25, 0.47, 0.69, 0.91];

/** The Velvet Queen. Slow, always; only what kills is sudden. */
export function animateVelvet(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const { mode, parts } = e;
  const [, , , , throat, heart] = parts;
  const beaten = mode === 'dying';
  body.scale = 0.35;
  body.gone = -clamp(e.dark, 0, 1); // see skin.js: only her eyes stay
  object.scale.setScalar(e.size);
  object.position.set(e.x, e.y + Math.sin(time * 1.1) * 0.25, e.z);
  view.lean = damp(view.fresh ? 0 : view.lean, clamp(-e.vx * 0.02, -0.35, 0.35), 3, dt);
  object.rotation.set(0.95 * e.fold - 0.12 * e.telegraph * (e.spot && mode !== 'stoop' ? 1 : 0), 0, view.lean);

  // Wings: a slow heavy beat, the great beats of her attacks, half shut in the mist, shut in the stoop, round her young in the end.
  view.shut = damp(view.fresh ? 1.1 : view.shut, 1.15 * (1 - e.spread) + 0.9 * e.fold, 4, dt);
  const slow = Math.sin(time * 1.9);
  for (const [side, S] of SIDES) {
    const root = slow * 0.13 * (1 - e.calm) + e.beat * 0.62 - view.shut + e.calm * 1.25;
    const lag = Math.sin(time * 1.9 - 0.8) * -0.06 - e.beat * 0.12 - view.shut * 0.1 + e.calm * 0.3;
    bend(bones, `fore${S}`, 4, side, root, lag, 0.08 * e.telegraph - 0.45 * e.calm - 0.35 * view.shut);
    bend(bones, `hind${S}`, 3, side, slow * 0.1 * (1 - e.calm) + e.beat * 0.4 - view.shut * 0.9 + e.calm * 1.1, lag, 0.15 * e.calm);
    for (let i = 0; i < 3; i++) bones[`horn${S}${i}`].rotation.set(Math.sin(time * 1.3 + i * 0.7 + side) * 0.07 - e.fold * 0.35, 0, side * (Math.sin(time * 0.9 - i * 0.8) * 0.06 + 0.25 * e.calm));
    // Her arms part in front of the heart when it is bare, and reach out when she is lured.
    view.arms = damp(view.arms ?? 0, heart.open ? 1 : mode === 'drawn' ? 0.7 : 0, 5, dt);
    for (let i = 0; i < 3; i++) {
      const twitch = Math.sin(time * (2.3 + i * 0.4) + side * 1.7 + i) * 0.05;
      bones[`arm${S}${i}_0`].rotation.set(0, side * (view.arms * 0.75 - e.calm * 0.2), side * (0.12 * view.arms + twitch));
      bones[`arm${S}${i}_1`].rotation.set(-0.35 * view.arms * (mode === 'drawn' ? 1 : 0), side * view.arms * 0.55, twitch * 1.5);
      bones[`arm${S}${i}_2`].rotation.set(0, side * view.arms * 0.5, twitch * 2);
    }
    // The jaws part sideways: a crack at rest, wide open over the throat.
    view.gape = damp(view.gape ?? 0, throat.open ? 1 : e.telegraph > 0.1 && mode !== 'dust' ? 0.55 : 0.08, 8, dt);
    const click = Math.max(0, Math.sin(time * 5.3 + side)) * 0.07;
    for (let k = 0; k < 2; k++) bones[`jaw${S}${k}`].rotation.set(0, side * (view.gape * 0.62 + click), side * view.gape * (k ? -0.2 : 0.35));
    for (let i = 0; i < 4; i++) {
      const lid = clamp(blink(time + i * 0.05, side < 0 ? 0.4 : 0.42) + e.calm + (1 - e.gaze), 0, 1);
      const size = 1 + 0.8 * e.dark; // in the mist they are all there is of her
      for (const name of ['', 'LidUp', 'LidLow']) bones[`eye${S}${i}${name}`].scale.setScalar(size);
      turnLid(bones[`eye${S}${i}LidUp`], side * YAWS[i], lid * 0.45 - 0.05);
      turnLid(bones[`eye${S}${i}LidLow`], side * YAWS[i], -lid * 0.45 + 0.05);
    }
  }
  bones.head.rotation.set(-0.12 * view.gape + 0.3 * e.calm, clamp((state.player.x - e.x) * 0.02, -0.3, 0.3), Math.sin(time * 0.8) * 0.07);
  for (let i = 0; i < 5; i++) bones[`tail${i}`].rotation.set(Math.sin(time * 1.9 - i * 0.6) * 0.06 + (mode === 'spit' ? 0.12 * e.telegraph : 0) - 0.2 * e.fold, 0, Math.sin(time * 1.1 - i * 0.5) * 0.05 + view.lean * -0.2);
  if (mode === 'pain' && e.modeT < 1.6) object.rotation.z += Math.sin(time * 37) * 0.03 * (1.6 - e.modeT);
  object.updateMatrixWorld(true);
  for (const [side, S] of SIDES) for (let i = 0; i < 4; i++) {
    lookAt(bones[`eye${S}${i}`], side * YAWS[i], state.player, dt, 0.45);
    bones[`eye${S}${i}`].rotation.z = -side * 0.75 * e.dark; // slits that fall towards the middle
  }

  // The eyes on her wings: shut lids over a glimmer, or wide open.
  for (const [name, i] of ORGANS) {
    const p = parts[i];
    view[name] = damp(view[name] ?? 0, p.open ? 1 : 0, p.open ? 7 : 4, dt);
    const lid = 1 - view[name] * (0.92 + 0.08 * Math.sin(time * 2 + i));
    const wide = (1 - lid) * 0.78 + 0.3 * view[name]; // sculpted shut
    turnLid(bones[`${name}LidUp`], 0, -wide);
    turnLid(bones[`${name}LidLow`], 0, wide);
    looks[name][0] = p.hitFlash > 0.05 ? 1 : 0;
    looks[name][1] = p.hp > 0 ? 0.3 * (1 - p.hp / p.maxHp) : damp(looks[name][1], 1, 3, dt);
    looks[name][2] = 0.2 + view[name] * (0.9 + 0.5 * p.charge);
  }
  for (const [name, p] of [['throat', throat], ['heart', heart]]) {
    looks[name][0] = p.hitFlash > 0.05 ? 1 : 0;
    looks[name][1] = p.hp > 0 && !beaten ? 0.25 * (1 - p.hp / p.maxHp) : damp(looks[name][1], 1, 2, dt);
    looks[name][2] = p.open ? 1.1 + 0.5 * p.charge : 0.16;
    bones[name].scale.setScalar(p.open ? 1.08 + 0.05 * Math.sin(time * 5) : 0.86);
  }
  looks.lids[0] = looks.lids[1] = looks.lids[2] = looks.lids[3] = 0; // no rim light: they are skin, not glass
  looks.body[1] = e.calm * 0.1 + (1 - e.hp / e.maxHp) * 0.3;
  looks.body[3] = 0.8 * (1 - e.dark);
  looks.eyes[1] = mode === 'drawn' ? 0.95 : 0.15 - 0.1 * e.dark; // she stares into the light with wide pupils
  looks.eyes[2] = (1.5 + 3 * e.dark + e.telegraph) * e.gaze * (1 - e.calm);
  looks.eyes[3] = 1;
  return view.lite ? 'velvetFar' : 'velvet';
}
