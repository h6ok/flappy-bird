/** Owns the WebGL renderer, the scene graph and the per-frame view updates. */
import * as THREE from 'three';
import { createCameraRig } from './camera.js';
import { createEffects } from './effects.js';
import { createEnemyViews } from './enemies.js';
import { MODELS } from './enemies/models/index.js';
import { createShip } from './ship.js';
import { FRAME, createStartup } from './startup.js';
import { createWorld } from './world.js';
import { createPost } from './world/post.js';
import { LEVELS, createQuality } from './world/quality.js';
import { createWarmUp } from './world/warmup.js';

/** About how many pieces the start-up has; only the loading bar uses it. */
const ROUGH_STEPS = 60;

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

  /**
   * Start-up, one step per frame: the menu paints and answers at once, and the
   * coast fades in behind it as soon as its shaders are ready.
   */
  const startup = createStartup((function* prepare() {
    yield FRAME; // first of all, let the page paint
    parts.push(yield* createShip(scene));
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
    for (let frames = 0; frames < 240 && !renderer.info.programs.every((program) => program.isReady()); frames += 1) yield FRAME;
  })());
  let settled = false; // still building models: frame times say nothing about rendering
  const waiting = new Set(); // loads in progress: { resolve, onProgress }
  let drawn = false; // the first picture is on the screen, which costs as much as some of the building
  function dispatch(event) {
    for (const part of parts) part.onEvent(event);
  }
  function prepare(state) {
    const ready = startup.advance(debug || state.status !== 'title');
    for (const { onProgress } of waiting) onProgress(Math.min(0.95, startup.steps / ROUGH_STEPS));
    if (!ready) return;
    canvas.style.opacity = 1;
    startup.replay(dispatch);
    if (debug) world.work(Infinity);
  }
  if (!debug) Object.assign(canvas.style, { opacity: 0, transition: 'opacity 0.5s' });
  if (debug) canvas.renderInfo = renderer.info;

  const draw = () => post.render(world.look);
  const point = new THREE.Vector3();
  return {
    /**
     * Resolves when a stage can start without a hitch. There is one so far,
     * which the start-up builds. Starting earlier works, but the rest is then
     * built in one go. @param {string} stageId @param {(share: number) => void} [onProgress]
     */
    prepare(stageId, onProgress = () => {}) {
      if (drawn) return Promise.resolve();
      return new Promise((resolve) => { waiting.add({ resolve, onProgress }); });
    },
    onEvent(event) {
      if (startup.ready) dispatch(event);
      else startup.keep(event);
    },
    render(state, dt, time) {
      if (!startup.ready) prepare(state);
      if (!startup.ready) return;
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
      if (settled) warmUp.start();
      drawn = true;
      for (const { resolve } of waiting) resolve();
      waiting.clear();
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
