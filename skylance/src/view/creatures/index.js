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
import { createCrowd } from './crowd.js';
import { createDust } from './dust.js';
import { createShade } from './shade.js';
import { animateCrab, animateWrecker } from './shells.js';
import { animateBorer, animatePod, animateSpinner } from './thicket.js';
import { animateMoth, animateVelvet } from './moths.js';
import { animateStag } from './stag.js';
import { animateEel, animateLantern, animateMantle, animateNimbus, animateRay, animateShrike } from './storm.js';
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
  moth: { files: ['moth', 'mothFar'], animate: animateMoth },
  borer: { files: ['borer'], animate: animateBorer },
  pod: { files: ['pod'], animate: animatePod },
  spinner: { files: ['spinner'], animate: animateSpinner },
  stag: { files: ['stag'], animate: animateStag },
  velvet: { files: ['velvet', 'velvetFar'], animate: animateVelvet, swimsOff: true },
  shrike: { files: ['shrike', 'shrikeFar'], animate: animateShrike },
  lantern: { files: ['lantern', 'lanternFar'], animate: animateLantern },
  ray: { files: ['ray'], animate: animateRay },
  eel: { files: ['eel'], animate: animateEel },
  mantle: { files: ['mantle'], animate: animateMantle },
  nimbus: { files: ['nimbus', 'nimbusFar'], animate: animateNimbus, swimsOff: true },
};
const BY_STAGE = {
  reef: ['finling', 'anemone', 'jelly', 'crab', 'needle', 'wrecker', 'undertow'],
  valley: ['moth', 'borer', 'pod', 'spinner', 'stag', 'velvet'],
  canopy: ['shrike', 'lantern', 'ray', 'eel', 'mantle', 'nimbus'],
};
/** What sleeps along the course and is only a picture. */
const CROWDS = { valley: createCrowd };
/** Seconds a body takes to fray into light; the motes are up to effects/living.js. */
const FADE = 0.75;

export const isCreature = (type) => type in CREATURES;

/** The creatures of one stage, ready to be drawn. */
function createCast(scene, stage, creatures) {
  return { creatures, crowd: CROWDS[stage]?.(scene), school: createSchool(scene, creatures), views: new Map(), fading: [], spare: {}, rehearsed: false };
}

/** The renderer keeps the stage on show and the one prepared last, and so do we. */
const KEPT = 2;

export function createCreatureViews(scene) {
  /** @type {Map<string, { done: Promise<void>, cast: ReturnType<typeof createCast> | null }>} by stage, the latest last */
  const stages = new Map();
  let playing = null; // id of the stage on show
  let now = null; // its cast, if it has one
  let shade = null;
  let breath = null;
  let dust = null;
  let frame = 0;
  let lite = false;

  function drop(stage) {
    const { cast } = stages.get(stage);
    cast?.school.dispose();
    cast?.crowd?.dispose();
    stages.delete(stage);
  }

  /** Load the creatures of a stage; resolves at once if it has none. */
  function prepare(stage) {
    const types = BY_STAGE[stage];
    if (!types) return Promise.resolve();
    if (stages.has(stage)) return stages.get(stage).done;
    const own = { done: null, cast: null };
    stages.set(stage, own);
    own.done = Promise.all(types.flatMap((type) => CREATURES[type].files).map(async (file) => [file, await loadCreature(file)]))
      .then((entries) => {
        for (const old of [...stages.keys()]) if (stages.size > KEPT && old !== stage && old !== playing) drop(old);
        own.cast = createCast(scene, stage, Object.fromEntries(entries));
        shade ??= createShade(scene);
        breath ??= createBreath(scene);
        dust ??= createDust(scene);
      })
      .catch((error) => {
        stages.delete(stage); // may be tried again
        throw error;
      });
    return own.done;
  }

  function viewOf({ id, type }) {
    let view = now.views.get(id);
    if (view && view.type !== type) { // a new game counts its ids from the start again
      release(view);
      view = null;
    }
    if (!view) {
      const body = now.spare[type]?.pop() ?? createBody(now.creatures[CREATURES[type].files[0]]);
      body.gone = 0;
      body.seed = (id * 0.618034) % 1;
      body.object.rotation.set(0, 0, 0, 'YXZ');
      for (const look of Object.values(body.looks)) look.splice(0, 4, 0, 0, 1, 0);
      view = { type, body, bones: body.bones, looks: body.looks, yaw: 0, fresh: true, seen: 0 };
      now.views.set(id, view);
    }
    view.seen = frame;
    return view;
  }

  function release(view) {
    (now.spare[view.type] ??= []).push(view.body);
  }

  return {
    prepare,
    /** Without shadows (see LEVELS in world/quality.js) the device is slow: draw the coarser giants. */
    setQuality({ shadows }) {
      lite = !shadows;
    },
    get ready() { return Boolean(now); },
    update(state, dt, time) {
      if (state.stage.id !== playing) {
        playing = state.stage.id;
        // Nobody of the stage before stays in the picture.
        now?.school.begin(time);
        now?.school.end();
        now?.crowd?.hide();
        now = null;
      }
      now ??= stages.get(playing)?.cast ?? null;
      if (!now) return; // only `prepare` loads them, so that no other stage pays for it
      const { school, creatures, views, fading } = now;
      frame += 1;
      school.begin(time);
      if (!now.rehearsed) {
        // Upload and compile everything before it is needed in a fight.
        now.rehearsed = true;
        for (const [file, creature] of Object.entries(creatures)) {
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
      dust.update(state, dt, time);
      now.crowd?.update(state, dt, time, lite);
      for (const [id, view] of views) {
        if (view.seen === frame) continue;
        views.delete(id);
        release(view);
      }
    },
    onEvent(event) {
      if (!now) return;
      const { views, fading } = now;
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
