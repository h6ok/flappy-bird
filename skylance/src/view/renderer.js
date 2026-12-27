/** Owns the WebGL renderer, the scene graph and the per-frame view updates. */
import * as THREE from 'three';
import { createCameraRig } from './camera.js';
import { createEffects } from './effects.js';
import { createEnemyViews } from './enemies.js';
import { MODELS } from './enemies/models/index.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';
import { createPost } from './world/post.js';
import { LEVELS, createQuality } from './world/quality.js';
import { createWarmUp } from './world/warmup.js';

/** Milliseconds of start-up work per frame, so that the menu answers meanwhile. */
const SETUP_BUDGET = 12;
/** The same while a stage loads: its briefing is on the screen, which needs less. */
const LOAD_BUDGET = 24;
/** What the start-up yields to have a frame painted; otherwise it goes on while there is time. */
const FRAME = 'frame';

/** Resolves with the next frame, or soon after when the page is hidden and has none. */
const nextFrame = () => new Promise((resolve) => {
  if (document.hidden) setTimeout(resolve, 30);
  else requestAnimationFrame(() => resolve());
});

export function createRenderer(canvas) {
  // The composer's target is multisampled; the canvas itself needs neither that nor depth.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.info.autoReset = false; // count all passes of a frame together
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1000);
  const world = createWorld(scene, renderer);
  // Craft and enemies shadow themselves and each other without having to ask.
  scene.addEventListener('childadded', ({ child }) => child.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial || mesh.material.transparent) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }));
  const rig = createCameraRig(camera);
  const parts = [world]; // the others join during the start-up
  const post = createPost(renderer, scene, camera);
  const warmUp = createWarmUp(scene);

  // Tools and tests need the same picture every time.
  const query = new URLSearchParams(location.search);
  const debug = query.has('debug');
  // Asking for shader errors makes the page wait for the GPU process; tests and tools still do.
  renderer.debug.checkShaderErrors = debug;
  // `?debug&quality=4` starts at a cheaper level, for tests that only look at the interface.
  const quality = createQuality({ onChange: resize, start: debug ? Number(query.get('quality')) : 0 });
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  let lastFrame = null;
  // What `project` needs; reading it from the page every time would force a layout.
  const size = { width: 1, height: 1 };

  function resize() {
    const level = LEVELS[quality.level];
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    Object.assign(size, { width, height });
    // `scale` lets the interface tests draw fewer pixels without moving anything on the page.
    const scale = (debug && Number(query.get('scale'))) || 1;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, level.pixelRatio) * scale;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    post.setSize(width, height, pixelRatio);
    post.setBloom(level.bloom);
    world.setQuality(level);
    world.setAspect(width / height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const compiled = () => renderer.info.programs.every((program) => program.isReady());

  /**
   * Start-up, one step per frame: the menu paints and answers at once, and the
   * coast fades in behind it as soon as its shaders are ready.
   */
  const setup = (function* prepare() {
    yield FRAME; // first of all, let the page paint
    parts.push(createShip(scene));
    yield;
    // Each is built once, on first use; asking here spreads the work.
    for (const model of Object.values(MODELS)) {
      model();
      yield;
    }
    parts.push(createEnemyViews(scene));
    yield;
    parts.push(createEffects(scene), rig);
    yield* world.prepare();
    yield;
    post.compile();
    // Browsers that compile in parallel say when they are done; the others just wait at the first draw.
    for (let frames = 0; frames < 240 && !compiled(); frames += 1) yield FRAME;
  })();
  let ready = false;
  let started = null; // tells whoever loads a stage that the start-up is over
  const start = new Promise((resolve) => { started = resolve; });
  const missed = []; // events from before the view was ready
  let settled = false; // still building models: frame times say nothing about rendering
  function prepare(state) {
    const all = debug || state.status !== 'title';
    const end = performance.now() + SETUP_BUDGET;
    let now;
    do {
      now = setup.next();
      ready = now.done;
    } while (!ready && (all || (now.value !== FRAME && performance.now() < end)));
    if (!ready) return;
    started();
    canvas.style.opacity = 1;
    for (const event of missed.splice(0)) for (const part of parts) part.onEvent(event, state);
    if (debug) world.work(Infinity);
  }
  if (!debug) Object.assign(canvas.style, { opacity: 0, transition: 'opacity 0.5s' });
  if (debug) canvas.renderInfo = renderer.info;

  let warmed = false; // what the first stage left hidden is being warmed up
  const draw = () => post.render(world.look);

  async function load(id, onProgress) {
    await start;
    if (world.has(id)) return;
    // Fetching is the first half of the bar, building the second.
    const { steps, object, finish } = await world.load(id, (share) => onProgress(share * 0.5));
    let end = performance.now() + LOAD_BUDGET;
    async function run(list, from, to) {
      for (let i = 0; i < list.length; i += 1) {
        list[i]();
        if (performance.now() < end) continue;
        onProgress(from + ((to - from) * (i + 1)) / list.length);
        await nextFrame();
        end = performance.now() + LOAD_BUDGET;
      }
    }
    await run(steps, 0.5, 0.9);
    post.compile(object);
    for (let frames = 0; frames < 240 && !compiled(); frames += 1) await nextFrame();
    await run(warmUp.steps(object, draw), 0.9, 1);
    finish();
  }
  const loading = new Map();
  let last = Promise.resolve();
  /**
   * Get a stage ready to start without a hitch; its look appears when the game
   * switches to it. Stages load one after the other, and only the one on show
   * and the one prepared last are kept.
   * @param {string} stageId @param {(share: number) => void} [onProgress] 0..1
   * @returns {Promise<void>} resolves at once if the stage is loaded; rejects if its files do not arrive
   */
  function prepareStage(stageId, onProgress = () => {}) {
    if (!world.knows(stageId)) return Promise.reject(new Error(`No look for stage "${stageId}"`));
    if (!loading.has(stageId)) {
      const listeners = new Set();
      const tell = (share) => { for (const listener of listeners) listener(share); };
      const done = last.then(() => load(stageId, tell)).finally(() => loading.delete(stageId));
      last = done.catch(() => {});
      loading.set(stageId, { done, listeners });
    }
    const { done, listeners } = loading.get(stageId);
    listeners.add(onProgress);
    return done.then(() => onProgress(1));
  }
  let gaveUp = null; // the stage that could not be loaded in passing
  /** Show the stage that is played even if nobody prepared it, for example the first one behind the title. */
  function follow({ stage: { id } }) {
    if (world.shows(id) || id === gaveUp || loading.has(id) || world.has(id) || !world.knows(id)) return;
    prepareStage(id).catch(() => { gaveUp = id; });
  }

  if (debug) canvas.prepareStage = prepareStage;
  const point = new THREE.Vector3();
  return {
    prepare: prepareStage,
    onEvent(event, state) {
      if (!ready) missed.push(event);
      else for (const part of parts) part.onEvent(event, state);
    },
    render(state, dt, time) {
      if (!ready) prepare(state);
      if (!ready) return;
      follow(state);
      const now = performance.now();
      if (!debug && settled && lastFrame !== null) quality.sample((now - lastFrame) / 1000);
      lastFrame = now;
      for (const part of parts) part.update(state, dt, time);
      renderer.info.reset();
      warmUp.during(draw, debug ? Infinity : 1);
      // Reading a pixel waits for the frame. Without it a script that steps the
      // game quickly queues frames, and whatever draws next has to wait for them.
      if (debug) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      settled = world.work(4);
      if (settled && !warmed) warmUp.start();
      warmed ||= settled;
    },
    /** Move only the camera, for scripts that need `project` but no picture. */
    follow(state, dt, time) {
      rig.update(state, dt, time);
      camera.updateMatrixWorld();
    },
    /** World position to CSS pixels in the canvas; `visible` is false behind the camera. */
    project({ x, y, z }) {
      point.set(x, y, z).project(camera);
      return {
        x: (point.x * 0.5 + 0.5) * size.width,
        y: (0.5 - point.y * 0.5) * size.height,
        visible: point.z < 1,
      };
    },
  };
}
