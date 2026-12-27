/**
 * The living enemies. Their bodies are loaded with the stage they live in; the
 * rest of the game only sees `createCreatureViews`.
 */
import { sharedPools } from '../effects/shared.js';
import { LOOK } from '../effects/styles.js';
import { loadCreature } from './load.js';
import { animateFinling } from './finling.js';
import { createBody, createSchool } from './school.js';

/** Files, and what moves the bones; it returns the name of the file to draw. */
const CREATURES = {
  finling: { files: ['finling', 'finlingFar'], animate: animateFinling },
};
const BY_STAGE = { reef: ['finling'] };
/** Seconds a body takes to fray into light. */
const FADE = 0.75;
/** What a creature leaves behind: motes that rise like bubbles, and a soft glow. */
const MOTE = { ...LOOK.mote, life: 1.1, size: [0.2, 0.04], hot: [0.5, 2.6, 2.7, 1], cold: [0.5, 0.5, 2, 0.2], drag: 2, gravity: -7, tail: 0.035 };
const HALO = { ...LOOK.glow, life: 0.6, size: [0.7, 1.3], hot: [0.25, 1.3, 1.5, 0.6], cold: [0.1, 0.3, 0.9, 0] };

export const isCreature = (type) => type in CREATURES;

export function createCreatureViews(scene) {
  const { particles } = sharedPools(scene);
  const views = new Map(); // by entity id
  const fading = [];
  const spare = {};
  let school = null;
  let loaded = null;
  let loading = null;
  let rehearsed = false;
  let frame = 0;
  let speed = 0;

  /** Load the creatures of a stage; resolves at once if it has none. */
  function prepare(stage) {
    const types = BY_STAGE[stage];
    if (!types) return Promise.resolve();
    loading ??= Promise.all(types.flatMap((type) => CREATURES[type].files).map(async (file) => [file, await loadCreature(file)]))
      .then((entries) => {
        loaded = Object.fromEntries(entries);
        school = createSchool(scene, loaded);
      })
      .catch((error) => {
        loading = null; // may be tried again
        throw error;
      });
    return loading;
  }

  function viewOf({ id, type }) {
    let view = views.get(id);
    if (!view) {
      const body = spare[type]?.pop() ?? createBody(loaded[CREATURES[type].files[0]]);
      body.gone = 0;
      body.seed = (id * 0.618034) % 1;
      body.object.rotation.set(0, 0, 0, 'YXZ');
      for (const look of Object.values(body.looks)) look.splice(0, 4, 0, 0, 1, 0);
      view = { type, body, bones: body.bones, looks: body.looks, yaw: 0, fresh: true, seen: 0 };
      views.set(id, view);
    }
    view.seen = frame;
    return view;
  }

  function release(view) {
    (spare[view.type] ??= []).push(view.body);
  }

  function motes(x, y, z, size, count, drift) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 2 - 1;
      const flat = Math.sqrt(1 - up * up);
      const [dx, dy, dz] = [Math.cos(a) * flat, up, Math.sin(a) * flat];
      const push = size * (1.5 + Math.random() * 5);
      particles.spawn(MOTE, x + dx * size * 0.5, y + dy * size * 0.4, z + dz * size * 0.5, dx * push, dy * push + 2, dz * push + drift, 0.5 + Math.random(), 0.6 + Math.random() * 0.7);
    }
  }

  return {
    prepare,
    get ready() { return Boolean(school); },
    update(state, dt, time) {
      if (!school) {
        // Without a loading screen (tests, tools) they come as soon as they can.
        if (state.enemies.some((e) => isCreature(e.type)) || BY_STAGE[state.stage.id]) prepare('reef').catch(() => {});
        return;
      }
      frame += 1;
      speed = state.speed;
      school.begin(time);
      if (!rehearsed) {
        // Upload and compile everything before it is needed in a fight.
        rehearsed = true;
        for (const [file, creature] of Object.entries(loaded)) {
          const body = createBody(creature);
          body.object.position.set(state.player.x, -40, state.player.z - 60);
          body.object.scale.setScalar(0.01);
          school.draw(file, body);
        }
      }
      for (const enemy of state.enemies) {
        if (!isCreature(enemy.type)) continue;
        const view = viewOf(enemy);
        view.looks.body[0] = enemy.hitFlash > 0.05 ? 1 : 0;
        view.file = CREATURES[enemy.type].animate(view, enemy, state, dt, time);
        view.fresh = false;
        school.draw(view.file, view.body);
      }
      for (let i = fading.length - 1; i >= 0; i--) {
        const view = fading[i];
        view.body.gone += dt / FADE;
        view.body.object.position.y += dt * 2.5;
        view.body.object.position.z -= state.speed * 0.75 * dt; // carried along for a moment
        if (view.body.gone >= 1) {
          release(view);
          fading.splice(i, 1);
        } else school.draw(view.file, view.body);
      }
      school.end();
      for (const [id, view] of views) {
        if (view.seen === frame) continue;
        views.delete(id);
        release(view);
      }
    },
    onEvent(event) {
      if (event.type === 'start') {
        for (const view of fading.splice(0)) release(view);
      }
      if (event.type !== 'enemyDown' || !isCreature(event.enemy)) return;
      const view = views.get(event.id);
      if (!view) return;
      views.delete(event.id);
      view.body.gone = 0.05;
      const { x, y, z, size } = event;
      motes(x, y, z, size, Math.round(8 + size * 6), -speed * 0.75);
      particles.spawn(HALO, x, y, z, 0, 0, -speed * 0.75, size * 2.4);
      fading.push(view);
    },
  };
}
