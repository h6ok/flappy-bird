/**
 * Motion of the enemy models. `view.nodes` are the joints of the model, all at
 * rest at the identity; `view.looks` hold flash, damage, lamp power and heat.
 */
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { CORE_BLAST } from '../../sim/game.js';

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

function collapse({ nodes, looks, object }, e, time) {
  const t = e.modeT;
  const dead = smoothstep(CORE_BLAST - 0.1, CORE_BLAST + 0.1, t);
  // First everything strains and flickers, then the core goes and it comes apart.
  const strain = Math.min(1, t / CORE_BLAST) * (1 - dead);
  object.rotation.set(
    0.12 * strain + 0.5 * smoothstep(CORE_BLAST, 5, t) + Math.sin(time * 43) * 0.03 * strain,
    0,
    -0.34 * smoothstep(CORE_BLAST, 4.6, t) + Math.sin(time * 37) * 0.03 * strain,
  );
  const gone = Math.max(0, t - CORE_BLAST);
  nodes.upper.rotation.set(-0.25 * gone, 0.12 * gone, 0.9 * gone * Math.min(1, gone));
  nodes.upper.position.set(-3.5 * gone * gone, 2.5 * gone - 4.5 * gone * gone, 0);
  for (const [name, side] of [['armLeft', -1], ['armRight', 1]]) {
    const drop = smoothstep(side < 0 ? 0.3 : 0.8, side < 0 ? 1.1 : 1.6, t);
    nodes[name].rotation.set(0.25 * drop, 0, -side * (0.5 * drop + 0.12 * gone));
    nodes[name].position.set(side * gone * gone * 1.6, -gone * gone * 3, 0);
  }
  for (const look of Object.values(looks)) {
    look[1] = Math.max(look[1], 0.45 + 0.55 * dead);
    look[2] = 0;
    look[3] = strain * strain * (1.4 + Math.sin(time * 60)) + 2.5 * Math.max(0, 1 - Math.abs(t - CORE_BLAST) * 5);
  }
  nodes.heart.visible = t < CORE_BLAST;
  nodes.heart.scale.setScalar(1 + strain * 0.35 + Math.sin(time * 50) * 0.06 * strain);
}

