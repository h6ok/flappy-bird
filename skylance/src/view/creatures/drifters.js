/** Creatures that hardly move from their place: anemones and jellies. */
import { damp, smoothstep } from '../../core/math.js';

const ARMS = 12;
const TAU = Math.PI * 2;
const FAR = 60;

/** Sways with the swell, spreads its arms, gulps before it spits and folds up when it is hurt. */
export function animateAnemone(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const ahead = state.player.z - e.z;
  const seed = body.seed * 9;
  body.object.position.set(e.x, e.y, e.z);
  body.object.scale.setScalar(1.35);
  body.object.rotation.y = seed;
  const open = e.spread;
  const gulp = e.telegraph;
  const sway = Math.sin(time * 0.9 + seed) * 0.07;
  bones.trunk.rotation.set(0.12 + sway, 0, Math.cos(time * 0.7 + seed) * 0.06);
  bones.trunk.scale.set(1 + gulp * 0.16, 0.72 + 0.28 * open - gulp * 0.1, 1 + gulp * 0.16);
  bones.gullet.scale.setScalar(0.7 + 0.3 * open + gulp * 0.45 + Math.sin(time * 3 + seed) * 0.04);
  for (let k = 0; k < ARMS; k++) {
    const a = (k / ARMS) * TAU;
    for (let i = 0; i < 3; i++) {
      // Bent about the axis across the arm: inwards when shut, up and back before a shot.
      const wave = Math.sin(time * 1.6 - i * 0.9 + k * 1.1 + seed) * 0.13 * open;
      const bend = (1 - open) * (i ? -0.95 : -0.75) - gulp * (i ? 0.28 : 0.35) + wave;
      bones[`arm${k}_${i}`].rotation.set(Math.cos(a) * bend, 0, -Math.sin(a) * bend);
    }
  }
  looks.body[2] = 0.7 + gulp * 1.2;
  looks.gullet[2] = 0.35 + 0.75 * open + gulp * 0.5;
  looks.gullet[0] = looks.body[0];
  return ahead > FAR ? 'anemoneFar' : 'anemone';
}

/** The bell closes quickly and opens slowly; arms and threads follow a beat later. */
export function animateJelly(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const ahead = state.player.z - e.z;
  const seed = body.seed * 11;
  const phase = ((time * 0.62 + seed) % 1 + 1) % 1;
  const squeeze = smoothstep(0, 0.22, phase) * smoothstep(1, 0.3, phase);
  body.object.position.set(e.x, e.y + squeeze * 0.35, e.z);
  body.object.scale.setScalar(1.1);
  body.object.rotation.set(Math.sin(time * 0.5 + seed) * 0.14, seed + time * 0.1, Math.cos(time * 0.43 + seed) * 0.14);
  bones.bell.scale.set(1 - squeeze * 0.12, 1 + squeeze * 0.12, 1 - squeeze * 0.12);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const curl = squeeze * 0.62 - 0.12 + Math.sin(time * 2 + k * 2.1) * 0.04;
    bones[`rim${k}`].rotation.set(Math.cos(a) * curl, 0, -Math.sin(a) * curl);
    for (let i = 0; i < 3; i++) {
      const lag = Math.sin(time * 1.5 - i * 0.9 + k * 0.8 + seed) * 0.16 - curl * (i ? 0.2 : 0.9);
      bones[`thread${k}_${i}`].rotation.set(Math.cos(a) * lag, 0, -Math.sin(a) * lag);
    }
  }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) bones[`arm${k}_${i}`].rotation.set(Math.sin(time * 1.3 - i * 0.8 + k * 1.7 + seed) * 0.17, 0, Math.cos(time * 1.1 - i * 0.7 + k + seed) * 0.17);
  view.glow = damp(view.glow ?? 0.8, 0.75 + squeeze * 0.5 + e.telegraph * 0.9, 6, dt);
  looks.body[2] = view.glow;
  looks.clover[2] = view.glow * 1.3;
  return ahead > FAR ? 'jellyFar' : 'jelly';
}
