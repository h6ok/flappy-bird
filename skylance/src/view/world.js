/**
 * The world around the craft. What every stage shares is here: light, wind,
 * obstacles and items. How a place looks is up to `world/stages/<id>.js`.
 */
import * as THREE from 'three';
import { damp } from '../core/math.js';
import { STAGES } from '../sim/stage.js';
import { seeThrough } from './ship/see-through.js';
import { settings } from '../ui/settings.js';
import { createAtmosphere } from './world/atmosphere.js';
import { createItems } from './world/items.js';
import { createObstacles } from './world/obstacles.js';
import { createSolidMaterial } from './world/shaping.js';
import { FIRST, LOOKS } from './world/stages/index.js';
import { createStreaks } from './world/streaks.js';
import { createTile } from './world/tile.js';

/** Entities spawn 230 m ahead; they fade in over these distances from the camera. */
const APPEAR = [196, 238];

/** The obstacles a stage's script will bring. */
const obstaclesOf = (id) => (STAGES.find((stage) => stage.id === id)?.script ?? []).filter(({ kind }) => kind === 'obstacle');

/** Free everything a tree of objects holds on the GPU. @param {Set<THREE.Material>} shared materials that stay */
function disposeTree(root, shared) {
  root.traverse((object) => {
    object.geometry?.dispose();
    if (!shared.has(object.material)) object.material?.dispose();
    if (object.isInstancedMesh) object.dispose();
  });
}

export function createWorld(scene, renderer) {
  const atmosphere = createAtmosphere(scene);
  const { uniforms } = atmosphere;
  const { texture: tile, paint } = createTile(renderer);
  const materials = {
    obstacle: seeThrough(createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.62, metalness: 0.15 } })),
    item: createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.28, metalness: 0.55 } }),
  };
  const kept = new Set(Object.values(materials));
  const streaks = createStreaks(atmosphere);
  const items = createItems(scene, materials);
  const obstacles = createObstacles(scene, materials);
  scene.add(streaks.object);

  // Hidden, but part of the scene: compiled with everything else at start-up.
  // Each is hidden by itself, which lets the warm-up take them one at a time.
  const samples = new THREE.Group();
  function sample(object, parent) {
    object.traverse((part) => {
      part.visible = !(part.isMesh || part.isPoints || part.isLine || part.isSprite);
      part.autoUpdate = false; // or a model with a light version would show itself again
    });
    parent.add(object);
  }
  for (const object of items.samples) sample(object, samples);
  scene.add(samples);
  /** Work that is done once, whichever stage comes first. */
  const shared = items.steps.map((build) => () => sample(build(), samples));

  let narrow = 0;
  let detail = 'full';

  /** Build the outline of a stage; the heavy work is in its `essential` and `chores`. */
  function assemble(id, createStage) {
    const look = createStage({ renderer, atmosphere, tile });
    const stock = obstacles.stock(obstaclesOf(id), look.obstacles);
    const own = new THREE.Group();
    for (const object of stock.samples) sample(object, own);
    look.object.add(own);
    look.object.visible = false;
    look.setNarrow(narrow);
    look.setDetail(detail);
    scene.add(look.object);
    return { id, look, stock, essential: [...look.essential], chores: [...look.later, ...stock.steps.map((build) => () => sample(build(), own))] };
  }
  function drop({ look, stock }) {
    scene.remove(look.object);
    disposeTree(look.object, kept);
    look.dispose();
    stock.dispose();
  }

  let shown = null;
  /** Complete and compiled, waiting for the game to switch to it. */
  let waiting = null;
  function show(stage) {
    const before = shown;
    shown = stage;
    stage.look.object.visible = true;
    atmosphere.flash(0);
    atmosphere.wear(stage.look.palette, stage.look.environments);
    obstacles.use(stage.stock);
    if (before) drop(before);
  }
  show(assemble(FIRST.id, FIRST.createStage));
  atmosphere.setMood(0);

  const look = { mood: 0, blur: 0 };
  let lastTime = null;
  let rush = 0;

  return {
    /** Start-up in pieces, so the page can paint and answer in between. */
    * prepare() {
      paint();
      while (shown.essential.length) {
        yield;
        shown.essential.shift()();
      }
    },
    /** Do some of the remaining model building. @param {number} budget milliseconds @returns {boolean} whether all is done */
    work(budget) {
      const end = performance.now() + budget;
      for (const list of [shown.chores, shared]) while (list.length && performance.now() < end) list.shift()();
      return !shown.chores.length && !shared.length;
    },
    /** Whether there is a look for this stage at all. */
    knows: (id) => id in LOOKS,
    /**
     * Whether a stage can start. The one on show can, even if models further along
     * the way are still missing: `work` builds them in time.
     */
    has: (id) => shown.id === id || waiting?.id === id,
    /**
     * Load a stage next to the one on show. Rejects if a file does not arrive.
     * @returns {Promise<() => { steps: (() => void)[], object: THREE.Object3D, finish: () => void, cancel: () => void }>}
     *   builds it: do all steps, then call `finish`, and the stage appears by itself when the game
     *   switches to it; `cancel` drops it if a step fails
     */
    async load(id, onProgress) {
      const { createStage, assets } = await LOOKS[id](onProgress);
      return () => {
        const stage = assemble(id, (kit) => createStage(kit, assets));
        return {
          steps: [...stage.essential.splice(0), ...stage.chores.splice(0), ...shared.map(() => () => shared.shift()?.())],
          object: stage.look.object,
          finish() {
            if (waiting) drop(waiting);
            waiting = stage;
          },
          cancel: () => drop(stage),
        };
      };
    },
    /** What the finishing pass needs to know. */
    look,
    /** @param {object} state game state @param {number} _dt @param {number} time seconds */
    update(state, _dt, time) {
      if (waiting?.id === state.stage.id && shown.id !== waiting.id) {
        show(waiting);
        waiting = null;
      }
      // Real elapsed time, so skipping ahead in debug mode settles the mood too.
      const elapsed = lastTime === null ? 0 : Math.max(0, time - lastTime);
      lastTime = time;
      const { z } = state.player;
      const title = state.status === 'title';
      const calm = settings.reducedMotion;
      rush = damp(rush, state.status === 'playing' && state.player.boosting ? 1 : 0, 5, elapsed);

      uniforms.uTime.value = time;
      uniforms.uTravel.value = -z;
      uniforms.uBehind.value = title ? 410 : 0;
      const mood = shown.look.update(state, { time, elapsed, calm, title });
      atmosphere.follow(z);
      streaks.update(state.speed, rush, calm, uniforms.uMood.value);
      obstacles.update(state);
      items.update(state, time);
      look.mood = mood;
      look.blur = calm ? 0 : rush;
    },
    onEvent(event, state) {
      shown.look.onEvent?.(event, state);
    },
    /** @param {number} aspect width divided by height */
    setAspect(aspect) {
      narrow = THREE.MathUtils.clamp((1.25 - aspect) / 0.75, 0, 1);
      for (const stage of [shown, waiting]) stage?.look.setNarrow(narrow);
    },
    /** @param {{ shadows: boolean, sea: 'full' | 'lite' }} level see LEVELS in quality.js */
    setQuality({ shadows, sea }) {
      atmosphere.setShadows(renderer, shadows);
      detail = sea;
      for (const stage of [shown, waiting]) stage?.look.setDetail(sea);
    },
  };
}
