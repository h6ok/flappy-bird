/** Motion of the enemy models. Works on the node names listed in models/index.js. */
import { clamp, damp } from '../../core/math.js';

const TAU = Math.PI * 2;

/** Smooth an angle the short way round. */
function turnTo(from, to, rate, dt) {
  const delta = ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return damp(from, from + delta, rate, dt);
}

/** Nose along the flight path as seen from the ship, banking into turns. */
function fly(view, e, state, dt, bank = 1) {
  const closing = e.vz + state.speed;
  const forward = closing + 24; // level flight faces the ship
  const { rotation } = view.object;
  const rate = view.fresh ? 1e3 : 6;
  view.yaw = turnTo(view.yaw, Math.atan2(e.vx * 0.8, forward), rate, dt || 1e-6);
  const pitch = Math.atan2(-e.vy, Math.abs(forward) + 14);
  rotation.x = damp(rotation.x, pitch, rate, dt);
  rotation.y = view.yaw;
  rotation.z = damp(rotation.z, clamp(-e.vx * 0.022, -0.8, 0.8) * bank * (forward < 0 ? -1 : 1), rate, dt);
}

/** Turn a head towards the ship. */
function track(node, e, state, lift = 0) {
  const p = state.player;
  const range = Math.max(8, p.z - e.z);
  node.rotation.set(-Math.atan2(p.y - e.y - lift, range), Math.atan2(p.x - e.x, range), 0, 'YXZ');
}

const spin = (node, speed, dt) => { node.rotation.z += speed * dt; };

export const ANIMATIONS = {
  dart: (view, e, state, dt) => fly(view, e, state, dt, 1.3),
  weaver(view, e, state, dt) {
    fly(view, e, state, dt, 0.5);
    spin(view.parts.rotorA, 7 + e.telegraph * 10, dt);
    spin(view.parts.rotorB, -5 - e.telegraph * 10, dt);
  },
  turret: (view, e, state) => track(view.parts.head, e, state, 1.2),
  skiff(view, e, state, dt, time) {
    const { object, parts } = view;
    object.rotation.set(Math.sin(time * 3 + e.phase) * 0.05, -e.vx * 0.05, -e.vx * 0.05);
    parts.foam.rotation.x = -object.rotation.x;
    parts.foam.scale.x = 1 + Math.sin(time * 14) * 0.06;
    track(parts.gun, e, state, 1.4);
  },
  gunship(view, e, state, dt) {
    fly(view, e, state, dt, 0.5);
    spin(view.parts.fanLeft, 16, dt);
    spin(view.parts.fanRight, -16, dt);
  },
  aegis(view, e, state, dt, time) {
    fly(view, e, state, dt, 0.4);
    const { shield, glass } = view.parts;
    shield.visible = e.shield > 0;
    shield.scale.setScalar(1 + (e.shieldFlash > 0 ? 0.12 : 0) + Math.sin(time * 5 + e.phase) * 0.015);
    glass.visible = e.shieldFlash > 0 || Math.sin(time * 30) > -0.9;
  },
  interceptor(view, e, state, dt, time) {
    const { object, parts } = view;
    fly(view, e, state, dt, 0.8);
    const dashing = e.telegraph >= 1;
    parts.flame.scale.set(1, 1, (dashing ? 2.6 : 0.8 + e.telegraph) * (0.9 + Math.sin(time * 50) * 0.12));
    if (e.telegraph > 0) object.rotation.z += time * 14; // winds up like a drill
  },
  layer: (view, e, state, dt) => fly(view, e, state, dt, 0.25),
  mine(view, e, state, _dt, time) {
    const { core, belt, ring } = view.parts;
    core.rotation.set(time * 0.7 + e.phase, time * 0.9, 0);
    // Blinks faster the closer the ship is.
    const near = clamp(1 - (state.player.z - e.z) / 110, 0, 1);
    const pulse = Math.sin(time * (6 + near * 16) + e.phase);
    belt.scale.setScalar(1.02 + 0.12 * Math.max(0, pulse));
    ring.scale.setScalar(1 + pulse * 0.08);
    ring.rotation.z = time * 1.5;
  },
  harrow(view, e, state, dt, time) {
    const { object, parts } = view;
    object.rotation.set(clamp(-e.vy * 0.02, -0.4, 0.4), 0, damp(object.rotation.z, clamp(-e.vx * 0.05, -0.5, 0.5), 5, dt));
    view.open = damp(view.open, e.parts[2].open ? 1 : 0, 9, dt);
    parts.doorRight.position.x = view.open * 2.1;
    parts.doorLeft.position.x = -view.open * 2.1;
    parts.core.position.z = 0.9 + view.open;
    if (e.hp < e.maxHp * 0.3) object.rotation.z += Math.sin(time * 37) * 0.015;
  },
  warden(view, e, state, dt, time) {
    const { object, parts } = view;
    const [, , lantern, heart] = e.parts;
    const dying = e.mode === 'dying';
    const shake = dying || e.mode === 'stagger' ? 0.035 : e.mode === 'ram' ? 0.012 : 0;
    const lean = e.mode === 'ram' ? 0.34 * e.telegraph : e.mode === 'return' ? -0.2 : 0;
    view.lean = damp(view.lean, dying ? 0.5 : lean, 3, dt);
    object.rotation.set(view.lean + Math.sin(time * 41) * shake, Math.sin(time * 0.7) * 0.08, clamp(-e.vx * 0.012, -0.2, 0.2) + Math.sin(time * 47) * shake);
    parts.lens.rotation.y = time * (e.mode?.startsWith('blade') ? 7 : 1.6);
    // The shutters slide down while the lantern is safe, the iris opens over the heart.
    view.shutter = damp(view.shutter, lantern.open ? 1 : 0, 6, dt);
    for (const shutter of parts.shutters) {
      shutter.scale.y = 1 - view.shutter * 0.93;
      shutter.position.y = -view.shutter * 2.2;
    }
    view.open = damp(view.open, heart.open ? 1 : 0, 7, dt);
    for (const petal of parts.petals) {
      petal.rotation.x = view.open * 1.75;
      petal.position.y = view.open * 3.4;
    }
    parts.heart.position.z = 3.1 + view.open * 1.5;
    parts.heart.scale.setScalar(1 + Math.sin(time * 6) * 0.06 + view.open * 0.1);
  },
};
