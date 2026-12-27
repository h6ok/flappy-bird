/** Owns the WebGL renderer, the scene graph and the per-frame view updates. */
import * as THREE from 'three';
import { createCameraRig } from './camera.js';
import { createEffects } from './effects.js';
import { createEnemyViews } from './enemies.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  const parts = [createWorld(scene), createShip(scene), createEnemyViews(scene), createEffects(scene), createCameraRig(camera)];

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const point = new THREE.Vector3();
  return {
    onEvent(event) {
      for (const part of parts) part.onEvent(event);
    },
    render(state, dt, time) {
      for (const part of parts) part.update(state, dt, time);
      renderer.render(scene, camera);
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
