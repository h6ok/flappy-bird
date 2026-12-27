/**
 * The living enemies. Their bodies are loaded with the stage they live in; the
 * rest of the game only sees `createCreatureViews`.
 */
import { loadCreature } from './load.js';
import { animateAnemone, animateJelly } from './drifters.js';
import { animateFinling } from './finling.js';
import { createBody, createSchool } from './school.js';
import { animateNeedle } from './needle.js';
import { createBreath } from './breath.js';
import { createShade } from './shade.js';
import { animateCrab, animateWrecker } from './shells.js';
import { animateUndertow } from './undertow.js';

/** Files, and what moves the bones; it returns the name of the file to draw. Those that swim off do not dissolve. */
const CREATURES = {
  finling: { files: ['finling', 'finlingFar'], animate: animateFinling },
  anemone: { files: ['anemone', 'anemoneFar'], animate: animateAnemone },
  jelly: { files: ['jelly', 'jellyFar'], animate: animateJelly },
  crab: { files: ['crab'], animate: animateCrab },
  needle: { files: ['needle'], animate: animateNeedle },
  wrecker: { files: ['wrecker'], animate: animateWrecker },
  omen: { files: ['undertow', 'undertowFar'], animate: animateUndertow, swimsOff: true },
  undertow: { files: ['undertow', 'undertowFar'], animate: animateUndertow, swimsOff: true },
};
const BY_STAGE = { reef: ['finling', 'anemone', 'jelly', 'crab', 'needle', 'wrecker', 'undertow'] };
/** Seconds a body takes to fray into light; the motes are up to effects/living.js. */
const FADE = 0.75;

export const isCreature = (type) => type in CREATURES;

export function createCreatureViews(scene) {
  const views = new Map(); // by entity id
  const fading = [];
  const spare = {};
  let school = null;
  let shade = null;
  let breath = null;
  let loaded = null;
  let loading = null;
  let rehearsed = false;
  let frame = 0;
  let lite = false;

  /** Load the creatures of a stage; resolves at once if it has none. */
  function prepare(stage) {
    const types = BY_STAGE[stage];
    if (!types) return Promise.resolve();
    loading ??= Promise.all(types.flatMap((type) => CREATURES[type].files).map(async (file) => [file, await loadCreature(file)]))
      .then((entries) => {
        loaded = Object.fromEntries(entries);
        school = createSchool(scene, loaded);
        shade = createShade(scene);
        breath = createBreath(scene);
      })
      .catch((error) => {
        loading = null; // may be tried again
        throw error;
      });
    return loading;
  }

  function viewOf({ id, type }) {
    let view = views.get(id);
    if (view && view.type !== type) { // a new game counts its ids from the start again
      release(view);
      view = null;
    }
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

  return {
    prepare,
    /** Without shadows (see LEVELS in world/quality.js) the device is slow: draw the coarser giants. */
    setQuality({ shadows }) {
      lite = !shadows;
    },
    get ready() { return Boolean(school); },
    update(state, dt, time) {
      if (!school) return; // only `prepare` loads them, so that no other stage pays for it
      frame += 1;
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
        view.lite = lite;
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
      shade.update(state, time);
      breath.update(state, dt, time);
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
      if (event.type !== 'enemyDown' || !isCreature(event.enemy) || CREATURES[event.enemy].swimsOff) return;
      const view = views.get(event.id);
      if (!view) return;
      views.delete(event.id);
      view.body.gone = 0.05;
      fading.push(view);
    },
  };
}
