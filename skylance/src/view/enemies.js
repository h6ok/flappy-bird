/** Enemy craft, their telegraphs and damage effects. Models live in enemies/models/. */
import { BoxGeometry, Group, Mesh } from 'three';
import { ANIMATIONS } from './enemies/animate.js';
import { materials } from './enemies/kit.js';
import { MODELS } from './enemies/models/index.js';
import { createPuffs } from './enemies/puffs.js';
import { createGates, createTelegraphs } from './enemies/telegraphs.js';
import { createEntityPool } from './entities.js';

const SMOKE = { size: 0.5, grow: 1.4, life: 0.8, color: 0x3b3744 };
const WRECK_SMOKE = { size: 0.6, grow: 1.7, life: 1, color: 0x4d4858 };
const EMBER = { size: 0.4, grow: 0, life: 0.5, color: 0xff8a2a };
const DEBRIS = { size: 0.6, grow: 0, life: 1.1, gravity: 26, color: 0x2a2638 };
const FIRE = { size: 1.6, grow: 2.2, life: 0.55, color: 0xffa640 };
const SPRAY = { size: 0.9, grow: 1, life: 0.9, gravity: 30, color: 0xeaf8ff };
const SHARD = { size: 0.42, grow: 0, life: 0.6, gravity: 12, color: 0xff6ab0 };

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
  const puffs = createPuffs(scene);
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
      if (smoking && enemy.hp < enemy.maxHp * 0.55) puffs.puff(enemy.x, enemy.y + 0.6, enemy.z, 0, 4, 4 - state.speed, SMOKE);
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
        const sway = Math.sin(time * 23 + part.x);
        puffs.puff(enemy.x + part.x + sway, enemy.y + part.y + 1, enemy.z + part.z - 2, sway * 2.5, 7, -8 - state.speed, alive ? SMOKE : WRECK_SMOKE);
        if (!alive) puffs.puff(enemy.x + part.x - sway, enemy.y + part.y, enemy.z + part.z, -sway * 5, 10, -state.speed, EMBER);
      }
    }
    if (smoking && (enemy.mode === 'rise' || (enemy.mode === 'dying' && enemy.y < 8))) {
      for (let i = 0; i < 4; i++) {
        const a = time * 9 + i * 1.6;
        puffs.puff(enemy.x + Math.sin(a) * 9, 0.4, enemy.z + Math.cos(a) * 8, Math.sin(a) * 6, 17, -state.speed, { ...SPRAY, size: 1.5 });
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
      puffs.update(dt);
    },
    onEvent(event) {
      if (event.type === 'enemyDown') puffs.burst(event, event.radius > 3 ? 12 : 6, event.radius > 3 ? 20 : 13, DEBRIS);
      else if (event.type === 'partDown') {
        puffs.burst(event, 10, 22, DEBRIS);
        puffs.burst(event, 8, 9, FIRE);
      } else if (event.type === 'bossBurst') puffs.burst(event, 6, 10, FIRE);
      else if (event.type === 'mineBlast') puffs.burst(event, 8, 15, FIRE);
      else if (event.type === 'shieldDown') puffs.burst(event, 12, 16, SHARD);
      else if (event.type === 'shieldHit') puffs.burst({ ...event, z: event.z + 3 }, 2, 9, SHARD);
    },
  };
}
