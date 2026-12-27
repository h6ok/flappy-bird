/** Enemy craft, their telegraphs, smoke and spray. Models live in enemies/models/. */
import { BoxGeometry, Group, Mesh } from 'three';
import { ANIMATIONS } from './enemies/animate.js';
import { materials } from './enemies/kit.js';
import { MODELS } from './enemies/models/index.js';
import { createGates, createTelegraphs } from './enemies/telegraphs.js';
import { sharedPools } from './effects/shared.js';
import { LOOK } from './effects/styles.js';
import { createEntityPool } from './entities.js';


/** Small craft are drawn a little larger than life, to read well at a distance. */
const SCALE = { dart: 1.5, interceptor: 1.35, weaver: 1.15, skiff: 1.2, aegis: 1.1 };

/** Swap a node's meshes to the shared flash material and back. */
function collectMeshes(root, steady = []) {
  const meshes = [];
  root.traverse((node) => {
    if (node.isMesh && node.material !== materials.charge && !steady.includes(node)) meshes.push({ node, material: node.material });
  });
  return meshes;
}
function flash(meshes, on) {
  for (const { node, material } of meshes) node.material = on ? materials.flash : material;
}

export function createEnemyViews(scene) {
  const { particles } = sharedPools(scene); // explosions are up to effects.js, this only adds smoke and spray
  const telegraphs = createTelegraphs(scene);
  const gates = createGates(scene);
  // Build every model's shared geometry now instead of in the middle of a fight.
  // They stay in the scene unseen, so that their shaders get compiled up front too.
  const warmUp = new Group();
  warmUp.visible = false;
  for (const create of Object.values(MODELS)) warmUp.add(create().object);
  warmUp.add(new Mesh(new BoxGeometry(), materials.flash));
  scene.add(warmUp);
  let smokeIn = 0;
  let smoking = false;

  function createView(enemy) {
    const { object, parts, weak = null, steady } = MODELS[enemy.type]();
    const view = { object, parts, weak, yaw: 0, open: 0, shutter: 0, lean: 0, fresh: true, flashing: false };
    if (weak) {
      for (const node of Object.values(weak)) node.meshes = collectMeshes(node.intact);
    } else view.meshes = collectMeshes(object, steady);
    object.rotation.order = 'YXZ';
    object.scale.setScalar(SCALE[enemy.type] ?? 1);
    object.userData.view = view;
    return object;
  }

  function showCharge(orb, level, size, time) {
    orb.visible = level > 0.02;
    if (orb.visible) orb.scale.setScalar(size * (0.25 + level * 0.75) * (1 + Math.sin(time * 45) * 0.14));
  }

  function updateView(object, enemy, state, dt, time) {
    const { view } = object.userData;
    ANIMATIONS[enemy.type](view, enemy, state, dt, time);
    view.fresh = false;
    if (!view.weak) {
      const flashing = enemy.hitFlash > 0.05;
      if (flashing !== view.flashing) flash(view.meshes, flashing);
      view.flashing = flashing;
      if (view.parts.charge) showCharge(view.parts.charge, enemy.telegraph, enemy.radius * 0.24, time);
      if (smoking && enemy.hp < enemy.maxHp * 0.55) particles.spawn(LOOK.damage, enemy.x, enemy.y + 0.6, enemy.z, 0, 3, enemy.vz * 0.8);
      return;
    }
    for (const part of enemy.parts) {
      const node = view.weak[part.name];
      const alive = part.hp > 0;
      const flashing = part.hitFlash > 0.06;
      if (flashing !== Boolean(node.flashing)) flash(node.meshes, flashing);
      node.flashing = flashing;
      node.intact.visible = alive;
      if (node.wreck) node.wreck.visible = !alive;
      showCharge(node.charge, alive ? part.charge : 0, part.radius * 0.6, time);
      if (smoking && (!alive || part.hp < part.maxHp * 0.4)) {
        const x = enemy.x + part.x;
        const y = enemy.y + part.y;
        const sway = Math.sin(time * 23 + part.x) * 2.5;
        // Drags along with the machine and is left behind only slowly.
        const drift = -state.speed * 0.94;
        particles.spawn(LOOK.damage, x, y + 0.8, enemy.z + part.z, sway, 6, drift, alive ? 1 : 2);
        if (!alive) {
          particles.spawn(LOOK.smoke, x, y + 1.6, enemy.z + part.z, sway, 7, drift, 1.7);
          particles.spawn(LOOK.ember, x, y, enemy.z + part.z, -sway * 2, 9, drift, 1, 0.6);
        }
      }
    }
    if (smoking && (enemy.mode === 'rise' || (enemy.mode === 'dying' && enemy.y < 8))) {
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        particles.spawn(LOOK.spray, enemy.x + Math.sin(a) * 9, 0.4, enemy.z + Math.cos(a) * 8, Math.sin(a) * 6, 15, -state.speed, 4, 1.7);
      }
    }
  }

  const pool = createEntityPool(scene, { create: createView, update: updateView });

  return {
    update(state, dt, time) {
      smokeIn -= dt;
      smoking = smokeIn <= 0 && dt > 0;
      if (smoking) smokeIn = 0.07;
      pool.sync(state.enemies, state, dt, time);
      const next = state.gates.find((gate) => gate.state === 'open');
      gates.sync(state.gates, next?.id, time);
      telegraphs.update(state, time);
    },
    onEvent(_event) {},
  };
}
