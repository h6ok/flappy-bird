/** What lives in the storm: shrikes, lanterns, rays, eels, the Mantle and Nimbus. */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { blink, lookAt, turnLid, turnPetals } from './motion.js';

const TAU = Math.PI * 2;
const SIDES = [[-1, 'Left'], [1, 'Right']];

/** A wing of a ray: a wave that runs from the root to the tip. */
function wave(bones, count, phase, strength, base) {
  for (const [side, S] of SIDES) for (let i = 0; i < count; i++) bones[`wing${S}${i}`].rotation.set(Math.sin(phase - i * 0.7 - 1) * strength * 0.25, 0, side * (base + Math.sin(phase - i * 0.7) * strength * (0.55 + i * 0.25)));
}

/** An organ under petals: dark and shut, or bare and burning. */
function organ(view, name, p, n, tilt, dt, time) {
  const { bones, looks } = view;
  view[name] = damp(view[name] ?? 0, p.open || p.hp <= 0 ? 1 : 0, p.open ? 11 : 3, dt);
  turnPetals(bones, name, n, tilt, view[name] * (p.hp > 0 ? 1.75 + 0.06 * Math.sin(time * 9) : 2.1));
  const look = looks[name];
  look[0] = p.hitFlash > 0.05 ? 1 : 0;
  look[1] = p.hp > 0 ? 0.25 * (1 - p.hp / p.maxHp) : damp(look[1], 1, 3, dt);
  look[2] = p.open ? 1.1 + 0.6 * p.charge : 0.12;
  bones[name].scale.setScalar(p.hp <= 0 ? 0.55 : p.open ? 1.06 + 0.06 * Math.sin(time * 6) : 0.8);
}

export function animateShrike(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const seed = body.seed * 9;
  const flee = e.mode === 'flee';
  const come = e.mode === 'come';
  object.position.set(e.x, e.y, e.z);
  object.scale.setScalar(1.15);
  // Those that flee show their backs. In the mill the wings make one long blade.
  const roll = flee ? Math.sin(time * 3 + seed) * 0.35 : Math.atan2(Math.sin(e.roll), Math.cos(e.roll));
  view.roll = view.fresh ? roll : view.roll + Math.atan2(Math.sin(roll - view.roll), Math.cos(roll - view.roll)) * Math.min(1, dt * 9);
  object.rotation.set(flee ? 0.1 : -0.55 + 0.35 * e.telegraph, flee ? Math.PI : 0, view.roll);
  view.still = damp(view.fresh ? 0 : view.still, come ? 1 : e.telegraph * 0.8, 6, dt);
  view.beat = (view.beat ?? seed) + dt * (flee ? 17 : 13);
  for (const [side, S] of SIDES) for (let i = 0; i < 3; i++) {
    const stroke = Math.sin(view.beat - i * 0.75) * (i ? 0.38 : 0.6) * (1 - view.still);
    bones[`wing${S}${i}`].rotation.set(0, side * (i ? 0.12 * view.still : 0), side * (stroke + 0.05 * view.still * Math.sin(time * 29 + i)));
  }
  bones.head.rotation.set(0.55 * (flee ? 0.1 : 1 - 0.6 * e.telegraph), Math.sin(time * 2.3 + seed) * 0.25 * (1 - view.still), 0);
  bones.jaw.rotation.x = 0.12 + 0.5 * view.still + 0.12 * Math.max(0, Math.sin(time * 11 + seed));
  bones.tail.rotation.set(Math.sin(view.beat - 2) * 0.14, 0, 0);
  looks.body[3] = 0.8;
  return Math.abs(state.player.z - e.z) > 55 ? 'shrikeFar' : 'shrike';
}