export const ANIMATIONS = {
  dart: (view, e, state, dt) => fly(view, e, state, dt, 1.3),
  weaver(view, e, state, dt) {
    fly(view, e, state, dt, 0.5);
    spin(view.nodes.rotorA, 7 + e.telegraph * 10, dt);
    spin(view.nodes.rotorB, -5 - e.telegraph * 10, dt);
  },
  turret: (view, e, state) => track(view.nodes.head, e, state, 1.2),
  skiff({ object, nodes }, e, state, dt, time) {
    object.rotation.set(Math.sin(time * 3 + e.phase) * 0.05, -e.vx * 0.05, -e.vx * 0.05);
    track(nodes.gun, e, state, 1.4);
  },
  gunship(view, e, state, dt) {
    fly(view, e, state, dt, 0.5);
    spin(view.nodes.fanLeft, 16, dt);
    spin(view.nodes.fanRight, -16, dt);
  },
  aegis: (view, e, state, dt) => fly(view, e, state, dt, 0.4),
  interceptor(view, e, state, dt, time) {
    fly(view, e, state, dt, 0.8);
    if (e.telegraph > 0) view.object.rotation.z += time * 14; // winds up like a drill
  },
  layer: (view, e, state, dt) => fly(view, e, state, dt, 0.25),
  mine({ nodes }, e, state, _dt, time) {
    nodes.core.rotation.set(time * 0.7 + e.phase, time * 0.9, 0);
    // Blinks faster the closer the ship is.
    const near = clamp(1 - (state.player.z - e.z) / 110, 0, 1);
    const pulse = Math.sin(time * (6 + near * 16) + e.phase);
    nodes.belt.scale.setScalar(1.02 + 0.12 * Math.max(0, pulse));
    nodes.ring.scale.setScalar(1 + pulse * 0.08);
    nodes.ring.rotation.z = time * 1.5;
  },
  harrow(view, e, state, dt, time) {
    const { object, nodes } = view;
    object.rotation.set(clamp(-e.vy * 0.02, -0.4, 0.4), 0, damp(object.rotation.z, clamp(-e.vx * 0.05, -0.5, 0.5), 5, dt));
    view.open = damp(view.open, e.parts[2].open ? 1 : 0, 9, dt);
    for (const [door, side] of [[nodes.doorRight, 1], [nodes.doorLeft, -1]]) {
      door.position.set(side * view.open * 2.2, 0, -view.open * 0.5);
      door.rotation.y = side * view.open * 0.5;
    }
    nodes.core.position.z = view.open * 1.2;
    nodes.core.rotation.z = time * 0.8;
    if (e.hp < e.maxHp * 0.3) object.rotation.z += Math.sin(time * 37) * 0.015;
  },
  warden(view, e, state, dt, time) {
    const { object, nodes } = view;
    const [, , lantern, heart] = e.parts;
    if (e.mode === 'dying') {
      collapse(view, e, time);
      return;
    }
    const rising = e.mode === 'rise';
    const risen = e.modeT - 0.8;
    const shake = e.mode === 'stagger' ? 0.035 * Math.max(0, 1 - e.modeT / 2.4) : e.mode === 'ram' ? 0.012 : rising ? 0.008 : 0;
    const lean = e.mode === 'ram' ? 0.34 * e.telegraph : e.mode === 'return' ? -0.2 : e.mode === 'stagger' ? -0.22 * Math.sin(Math.min(1, e.modeT / 2) * Math.PI) : rising ? -0.16 * (1 - smoothstep(2, 4.4, risen)) : 0;
    view.lean = damp(view.lean, lean, 3, dt);
    object.rotation.set(
      view.lean + Math.sin(time * 41) * shake,
      Math.sin(time * 0.7) * 0.08 + (rising ? 1.1 * (1 - smoothstep(0.8, 4.2, risen)) : 0),
      clamp(-e.vx * 0.012, -0.2, 0.2) + Math.sin(time * 47) * shake,
    );
    // The arms unfold once it is out of the water, and never quite rest.
    const folded = rising ? 1 - smoothstep(2.6, 4.2, risen) : 0;
    for (const [name, side, part] of [['armLeft', -1, 0], ['armRight', 1, 1]]) {
      const slack = e.parts[part].hp > 0 ? 0 : 0.22;
      nodes[name].rotation.set(folded * 0.5 + slack, 0, side * (folded * 1.05 + Math.sin(time * 1.1 + side) * 0.025 - slack));
    }
    nodes.lens.rotation.y = time * (e.mode?.startsWith('blade') ? 7 : 1.6);
    // The shutters fold down while the lantern is lit, the iris opens over the heart.
    view.shutter = damp(view.shutter, lantern.open ? 1 : 0, 6, dt);
    view.open = damp(view.open, heart.open ? 1 : 0, 7, dt);
    for (let i = 0; i < 6; i++) {
      const shutter = nodes[`shutter${i}`];
      shutter.scale.y = 1 - view.shutter * 0.9;
      shutter.position.y = -view.shutter * 2;
      const petal = nodes[`petal${i}`];
      petal.rotation.x = view.open * 1.75;
      petal.position.y = view.open * 3.4;
    }
    nodes.heart.position.set(Math.sin(time * 0.9) * 0.15 * view.open, 0, view.open * 2);
    // The eye follows the ship.
    const p = state.player;
    nodes.heart.rotation.set(clamp((e.y - p.y) * 0.03, -0.4, 0.4), clamp((p.x - e.x) * 0.03, -0.45, 0.45), 0);
    nodes.heart.scale.setScalar(1 + Math.sin(time * 6) * 0.04 + view.open * 0.05);
    view.awake = lerp(0, 1, rising ? smoothstep(3, 4, risen) : 1);
  },
};
