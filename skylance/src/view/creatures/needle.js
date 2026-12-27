import { clamp, damp, smoothstep } from '../../core/math.js';
import { blink, lookAt, turnLid } from './motion.js';

/** Runs with the tail beating hard, folds everything out in the leap, and points where it flies. */
export function animateNeedle(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { player, speed } = state;
  const { object } = body;
  const seed = body.seed * 7;
  object.position.set(e.x, e.y, e.z);
  object.scale.setScalar(1.15);
  const vz = e.vz + speed;
  const flat = Math.hypot(e.vx, vz);
  const leaping = e.leap > 0;
  const yaw = flat > 3 ? Math.atan2(e.vx, vz) : 0;
  const pitch = -Math.atan2(e.vy, Math.max(flat, 1));
  view.yaw = view.fresh ? yaw : damp(view.yaw, yaw, 12, dt);
  view.pitch = view.fresh || !leaping ? 0 : damp(view.pitch, pitch, 14, dt);
  object.rotation.set(view.pitch, view.yaw, leaping ? Math.sin(e.leap * 5 + seed) * 0.5 : 0);
  const effort = leaping ? 0.55 : 1;
  for (let i = 0; i < 8; i++) {
    const at = 1.4 - i * 0.75;
    // The spine is a row of free joints: swing them sideways and let each turn along the curve.
    const wave = (k) => Math.sin(time * 17 + seed - k * 0.8) * 0.018 * k * k * effort;
    const bone = bones[`spine${i}`];
    bone.position.set(wave(i), 0, at);
    bone.rotation.y = Math.atan2(wave(Math.max(0, i - 1)) - wave(i + 1), 1.5);
  }
  const spread = leaping ? smoothstep(0, 0.12, e.leap) : 0;
  view.spread = damp(view.spread ?? 0, spread, 12, dt);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    for (let i = 0; i < 3; i++) bones[`wing${S}${i}`].rotation.set(0, side * (1 - view.spread) * (i ? 0.1 : 1.15), side * (0.15 * view.spread + Math.sin(time * 23 - i) * 0.05));
    const shut = blink(time, seed % 1);
    turnLid(bones[`eye${S}LidUp`], side * 0.93, shut * 0.55 + 0.1);
    turnLid(bones[`eye${S}LidLow`], side * 0.93, -shut * 0.55);
  }
  bones.jaw.rotation.x = 0.28 * clamp(e.leap * 5, 0, 1);
  for (let i = 0; i < 2; i++) bones[`sail${i}`].rotation.set(leaping ? -0.35 * view.spread : 0, 0, Math.sin(time * 15 - i) * 0.08);
  object.updateMatrixWorld(true);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) lookAt(bones[`eye${S}`], side * 0.93, player, dt, 0.5);
  looks.body[2] = 0.6 + e.telegraph * 1.2;
  looks.eyes[1] = 0.2;
  looks.eyes[2] = 1.3;
  return 'needle';
}