export function animateLantern(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const seed = body.seed * 11;
  body.object.position.set(e.x, e.y + 0.6, e.z);
  body.object.scale.setScalar(1.2);
  const hot = e.telegraph;
  const pulse = Math.sin(time * 1.5 + seed);
  body.object.rotation.set(Math.sin(time * 0.7 + seed) * 0.12 + 0.1, Math.sin(time * 0.4 + seed) * 0.35, Math.cos(time * 0.6 + seed) * 0.14);
  bones.bell.scale.set(1 - pulse * 0.05 + hot * 0.3, 1 + pulse * 0.05 + hot * 0.15, 1 - pulse * 0.05 + hot * 0.3);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const curl = pulse * 0.2;
    bones[`hem${k}`].rotation.set(Math.cos(a) * curl, 0, -Math.sin(a) * curl);
    for (let i = 0; i < 3; i++) bones[`rag${k}_${i}`].rotation.set(0.12 + Math.sin(time * 1.6 - i * 0.9 + k * 1.3 + seed) * 0.17, 0, Math.cos(time * 1.3 - i * 0.7 + k + seed) * 0.15);
  }
  // The charge wanders; it never flashes.
  bones.spark.rotation.y = time * 0.8 + seed;
  const charge = 0.7 + 0.3 * Math.sin(time * 2.1 + seed * 3) + hot * 1.6;
  looks.spark[2] = charge;
  looks.body[2] = 0.4 + charge * 0.6;
  return state.player.z - e.z > 60 ? 'lanternFar' : 'lantern';
}

export function animateRay(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const seed = body.seed * 9;
  body.scale = 0.7;
  const pass = e.mode === 'pass';
  object.position.set(e.x, e.y, e.z);
  // It lies in the turn, and shows its belly before it comes down.
  view.nose = damp(view.fresh ? -0.3 : view.nose, pass ? (e.dive > 0 ? 0.28 : -0.55 * e.telegraph) : -0.3, 5, dt);
  object.rotation.set(view.nose, clamp(e.bank * 0.9, -0.8, 0.8) * (1 - e.dive), -e.bank * 0.75);
  wave(bones, 4, time * (pass ? 2.4 : 2.9) + seed, 0.24 * (1 - 0.7 * e.dive), 0.05 + 0.16 * e.telegraph * (1 - e.dive));
  for (let i = 0; i < 6; i++) bones[`tail${i}`].rotation.set(0.05 + Math.sin(time * 2.1 - i * 0.6 + seed) * 0.08, Math.sin(time * 1.4 - i * 0.7 + seed) * 0.13 - e.bank * 0.12, 0);
  object.updateMatrixWorld(true);
  for (const [side, S] of SIDES) {
    const lid = blink(time, body.seed);
    turnLid(bones[`eye${S}LidUp`], side * 0.86, lid * 0.5);
    turnLid(bones[`eye${S}LidLow`], side * 0.86, -lid * 0.5);
    lookAt(bones[`eye${S}`], side * 0.86, state.player, dt, 0.5);
  }
  looks.body[1] = 0.6 * (1 - e.hp / e.maxHp);
  looks.body[2] = 0.7 + 1.3 * e.telegraph;
  looks.body[3] = 0.5;
  looks.eyes[1] = 0.25;
  looks.eyes[2] = 1 + e.telegraph;
  looks.eyes[3] = 1;
  return 'ray';
}

/** The spine comes from the rules; here it only learns to look alive, or limp. */
export function animateEel(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  body.scale = 0.6;
  object.position.set(e.x, e.y, e.z);
  object.scale.setScalar(1.2);
  const { spine, limp, split } = e;
  for (let i = 0; i < spine.length; i++) {
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(spine.length - 1, i + 1)];
    const bone = bones[`spine${i}`];
    bone.position.set(spine[i].x / 1.2, spine[i].y / 1.2, spine[i].z / 1.2);
    const [dx, dy, dz] = [a.x - b.x, a.y - b.y, a.z - b.z];
    bone.rotation.order = 'YXZ';
    bone.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)) * (i ? 1 : 0.4), Math.atan2(dx, dz) * (i ? 1 : 0.5), 0);
  }
  view.gape = damp(view.gape ?? 0.2, limp > 0.5 ? 0.55 : e.mode === 'lunge' ? 0.35 + 0.75 * e.telegraph : 0.16 + 0.1 * Math.sin(time * 1.7), 8, dt);
  bones.head.rotation.set(-0.3 * view.gape + limp * 0.35 + 0.2 * split, clamp((state.player.x - e.x) * 0.03, -0.4, 0.4) * (1 - limp), limp * 0.4 + limp * Math.sin(time * 31) * 0.03 * smoothstep(1, 0, e.modeT));
  bones.jaw.rotation.x = view.gape * 0.8;
  // The collar rises, and between its flaps the gills stand out.
  for (let k = 0; k < 7; k++) {
    const a = ((k + 0.5) / 7) * TAU;
    const lift = split * (1.25 + 0.08 * Math.sin(time * 5 + k)) + 0.05 * Math.sin(time * 2.4 + k) * (1 - split);
    bones[`flap${k}`].rotation.set(-Math.cos(a) * lift, Math.sin(a) * lift, 0);
    const reach = split * (0.85 + 0.12 * Math.sin(time * 6 + k * 2));
    bones[`gill${k}`].rotation.set(-Math.cos(a) * reach, Math.sin(a) * reach, 0);
    bones[`gill${k}`].scale.setScalar(0.45 + 0.75 * split);
  }
  const [p] = e.parts;
  looks.gills[0] = p.hitFlash > 0.05 ? 1 : 0;
  looks.gills[2] = p.open ? 1.4 : 0.1;
  object.updateMatrixWorld(true);
  for (const [side, S] of SIDES) lookAt(bones[`eye${S}`], side * 0.785, state.player, dt, 0.5 * (1 - limp));
  looks.body[2] = 0.5 + 1.4 * e.telegraph + limp * 0.8;
  looks.body[3] = 0.7;
  looks.eyes[1] = limp * 0.9;
  looks.eyes[2] = (1 - 0.8 * limp) * (0.9 + e.telegraph);
  return 'eel';
}

