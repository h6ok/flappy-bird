/** Owns the WebGL renderer, the scene graph and the per-frame view updates. */
import * as THREE from 'three';
import { createCameraRig } from './camera.js';
import { createEffects } from './effects.js';
import { createEnemyViews } from './enemies.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';
import { createPost } from './world/post.js';
import { LEVELS, createQuality } from './world/quality.js';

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
  const parts = [world, createShip(scene), createEnemyViews(scene), createEffects(scene), createCameraRig(camera)];
  const post = createPost(renderer, scene, camera);

  // Tools and tests need the same picture every time.
  const query = new URLSearchParams(location.search);
  const debug = query.has('debug');
  // `?debug&quality=4` starts at a cheaper level, for tests that only look at the interface.
  const quality = createQuality({ onChange: resize, start: debug ? Number(query.get('quality')) : 0 });
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  let lastFrame = null;

  function resize() {
    const level = LEVELS[quality.level];
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, level.pixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    post.setSize(width, height, pixelRatio);
    post.setBloom(level.bloom);
    world.setQuality(level);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  post.compile();
  if (debug) canvas.renderInfo = renderer.info;

  const point = new THREE.Vector3();
  return {
    onEvent(event) {
      for (const part of parts) part.onEvent(event);
    },
    render(state, dt, time) {
      const now = performance.now();
      if (!debug && lastFrame !== null) quality.sample((now - lastFrame) / 1000);
      lastFrame = now;
      for (const part of parts) part.update(state, dt, time);
      renderer.info.reset();
      post.render(world.look);
      // Reading a pixel waits for the frame. Without it a script that steps the
      // game quickly queues frames, and whatever draws next has to wait for them.
      if (debug) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    },
    /** World position to CSS pixels in the canvas; `visible` is false behind the camera. */
    project({ x, y, z }) {
      point.set(x, y, z).project(camera);
      return {
        x: (point.x * 0.5 + 0.5) * canvas.clientWidth,
        y: (0.5 - point.y * 0.5) * canvas.clientHeight,
        visible: point.z < 1,
      };
    },
  };
}
