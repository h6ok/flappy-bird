/** The Stag: tons of armour on six legs that never quite stop. */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { blink, lookAt, turnLid } from './motion.js';

export function animateStag(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const { mode } = e;
  const [left, right, heart] = e.parts;
  body.scale = 0.4;
  const running = mode === 'drop' && e.telegraph === 1;
  const lowered = mode === 'drop' ? smoothstep(0, 0.5, e.telegraph) : mode === 'heave' ? 1 - 2 * smoothstep(0.85, 1, e.telegraph) * smoothstep(1.7, 1.2, e.modeT) : 0;
  view.low = damp(view.low ?? 0, lowered, 9, dt);
  view.dug = damp(view.dug ?? 0, mode === 'stuck' && e.split > 0 ? 1 : 0, 7, dt);
  view.fly = damp(view.fresh ? 1 : view.fly, e.flying, 6, dt);
  view.gait = (view.gait ?? 0) + dt * (running ? 26 : 3 + Math.abs(e.pace) * 1.3);
  const stomp = Math.abs(Math.sin(view.gait)) * (running ? 0.35 : 0.12) * (1 - view.fly) * (1 - view.dug);
  object.scale.setScalar(e.size);
  object.position.set(e.x, e.y + stomp - view.low * 0.5, e.z);
  // Dug in, it stands on its horns and shows its back.
  object.rotation.set(view.low * 0.16 + view.dug * 0.95 - view.fly * 0.28, clamp(e.pace * 0.02, -0.25, 0.25), Math.sin(view.gait) * 0.03 * (1 - view.dug) + view.dug * Math.sin(time * 9) * 0.03);
  bones.head.rotation.set(view.low * 0.3 - view.fly * 0.15 + (running ? 0 : Math.sin(time * 1.2) * 0.05), Math.sin(time * 0.7) * 0.08 * (1 - view.low), 0);
  for (const [side, S, wingCase] of [[-1, 'Left', left], [1, 'Right', right]]) {
    const snap = mode === 'sight' ? Math.max(0, Math.sin(time * 2.1)) ** 6 * 0.25 : 0;
    bones[`antler${S}`].rotation.y = side * (0.16 * view.low - snap + Math.sin(time * 1.1) * 0.03);
    // The cases spring open sideways; one that is lost has broken off.
    const open = Math.max(e.split, view.fly);
    const shake = mode === 'stuck' ? Math.sin(time * 23 + side) * 0.03 : 0;
    const bone = bones[`case${S}`];
    const key = `lost${S}`;
    view[key] = wingCase.hp > 0 ? 0 : (view[key] ?? 0) + dt;
    const t = view[key];
    bone.position.copy(bone.userData.home);
    bone.position.x += side * t * 11;
    bone.position.y += t * 7 - t * t * 14;
    bone.rotation.set(0.25 * open + t * 5, side * 0.35 * open, side * (-1.05 * open + shake - t * 6));
    bone.scale.setScalar(t > 0 ? Math.max(0.001, 1 - t * 0.55) : 1);
    bones[`flap${S}`].scale.setScalar(Math.max(0.001, view.fly + 0.35 * e.split));
    bones[`flap${S}`].rotation.set(0, side * (0.9 - 0.9 * view.fly), side * Math.sin(time * 58) * (0.5 * view.fly + 0.12 * e.split));
    looks[`case${S}`][0] = wingCase.hitFlash > 0.05 ? 1 : 0;
    looks[`case${S}`][1] = 0.6 * (1 - wingCase.hp / wingCase.maxHp);
    for (let i = 0; i < 3; i++) {
      const a = view.gait + ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI;
      const width = running ? 1 : 0.45;
      const lift = Math.max(0, Math.sin(a)) * width;
      const kick = view.dug * Math.sin(time * 13 + i * 2 + side) * 0.35;
      bones[`leg${S}${i}_0`].rotation.set(0, side * (Math.cos(a) * 0.3 * width - 0.4 * view.fly) + kick, side * (lift * 0.4 + 0.35 * view.fly + 0.5 * view.dug));
      bones[`leg${S}${i}_1`].rotation.z = side * (-lift * 0.3 - 0.4 * view.fly + kick * 0.6);
      bones[`leg${S}${i}_2`].rotation.z = side * (-lift * 0.35 - 0.3 * view.fly);
    }
    const lid = blink(time, side < 0 ? 0.6 : 0.63);
    turnLid(bones[`eye${S}LidUp`], side * 0.34, lid * 0.5 + 0.12 * view.low);
    turnLid(bones[`eye${S}LidLow`], side * 0.34, -lid * 0.5);
  }
  object.updateMatrixWorld(true);
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) lookAt(bones[`eye${S}`], side * 0.34, state.player, dt, 0.5);
  looks.heart[0] = heart.hitFlash > 0.05 ? 1 : 0;
  looks.heart[1] = 0.3 * (1 - heart.hp / heart.maxHp);
  looks.heart[2] = heart.open ? 1.35 : 0.25 + 0.4 * e.split;
  bones.heart.scale.setScalar(heart.open ? 1.08 + 0.06 * Math.sin(time * 6) : 0.92);
  looks.eyes[1] = 0.2;
  looks.eyes[2] = 1.2 + 1.4 * view.low;
  looks.eyes[3] = 1;
  looks.body[3] = 0.5;
  return 'stag';
}