const NOSE_UP = 0.5; // see tools/creatures/mantle.js
const YAWS = [0.35, 0.45, 0.55, 0.65];

export function animateMantle(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  const [left, right, maw] = e.parts;
  body.scale = 0.3;
  object.position.set(e.x, e.y, e.z);
  const leaving = e.mode === 'leave' ? smoothstep(0, 2, e.modeT) : 0;
  const stunned = view.stunned = damp(view.stunned ?? 0, e.parts.some((p) => p.open) ? 1 : 0, 5, dt);
  object.rotation.set(-NOSE_UP - 0.1 * stunned - 0.25 * leaving, clamp(e.bank * 0.25, -0.25, 0.25), -e.bank * 0.3 - e.tilt * 0.14 + stunned * Math.sin(time * 27) * 0.012);
  // Slow as a tide; one great beat when it throws the wind.
  const flap = e.flap;
  wave(bones, 4, time * 1.25, 0.15 * (1 - 0.5 * stunned), 0.06 + 0.2 * flap - 0.12 * stunned - 0.25 * flap * Math.sin(e.modeT * 3));
  for (let i = 0; i < 8; i++) {
    const lash = e.mode === 'tail' ? Math.sin(e.modeT * 2.4 - i * 0.25) * 0.24 * e.telegraph : 0;
    bones[`tail${i}`].rotation.set(0.06 + Math.sin(time * 1.1 - i * 0.55) * 0.06, Math.sin(time * 0.8 - i * 0.5) * 0.08 + lash, 0);
  }
  organ(view, 'ventLeft', left, 5, Math.PI / 2 - 0.35, dt, time);
  organ(view, 'ventRight', right, 5, Math.PI / 2 - 0.35, dt, time);
  organ(view, 'maw', maw, 6, Math.PI / 2 - 0.35, dt, time);
  object.updateMatrixWorld(true);
  for (const [side, S] of SIDES) for (let i = 0; i < 4; i++) {
    const lid = clamp(blink(time + i * 0.06, 0.4) + stunned * 0.8, 0, 1);
    turnLid(bones[`eye${S}${i}LidUp`], side * YAWS[i], lid * 0.45);
    turnLid(bones[`eye${S}${i}LidLow`], side * YAWS[i], -lid * 0.45);
    lookAt(bones[`eye${S}${i}`], side * YAWS[i], state.player, dt, 0.6);
  }
  looks.lids[2] = looks.lids[3] = 0;
  looks.body[1] = 0.35 * (1 - e.hp / e.maxHp);
  looks.body[2] = 0.6 + 1.2 * e.telegraph + stunned;
  looks.body[3] = 0.6;
  looks.eyes[1] = 0.2;
  looks.eyes[2] = 1.3 + e.telegraph;
  looks.eyes[3] = 1;
  return 'mantle';
}

const HEMS = 14;
const THREADS = 28;

