import { clamp, damp, smoothstep } from '../../core/math.js';
import { blink, lookAt, turnLid, turnTo } from './motion.js';

const EYE_YAW = 0.66;
/** From here on the coarser body is drawn. */
const FAR = 42;

/** Swims with the whole spine; veils, sail and streamers follow a beat later. */
export function animateFinling(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const { player } = state;
  const ahead = player.z - e.z;
  const seed = body.seed;
  object.position.set(e.x, e.y, e.z);
  // Small in the distance, where thin fins would be less than a pixel.
  object.scale.setScalar(1.45 + 0.5 * smoothstep(45, 130, ahead));

  // Nose along the way it swims; with its eyes on the ship once it is angry.
  const vz = e.vz + state.speed;
  const speed = Math.hypot(e.vx, e.vy, vz);
  const angry = e.telegraph;
  const facing = Math.atan2(player.x - e.x, ahead);
  const heading = speed > 4 && angry < 0.2 ? Math.atan2(e.vx, Math.max(vz, -Math.abs(e.vx) * 0.6) + 5) : facing;
  const yaw = turnTo(view.yaw, heading);
  const before = view.yaw;
  view.yaw = view.fresh ? heading : damp(view.yaw, yaw, 5, dt);
  const turning = dt > 0 ? clamp((view.yaw - before) / dt, -3, 3) : view.turning ?? 0;
  view.turning = damp(view.turning ?? 0, turning, 6, dt);
  view.pitch = damp(view.pitch ?? 0, clamp(-e.vy / (speed + 8), -0.7, 0.7), 5, dt);
  object.rotation.set(view.pitch, view.yaw, view.turning * -0.28 + Math.sin(time * 1.3 + seed * 9) * 0.08);

  // It paddles harder when frightened or angry.
  const effort = Math.min(1.6, 0.6 + e.fright * 0.9 + angry * 0.5 + speed * 0.006);
  view.stroke = (view.stroke ?? seed * 40) + dt * (5.5 + effort * 5);
  const s = view.stroke;
  const dash = e.mood === 'spear' && vz > 40 ? 1 : 0;
  view.tuck = damp(view.tuck ?? 0, dash, 9, dt);
  for (let i = 1; i < 8; i++) {
    const bone = bones[`spine${i}`];
    bone.rotation.y = Math.sin(s - i * 0.75) * (0.02 + i * 0.022) * effort - view.turning * 0.075;
    bone.rotation.x = Math.sin(s * 0.5 - i * 0.6) * 0.03 - view.pitch * 0.05;
  }
  bones.spine1.rotation.y -= Math.sin(s - 0.7) * 0.05; // the head stays calm
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    for (let i = 0; i < 4; i++) {
      const bone = bones[`wing${S}${i}`];
      const beat = Math.sin(s * 0.62 - i * 0.85);
      bone.rotation.z = side * ((i ? beat * 0.24 : beat * 0.34 + 0.12) * (1 - view.tuck * 0.8) + (i ? 0.04 : 0));
      // Folded back along the body for the dash.
      bone.rotation.y = side * (i ? 0.16 : 0.75) * view.tuck + side * Math.cos(s * 0.62 - i * 0.85) * 0.07;
      bone.rotation.x = Math.cos(s * 0.62 - i * 0.7) * 0.12;
    }
    for (let i = 0; i < 3; i++) bones[`hip${S}${i}`].rotation.z = side * Math.sin(s * 0.62 - 1.6 - i * 0.7) * 0.26;
    for (let i = 0; i < 5; i++) {
      const bone = bones[`trail${S}${i}`];
      bone.rotation.y = Math.sin(s - 5.6 - i * 0.8 + side * 0.3) * 0.2 - view.turning * 0.09;
      bone.rotation.x = Math.sin(s * 0.5 - 3 - i * 0.7 + side) * 0.14;
    }
    const shut = Math.max(blink(time, seed), e.hitFlash > 0 ? 1 : 0);
    const squint = 0.24 * angry * (1 - shut);
    turnLid(bones[`lidUp${S}`], side * EYE_YAW, shut * 1.05 + squint - 0.1 * e.fright);
    turnLid(bones[`lidLow${S}`], side * EYE_YAW, -shut * 0.85 - squint * 0.6);
    lookAt(bones[`eye${S}`], side * EYE_YAW, player, dt);
  }
  // The sail stands up in anger and in fright.
  view.sail = damp(view.sail ?? 0, Math.max(angry * (1 - dash), e.fright), 7, dt);
  for (let i = 0; i < 3; i++) bones[`sail${i}`].rotation.set(-0.42 * (1 - view.sail), 0, Math.sin(s - 1.5 - i * 0.8) * 0.12);

  looks.body[2] = 0.55 + angry * 1.7 + e.fright * 0.8;
  looks.eyes[1] = clamp(0.4 + e.fright * 0.6 - angry * 0.4, 0, 1);
  looks.eyes[2] = 0.5 + angry * 1.4;
  return ahead > FAR ? 'finlingFar' : 'finling';
}
