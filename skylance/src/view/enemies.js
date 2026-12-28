/** Enemy craft with their lights, telegraphs, smoke and spray. Models live in enemies/models/. */
import { Euler, Matrix4, Vector3 } from 'three';
import { damp, smoothstep } from '../core/math.js';
import { CORE_BLAST } from '../sim/game.js';
import { createCreatureViews, isCreature } from './creatures/index.js';
import { ANIMATIONS } from './enemies/animate.js';
import { createRig, createFleet } from './enemies/fleet/fleet.js';
import { createLights } from './enemies/fleet/lights.js';
import { JETS, MODELS, MUZZLES } from './enemies/models/index.js';
import { createTelegraphs } from './enemies/telegraphs.js';
import { sharedPools } from './effects/shared.js';
import { LOOK } from './effects/styles.js';

const CHARGE = [3.2, 0.12, 0.5];
const FLAME = [2.4, 0.2, 0.34];
/** Water thrown up by something huge. */
const PLUME = { ...LOOK.spray, life: 0.9, size: [0.5, 1.9], hot: [1, 1.05, 1.15, 0.34], cold: [0.85, 0.92, 1, 0.08] };
const JET = { ...LOOK.droplet, life: 0.9, size: [0.2, 0.08], hot: [1, 1.08, 1.15, 0.85], cold: [0.7, 0.85, 0.95, 0.35], tail: 0.09 };
const SEARCH = [0.5, 0.06, 0.22];
/** Lamps of a hoop: resting, next in line, passed, missed. */
const HOOP_POWER = { open: 0.3, next: 1.5, passed: 2.2, missed: 0 };

