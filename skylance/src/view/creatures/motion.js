/** Small movements every creature shares: blinking, looking, waves along a chain of bones. */
import { Quaternion, Vector3 } from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';

const axis = new Vector3();
const target = new Vector3();
const back = new Quaternion();

/** 0 open .. 1 shut; everybody blinks in a rhythm of their own, now and then twice. */
export function blink(time, seed) {
  const every = 2.7 + seed * 2.3;
  const t = (time + seed * 31) % every;
  const close = (from) => smoothstep(from, from + 0.07, t) - smoothstep(from + 0.1, from + 0.24, t);
  return Math.max(close(0), seed > 0.5 ? close(0.32) : 0);
}

/** Turn a lid about the axis of its eye. @param {number} yaw where the eye looks at rest */
export function turnLid(bone, yaw, angle) {
  bone.quaternion.setFromAxisAngle(axis.set(Math.cos(yaw), 0, -Math.sin(yaw)), angle);
}

/** Roll an eyeball towards a point in the world, as far as the socket lets it. */
export function lookAt(bone, rest, point, dt, most = 0.6) {
  bone.parent.getWorldQuaternion(back).invert();
  target.setFromMatrixPosition(bone.matrixWorld).negate().add(point).applyQuaternion(back);
  const yaw = clamp(Math.atan2(target.x, target.z) - rest, -most, most);
  const pitch = clamp(-Math.atan2(target.y, Math.hypot(target.x, target.z)), -most * 0.7, most * 0.7);
  bone.rotation.order = 'YXZ';
  bone.rotation.y = damp(bone.rotation.y, yaw, 9, dt);
  bone.rotation.x = damp(bone.rotation.x, pitch, 9, dt);
}

/** The shorter way round from angle a to b. */
export const turnTo = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Open the petals that `petals` in tools/creatures/kit.js shut over an organ.
 * @param {number} tilt how far below the horizon the organ looks, in radians
 */
export function turnPetals(bones, name, n, tilt, angle) {
  const [dy, dz] = [-Math.sin(tilt), Math.cos(tilt)];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    // Across the hinge: from the axis of the organ outwards.
    axis.set(-Math.sin(a), Math.cos(a) * dz, -Math.cos(a) * dy);
    bones[`${name}Petal${i}`].quaternion.setFromAxisAngle(axis, angle);
  }
}
