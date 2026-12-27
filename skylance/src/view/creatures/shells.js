/** Crabs: the small one behind its slab and the Wrecker under its ship. */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { blink, lookAt, turnLid } from './motion.js';

/** What both share. `gait` counts steps; `claws` = [left, right], each 0 folded .. 1 raised. */
function walk(view, { gait, width, claws, player, dt, time }) {
  const { bones } = view;
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    for (let i = 0; i < 3; i++) {
      // Tripods: three legs carry while the other three reach out.
      const t = gait + ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI;
      const lift = Math.max(0, Math.sin(t)) * width;
      const reach = Math.cos(t) * width;
      bones[`leg${S}${i}_0`].rotation.set(0, side * reach * 0.12, side * (lift * 0.34 + reach * 0.14));
      bones[`leg${S}${i}_1`].rotation.z = side * (lift * 0.25 - reach * 0.16);
      bones[`leg${S}${i}_2`].rotation.z = side * (-lift * 0.45 + reach * 0.05);
    }
    const up = claws[side < 0 ? 0 : 1];
    const idle = Math.sin(time * 1.3 + side) * 0.05;
    bones[`claw${S}0`].rotation.set(-up * 0.55 + idle, 0, side * up * 0.35);
    bones[`claw${S}1`].rotation.set(-up * 0.75, side * up * 0.25, 0);
    bones[`claw${S}2`].rotation.set(-up * 0.25 + idle, 0, 0);
    bones[`claw${S}Thumb`].rotation.x = -up * 0.55 - Math.max(0, Math.sin(time * 2.1 + side * 1.4)) * 0.12;
    bones[`feeler${S}`].rotation.set(Math.sin(time * 9 + side) * 0.18, 0, side * Math.sin(time * 7.3) * 0.12);
    bones[`stalk${S}`].rotation.set(Math.sin(time * 0.9 + side) * 0.12, 0, side * (-0.1 + Math.sin(time * 0.7) * 0.08));
    const shut = blink(time, side < 0 ? 0.3 : 0.36);
    turnLid(bones[`eye${S}LidUp`], side * 0.2, shut * 0.65 + up * 0.18);
    turnLid(bones[`eye${S}LidLow`], side * 0.2, -shut * 0.65);
  }
  view.body.object.updateMatrixWorld(true);
  for (const S of ['Left', 'Right']) lookAt(bones[`eye${S}`], S === 'Left' ? -0.2 : 0.2, player, dt, 0.7);
}

export function animateCrab(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  object.position.set(e.x, e.y + 1.1 + Math.sin(time * 1.4 + body.seed * 9) * 0.08, e.z);
  object.scale.setScalar(1.45);
  view.gait = (view.gait ?? body.seed * 9) + e.pace * dt * 2.2 + dt * 0.4;
  const throwing = e.telegraph;
  walk(view, { gait: view.gait, width: clamp(Math.abs(e.pace) * 0.4, 0.12, 1), claws: [throwing, throwing * 0.8], player: state.player, dt, time });
  // The slab is held up; once knocked off it tumbles into the sea.
  view.lost = e.shield > 0 ? 0 : (view.lost ?? 0) + dt;
  const t = view.lost;
  bones.plate.position.set(t * 5, 0.5 + t * 5 - t * t * 16 - throwing * 0.45 * (t ? 0 : 1), 2.6 + t * 2 + (e.shieldFlash > 0 ? -0.15 : 0));
  bones.plate.rotation.set(-t * 5 - (t ? 0 : 0.12 + throwing * 0.35), t * 2, Math.sin(time * 1.1) * 0.05 + t * 3);
  looks.plate[0] = e.shieldFlash > 0 ? 0.8 : 0;
  looks.eyes[1] = 0.6 - throwing * 0.3;
  looks.eyes[2] = 0.7 + throwing;
  return 'crab';
}

const HOUSE = 0.6;

export function animateWrecker(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const [left, right, heart] = e.parts;
  body.scale = 0.35;
  const charging = e.mode === 'charge' ? e.telegraph : 0;
  const step = Math.abs(e.pace) + (charging > 0.98 ? 26 : 0);
  view.gait = (view.gait ?? 0) + dt * (e.mode === 'charge' ? 4 + 14 * charging : 0.8) + e.pace * dt * 0.7;
  const width = clamp(step * 0.12, 0.15, 1);
  object.position.set(e.x, e.y + 5 + Math.sin(view.gait * 2) * 0.35 * width - charging * 0.8, e.z);
  object.scale.setScalar(3.2);
  const vz = e.mode === 'charge' ? 0.12 : 0;
  object.rotation.set(vz, clamp(e.pace * -0.03, -0.3, 0.3), Math.sin(view.gait) * 0.05 * width);
  const raised = [left, right].map((claw, i) => {
    const goal = claw.hp <= 0 ? 0 : e.mode === 'hurl' && e.arm === claw ? (e.fired ? -0.4 : smoothstep(0, 0.6, claw.charge)) : e.mode === 'spray' ? 0.75 : charging * 0.6;
    const key = i ? 'raiseRight' : 'raiseLeft';
    view[key] = damp(view[key] ?? 0, goal, e.fired ? 16 : 6, dt);
    return view[key];
  });
  walk(view, { gait: view.gait, width, claws: raised, player: state.player, dt, time });
  // A lost claw is let go: crabs grow new ones.
  for (const [claw, S] of [[left, 'Left'], [right, 'Right']]) {
    const key = `drop${S}`;
    view[key] = claw.hp > 0 ? 0 : (view[key] ?? 0) + dt;
    const t = view[key];
    const bone = bones[`claw${S}1`];
    bone.position.copy(bone.userData.home);
    bone.position.y -= t * t * 9;
    bone.scale.setScalar(t > 0 ? Math.max(0.001, 1 - t * 0.7) : 1);
    looks[claw.name][0] = claw.hitFlash > 0.05 ? 1 : 0;
    looks[claw.name][2] = 1 + claw.charge;
  }
  // The house rocks on its back a beat late.
  view.rock = damp(view.rock ?? 0, clamp(e.pace * 0.02, -0.14, 0.14), 3, dt);
  bones.house.rotation.set(Math.sin(time * 1.1) * 0.02 - charging * 0.12, 0, view.rock + Math.sin(view.gait - 0.8) * 0.045 * width);
  bones.house.position.y = HOUSE + Math.sin(view.gait * 2 - 0.9) * 0.04 * width;
  const flash = heart.hitFlash > 0.05 ? 1 : 0;
  looks.heart[0] = flash;
  looks.heart[2] = heart.open ? 1.1 + heart.charge * 0.6 : 0.25;
  bones.soft.scale.setScalar(heart.open ? 1.15 + heart.charge * 0.35 + Math.sin(time * 6) * 0.04 : 0.75);
  looks.eyes[1] = 0.25;
  looks.eyes[2] = 1.2 + charging;
  looks.body[1] = (1 - e.hp / e.maxHp) * 0.5;
  return 'wrecker';
}