export function createEnemyViews(scene) {
  const { particles } = sharedPools(scene); // explosions are up to effects.js, this only adds smoke and spray
  const models = Object.fromEntries(Object.entries(MODELS).map(([type, model]) => [type, model()]));
  const fleet = createFleet(scene, models);
  const lights = createLights(scene);
  const telegraphs = createTelegraphs(scene);
  const creatures = createCreatureViews(scene);
  const views = new Map(); // by entity id
  const spare = {}; // views to use again, by type
  const point = new Vector3();
  const matrix = new Matrix4();
  const flip = new Matrix4();
  const euler = new Euler();
  let frame = 0;
  let now = 0;
  let smokeIn = 0;
  let smoking = false;

  function viewOf(id, type) {
    let view = views.get(id);
    if (view && view.type !== type) { // a new game counts its ids from the start again
      release(view);
      view = null;
    }
    if (!view) {
      const rig = spare[type]?.pop() ?? createRig(models[type]);
      rig.object.rotation.set(0, 0, 0, 'YXZ');
      rig.object.scale.setScalar(1);
      for (const node of Object.values(rig.nodes)) {
        node.position.set(0, 0, 0);
        node.rotation.set(0, 0, 0);
        node.scale.setScalar(1);
        node.visible = true;
      }
      for (const look of Object.values(rig.looks)) look.splice(0, 4, 0, 0, 1, 0);
      view = { type, rig, object: rig.object, nodes: rig.nodes, looks: rig.looks, yaw: 0, open: 0, shutter: 0, lean: 0, awake: 1, hitAt: -9, hitX: 0, hitY: 0, fresh: true, seen: 0 };
      views.set(id, view);
    }
    view.seen = frame;
    return view;
  }

  function release(view) {
    (spare[view.type] ??= []).push(view.rig);
  }

  /** World position of an attachment point; the joints must be up to date. */
  const locate = (view, joint, x, y, z) => point.set(x, y, z).applyMatrix4(view.nodes[joint].matrixWorld);

  function charge(view, part, level) {
    if (level <= 0.02) return;
    for (const [joint, x, y, z, size] of MUZZLES[view.type]?.[part] ?? []) {
      lights.orb(locate(view, joint, x, y, z), size * (0.5 + level * 0.5), CHARGE, level);
    }
  }

  function burn(view, power, time) {
    const strength = power * (0.9 + Math.sin(time * 50 + view.object.position.x) * 0.1);
    for (const [joint, x, y, z, radius, length] of JETS[view.type] ?? []) {
      flip.makeRotationY(Math.PI).setPosition(x, y, z);
      matrix.multiplyMatrices(view.nodes[joint].matrixWorld, flip);
      lights.flame(matrix, radius, radius * 0.2, length * strength, 1, FLAME);
    }
  }

  function smoke(enemy, part, alive, state, time) {
    const x = enemy.x + part.x;
    const y = enemy.y + part.y;
    const z = enemy.z + part.z;
    const sway = Math.sin(time * 23 + part.x) * 2.5;
    // Drags along with the machine and is left behind only slowly.
    const drift = -state.speed * 0.94;
    particles.spawn(LOOK.damage, x, y + 0.8, z, sway, 6, drift, alive ? 1 : 2);
    if (alive) return;
    particles.spawn(LOOK.smoke, x, y + 1.6, z, sway, 7, drift, 1.7);
    particles.spawn(LOOK.ember, x, y, z, -sway * 2, 9, drift, 1, 0.6);
  }

  function spray(enemy, state, count, size) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = 9 + Math.random() * 13;
      particles.spawn(PLUME, enemy.x + Math.sin(a) * 9, 0.4, enemy.z + Math.cos(a) * 8, Math.sin(a) * 6, up, -state.speed, size, 1.7);
      particles.spawn(JET, enemy.x + Math.sin(a) * 8, 0.4, enemy.z + Math.cos(a) * 7, Math.sin(a) * 9, up * 1.5, -state.speed, 3, 1.3);
    }
  }

  function updateMachine(view, enemy, dt, time) {
    const body = view.looks.body;
    body[1] = 0.75 * (1 - enemy.hp / enemy.maxHp);
    body[2] = view.awake;
    for (const part of enemy.parts) {
      const alive = part.hp > 0;
      const look = view.looks[part.name];
      look[0] = part.hitFlash > 0.06 ? 1 : 0;
      look[1] = alive ? 0.8 * (1 - part.hp / part.maxHp) : 1;
      // The socket of a lost part glows red for a moment, then only smoulders.
      if (!alive) look[2] = damp(Math.min(look[2], 3), 0.5, 0.7, dt);
      else look[2] = (0.35 + part.charge * 1.4) * view.awake;
      look[3] = enemy.mode === 'overheated' ? 0.35 + Math.sin(time * 9) * 0.2 : 0;
      if (view.nodes[part.name].visible && !alive) look[2] = 3;
      view.nodes[part.name].visible = alive;
      const wreck = view.nodes[`${part.name}Wreck`];
      if (wreck) wreck.visible = !alive;
    }
  }

  function updateView(view, enemy, state, dt, time) {
    const { object, looks, type } = view;
    object.position.set(enemy.x, enemy.y, enemy.z);
    if (enemy.parts) updateMachine(view, enemy, dt, time);
    else {
      looks.body[0] = enemy.hitFlash > 0.05 ? 1 : 0;
      looks.body[1] = 1 - enemy.hp / enemy.maxHp;
      looks.body[2] = 0.4 + enemy.telegraph * 1.6;
      // Small craft are drawn a little larger far out, where thin wings would be less than a pixel.
      if (enemy.type !== 'turret' && enemy.type !== 'skiff') object.scale.setScalar(1 + 0.4 * smoothstep(45, 130, state.player.z - enemy.z));
    }
    ANIMATIONS[type](view, enemy, state, dt, time);
    view.fresh = false;
    fleet.draw(type, view.rig);

    if (enemy.parts) {
      for (const part of enemy.parts) {
        const alive = part.hp > 0;
        charge(view, part.name, alive ? part.charge : 0);
        if (smoking && (!alive || part.hp < part.maxHp * 0.4) && part.name !== 'heart') smoke(enemy, part, alive, state, time);
      }
    } else {
      charge(view, 'body', enemy.telegraph);
      if (smoking && enemy.hp < enemy.maxHp * 0.55) particles.spawn(LOOK.damage, enemy.x, enemy.y + 0.6, enemy.z, 0, 3, enemy.vz * 0.8);
    }
    burn(view, type === 'interceptor' && enemy.telegraph >= 1 ? 2 : 1 + enemy.telegraph * 0.4, time);

    if (type === 'skiff') lights.wake(enemy.x, 0.25, enemy.z - 4.6, object.rotation.y, 11, 26);
    else if (enemy.shield > 0) {
      const bulge = enemy.shieldFlash > 0 ? 1.06 : 1;
      matrix.makeScale(bulge, bulge, bulge).premultiply(object.matrixWorld);
      lights.shield(matrix, view.hitX, view.hitY, time - view.hitAt, enemy.phase);
    } else if (type === 'warden') updateWarden(view, enemy, state, time);
  }

  function updateWarden(view, enemy, state, time) {
    const { mode, modeT } = enemy;
    const lit = enemy.parts[2].hp > 0 && mode !== 'dying' ? view.shutter * view.awake : 0;
    if (lit > 0.05) {
      // Search beams sweep round from the bull's eyes of the lens.
      for (let i = 0; i < 3; i++) {
        flip.makeRotationY((i / 3) * Math.PI * 2);
        matrix.multiplyMatrices(view.nodes.lens.matrixWorld, flip);
        lights.flame(matrix, 0.9, 7, 46 * lit, 0, SEARCH);
      }
    }
    if (mode === 'dying' && modeT < CORE_BLAST) {
      // Light breaks out of the cracks in all directions before the core goes.
      const strain = modeT / CORE_BLAST;
      for (let i = 0; i < 7; i++) {
        if (i / 7 > strain) break;
        flip.makeRotationFromEuler(euler.set(Math.sin(i * 7.1) * 1.1, i * 2.4 + time * 0.3, 0, 'YXZ'));
        matrix.multiplyMatrices(view.object.matrixWorld, flip);
        lights.flame(matrix, 0.5, 4.5, 34 * strain, 0, FLAME);
      }
    }
    if (!smoking) return;
    if (mode === 'rise') {
      spray(enemy, state, enemy.y < 6 ? 5 : 1, 4.5);
      // Water pours off it.
      if (enemy.y > -8) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2;
          particles.spawn(JET, enemy.x + Math.sin(a) * 7, enemy.y - 5, enemy.z + Math.cos(a) * 7, 0, 0, -state.speed, 5, 1.6);
          particles.spawn(PLUME, enemy.x + Math.sin(a) * 6, enemy.y - 6, enemy.z + Math.cos(a) * 6, 0, -6, -state.speed, 2, 1.3);
        }
      }
    } else if (mode === 'dying' && enemy.y < 9) spray(enemy, state, 7, 6);
  }

  /** On the first frame one of each is drawn under the sea, so that nothing has to be uploaded or compiled in a fight. */
  function rehearse(state) {
    for (const type of Object.keys(models)) {
      const view = viewOf(`rehearse-${type}`, type);
      view.object.position.set(state.player.x, -40, state.player.z - 60);
      view.object.scale.setScalar(0.01);
      fleet.draw(type, view.rig);
      lights.shield(view.object.matrixWorld, 0, 0, 9, 0);
      lights.flame(view.object.matrixWorld, 1, 1, 1, 0, SEARCH);
      lights.orb(view.object.position, 0.01, CHARGE, 1);
      lights.wake(0, -40, state.player.z - 60, 0, 1, 1);
    }
  }

  return {
    /** Load what lives in a stage; resolves when it can be drawn. @param {string} stage */
    prepare: (stage) => creatures.prepare(stage),
    setQuality: (level) => creatures.setQuality(level),
    update(state, dt, time) {
      frame += 1;
      smokeIn -= dt;
      smoking = smokeIn <= 0 && dt > 0;
      if (smoking) smokeIn = 0.07;
      fleet.begin(time);
      lights.begin(time);
      if (frame === 1) rehearse(state);
      creatures.update(state, dt, time);
      for (const enemy of state.enemies) if (!isCreature(enemy.type)) updateView(viewOf(enemy.id, enemy.type), enemy, state, dt, time);
      const next = state.gates.find((gate) => gate.state === 'open');
      for (const gate of state.gates) {
        const view = viewOf(gate.id, 'hoop');
        const status = gate === next ? 'next' : gate.state;
        view.object.position.set(gate.x, gate.y, gate.z);
        view.object.rotation.z = gate.state === 'passed' ? time * 6 : Math.sin(time * 0.6 + gate.index) * 0.25;
        view.object.scale.setScalar(gate === next ? 1 + Math.sin(time * 8) * 0.03 : 1);
        view.looks.body[2] = HOOP_POWER[status];
        fleet.draw('hoop', view.rig);
      }
      fleet.end();
      lights.end();
      for (const [id, view] of views) {
        if (view.seen === frame) continue;
        views.delete(id);
        release(view);
      }
      telegraphs.update(state, time);
      now = time;
    },
    onEvent(event) {
      creatures.onEvent(event);
      if (event.type !== 'shieldHit') return;
      const view = views.get(event.id);
      if (!view) return;
      // The pane ripples; the sparks are up to effects.js.
      view.hitAt = now;
      view.hitX = (Math.random() - 0.5) * 2.4;
      view.hitY = (Math.random() - 0.5) * 2.4;
    },
  };
}