/** Nimbus closes slowly and opens more slowly still; everything that hangs from it follows. */
export function animateNimbus(view, e, state, dt, time) {
  const { body, bones, looks } = view;
  const { object } = body;
  body.scale = 0.2;
  object.position.set(e.x, e.y, e.z);
  const phase = (time * (0.16 + 0.05 * e.bossPhase) + body.seed) % 1;
  const squeeze = smoothstep(0, 0.32, phase) * smoothstep(1, 0.4, phase);
  const shut = Math.max(squeeze * 0.6, e.shut);
  const pain = e.mode === 'pain' ? smoothstep(2.6, 0.4, e.modeT) : 0;
  object.rotation.set(Math.sin(time * 0.31) * 0.04 - (e.bossPhase === 3 ? 0 : 0.06), Math.sin(time * 0.17) * 0.12, Math.cos(time * 0.27) * 0.04 + pain * Math.sin(time * 23) * 0.012);
  // Last of all it lifts the front of the bell, and looks the ship in the face.
  view.bare = damp(view.bare ?? 0, e.bossPhase === 3 ? 1 : 0, 1.2, dt);
  bones.bell.rotation.x = -0.46 * view.bare;
  bones.bell.scale.set(1 - shut * 0.07, 1 + shut * 0.06, 1 - shut * 0.07);
  for (let k = 0; k < HEMS; k++) {
    const a = (k / HEMS) * TAU;
    const curl = shut * 0.42 - 0.06 + Math.sin(time * 0.9 + k * 1.9) * 0.035;
    bones[`hem${k}`].rotation.set(Math.cos(a) * curl, 0, -Math.sin(a) * curl);
  }
  const lag = Math.cos(phase * TAU);
  for (let k = 0; k < THREADS; k++) for (let i = 0; i < 3; i++) bones[`thread${k}_${i}`].rotation.set(Math.sin(time * 0.8 - i * 0.8 + k * 0.9) * 0.08 + lag * 0.04, 0, Math.cos(time * 0.7 - i * 0.7 + k * 1.3) * 0.08);
  for (let k = 0; k < 7; k++) for (let i = 0; i < 4; i++) bones[`veil${k}_${i}`].rotation.set(Math.sin(time * 0.9 - i * 0.8 + k * 1.7) * 0.11, 0, Math.cos(time * 0.75 - i * 0.6 + k) * 0.09);
  bones.throat.rotation.set(Math.sin(time * 0.8) * 0.02 + pain * 0.1, 0, 0);
  // The arms: heavy ropes; dead ones are drawn up behind the lobes, those that lash rear up before.
  const over = view.over = damp(view.over ?? 0, e.bossPhase > 1 ? 1 : 0, 1.1, dt);
  const lash = e.mode === 'lash' ? e.telegraph * smoothstep(1.7, 1.2, e.modeT / Math.max(0.6, state.tuning.warning)) : 0;
  for (let k = 0; k < 4; k++) {
    const p = e.parts[k];
    const dead = view[`dead${k}`] = damp(view[`dead${k}`] ?? 0, p.hp > 0 ? 0 : 1, 1.5, dt);
    const back = Math.max(dead * 0.35, over);
    for (let i = 0; i < 4; i++) bones[`arm${k}_${i}`].rotation.set((i ? 0.42 : 0.5) * back - (k % 2 ? 0.16 : 0.1) * lash * (i ? 1 : 0.4) + Math.sin(time * 1.1 - i * 0.7 + k * 1.4) * (p.open ? 0.012 : 0.03), 0, Math.cos(time * 0.9 - i * 0.6 + k) * 0.03);
    organ(view, p.name, p, 4, 0, dt, time);
  }
  for (let k = 4; k < 7; k++) organ(view, e.parts[k].name, e.parts[k], 5, 0, dt, time);
  organ(view, 'heart', e.parts[7], 6, 0, dt, time);
  if (e.calm > 0) {
    // In the end it opens by itself, and there is only light in it.
    turnPetals(bones, 'heart', 6, 0, e.calm * 1.2);
    looks.heart[2] = 0.2 * (1 - e.calm);
  }
  // A strike runs through the whole cloud and dies away in it.
  looks.bell[1] = 0;
  looks.bell[2] = 0.75 + 1.9 * e.lit + 0.6 * e.telegraph + pain * 0.5 + 0.9 * e.calm;
  looks.bell[3] = 0.4;
  looks.threads[2] = 0.8 + 1.2 * e.lit;
  looks.arms[1] = 0;
  looks.body[1] = 0.3 * (1 - e.hp / e.maxHp) * (1 - e.calm);
  looks.body[2] = 0.7 + e.telegraph;
  looks.lids[2] = looks.lids[3] = 0;
  return view.lite ? 'nimbusFar' : 'nimbus';
}
