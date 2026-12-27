import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { SEGMENTS } from '../../sim/reef/serpent.js';
import { blink, lookAt, turnLid } from './motion.js';

const EYES = [['eye', 0.62, 0], ['eyelet', 0.6, 0.13]];
/** How far the first joints of the neck turn along with the head. */
const NECK_TURN = [0.62, 0.34, 0.14];

const forward = new Vector3();
const up = new Vector3();
const right = new Vector3();
const wish = new Vector3();
const basis = new Matrix4();
const look = new Quaternion();
const turn = new Quaternion();
const still = new Quaternion();
const eyes = new Vector3();

/** Rotation with the nose along `f` and the back towards `u`; leaves `u` square to `f`. */
function face(f, u, out) {
  right.crossVectors(u, f).normalize();
  u.crossVectors(f, right);
  return out.setFromRotationMatrix(basis.makeBasis(right, u, f));
}

/**
 * The spine comes from the rules point by point; this turns every joint along
 * it, keeps the back up and adds what makes it breathe.
 */
export function animateUndertow(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { spine } = e;
  const { player } = state;
  body.scale = 0.3; // coarser grain than on small creatures
  body.object.position.set(e.x, e.y, e.z);

  up.set(0, 1, 0);
  for (let i = 0; i <= SEGMENTS; i++) {
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(SEGMENTS, i + 1)];
    const p = spine[i];
    forward.set(a.x - b.x, a.y - b.y, a.z - b.z).normalize();
    // The back follows on smoothly from the joint before and drifts back to where it belongs:
    // upwards; away from the ship where the neck stands; outwards in the coils.
    if (e.coiled) wish.set(e.x + p.x, e.y + p.y - 9.5, 0).normalize();
    else wish.set(0, 1, -0.35 * Math.max(0, forward.y)).normalize();
    const flat = Math.sqrt(Math.max(0, 1 - forward.dot(wish) ** 2));
    up.lerp(wish, i ? 0.35 * flat : 1).normalize();
    const bone = i ? bones[`spine${i - 1}`] : bones.head;
    // Pain runs down the body as a shudder.
    const jerk = e.pain > 0.02 ? e.pain * 0.4 * Math.sin(time * 41 - i * 1.7) * Math.sin(time * 9 - i * 0.4) : 0;
    bone.position.set(p.x + jerk * up.y, p.y, p.z);
    face(forward, up, bone.quaternion);
    if (i) {
      const breath = 1 + 0.018 * Math.sin(time * 1.5 - i * 0.35) * smoothstep(0, 4, i);
      bone.scale.set(breath, breath, 1);
    }
  }

  // The head turns to the ship, and the neck with it.
  eyes.set(player.x, player.y, player.z);
  forward.subVectors(eyes, body.object.position).normalize();
  wish.set(0, 1, 0);
  face(forward, wish, look);
  turn.copy(bones.head.quaternion).slerp(look, e.gaze);
  still.copy(bones.head.quaternion).invert().premultiply(turn); // from the swimming to the looking head
  bones.head.quaternion.copy(turn);
  NECK_TURN.forEach((share, i) => {
    turn.identity().slerp(still, share);
    bones[`spine${i}`].quaternion.premultiply(turn);
  });

  const jaw = clamp(e.jaw, 0, 1);
  view.jaw = view.fresh ? jaw : damp(view.jaw, jaw, 12, dt);
  bones.jaw.rotation.x = -0.05 + view.jaw * 0.92 + Math.sin(time * 27) * 0.012 * view.jaw;
  // Past a point that looks like all of it, the lower jaw comes apart.
  const split = smoothstep(0.45, 1, view.jaw);
  bones.jawLeft.rotation.set(split * 0.16, -split * 0.36, 0);
  bones.jawRight.rotation.set(split * 0.16, split * 0.36, 0);
  turn.setFromAxisAngle(right.set(1, 0, 0), -view.jaw * 0.36);
  bones.head.quaternion.multiply(turn);
  for (let i = 0; i < 3; i++) bones[`tongue${i}`].rotation.set(-0.1 - view.jaw * 0.12 + Math.sin(time * 3.1 - i) * 0.1 * view.jaw, Math.sin(time * 2.3 - i * 0.9) * 0.12 * view.jaw, 0);
  const swell = 1 + 0.06 * Math.sin(time * 4) + 0.35 * (e.parts?.[5].charge ?? 0);
  bones.throat.scale.setScalar(swell);

  view.frill = view.fresh ? e.frill : damp(view.frill, e.frill, 6, dt);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    for (let i = 0; i < 3; i++) {
      const shiver = Math.sin(time * (5 + 16 * view.jaw) - i * 0.9 + side) * (0.03 + 0.03 * view.frill);
      bones[`frill${S}${i}`].rotation.set(0, side * ((i ? 0.12 : 1.12) * (1 - view.frill) + shiver - (i ? 0.1 * view.frill : 0)), 0);
    }
    for (const [name, yaw, late] of EYES) {
      const shut = blink(time - late, 0.41);
      const squint = 0.3 - 0.12 * view.jaw; // narrow, and wider for its prey
      turnLid(bones[`${name}LidUp${S}`], side * yaw, Math.min(0.5, shut * 0.5 + squint * 0.4));
      turnLid(bones[`${name}LidLow${S}`], side * yaw, -shut * 0.7 - squint * 0.5);
    }
    for (let i = 0; i < 6; i++) {
      bones[`whisker${S}${i}`].rotation.set(Math.sin(time * 1.7 - i * 0.7 + side) * 0.13, side * Math.sin(time * 1.3 - i * 0.6) * 0.12, 0);
      if (i < 5) bones[`beard${S}${i}`].rotation.set(Math.sin(time * 1.9 - i * 0.8 + side * 2) * 0.14, 0, side * Math.sin(time * 1.4 - i * 0.7) * 0.1);
    }
    for (let i = 0; i < 4; i++) {
      bones[`flipper${S}${i}`].rotation.z = side * (Math.sin(time * 1.9 - i * 0.7) * (i ? 0.15 : 0.32) - 0.05);
      bones[`rudder${S}${i}`].rotation.z = side * Math.sin(time * 1.9 - 1.6 - i * 0.7) * (i ? 0.16 : 0.3);
    }
  }
  for (let i = 0; i < 5; i++) bones[`lure${i}`].rotation.set(Math.sin(time * 1.1 - i * 0.7) * 0.07, Math.sin(time * 0.8 - i * 0.6) * 0.1, 0);
  for (let i = 0; i < 4; i++) for (const name of ['flukeUp', 'flukeLow']) bones[name + i].rotation.y = Math.sin(time * 2.2 - i * 0.8) * 0.2;

  body.object.updateMatrixWorld(true);
  for (const [name, yaw] of EYES) {
    lookAt(bones[`${name}Left`], -yaw, player, dt, 0.5);
    lookAt(bones[`${name}Right`], yaw, player, dt, 0.5);
  }

  const worst = 1 - e.hp / e.maxHp;
  for (const part in looks) looks[part][3] = 1; // light of the sky on its wet outline
  looks.body[0] = 0;
  looks.body[1] = Math.min(0.4, worst * 0.25 + e.pain * 0.2) * (1 - 0.6 * e.calm);
  looks.body[2] = (0.8 + 0.6 * view.jaw) * (1 - 0.8 * e.calm);
  looks.eyes[1] = 0.22 + 0.2 * Math.sin(time * 0.7) ** 8;
  looks.eyes[2] = 3 + 1.5 * view.jaw - 2.5 * e.calm;
  for (const part of e.parts ?? []) {
    const at = looks[part.name];
    at[0] = part.hitFlash > 0.05 ? 1 : 0;
    if (at[0]) looks.body[0] = 0.12;
    at[1] = damp(at[1], part.hp > 0 ? 0 : 1, 3, dt);
    at[2] = part.open ? 1.1 + part.charge * 0.6 : 0.3;
  }
  return view.lite ? 'undertowFar' : 'undertow';
}
