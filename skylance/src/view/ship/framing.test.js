import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HALF_DROP, HALF_SPAN, aim, frame, frameTitle } from './framing.js';

function chaseCamera(aspect = 16 / 9, fov = 60) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.3, 1000);
  camera.position.set(0, 10, 10);
  camera.lookAt(0, 9, -40);
  return camera;
}
/** Where a point shows, -1..1 from edge to edge. */
function shown(camera, point) {
  camera.updateMatrixWorld();
  return point.clone().project(camera);
}
/** The point `x`, `y` metres beside the craft as the camera sees it. */
function beside(camera, craft, x, y) {
  camera.updateMatrixWorld();
  return camera.localToWorld(camera.worldToLocal(craft.clone()).add(new THREE.Vector3(x, y, 0)));
}

describe('aim', () => {
  it('turns the camera until a point shows where asked', () => {
    const camera = chaseCamera(1);
    aim(camera, new THREE.Vector3(3, 6, -5), 0.1, -0.2);
    const { x, y } = shown(camera, new THREE.Vector3(3, 6, -5));
    const edge = Math.tan(Math.PI / 6);
    expect(x * edge).toBeCloseTo(0.1, 1);
    expect(y * edge).toBeCloseTo(-0.2, 1);
  });

  it('leaves the camera alone for points beside or behind it', () => {
    const camera = chaseCamera();
    const before = camera.quaternion.clone();
    aim(camera, new THREE.Vector3(0, 10, 12), 0, 0);
    expect(camera.quaternion.equals(before)).toBe(true);
  });
});

describe('frame', () => {
  it('does nothing while the craft is well inside the picture', () => {
    const camera = chaseCamera();
    const before = camera.quaternion.clone();
    frame(camera, new THREE.Vector3(1, 8, 0));
    expect(camera.quaternion.angleTo(before)).toBeLessThan(1e-6);
  });

  it.each([[7, 8], [-7, 8], [0, 3], [6, 4], [-6, 4]])('brings both wing tips back into the picture from %d, %d', (x, y) => {
    const camera = chaseCamera();
    const craft = new THREE.Vector3(x, y, 0);
    frame(camera, craft);
    for (const side of [-HALF_SPAN, HALF_SPAN]) expect(Math.abs(shown(camera, beside(camera, craft, side, 0)).x)).toBeLessThan(1.03);
    expect(shown(camera, beside(camera, craft, 0, -HALF_DROP)).y).toBeGreaterThan(-1.03);
  });

  it('centres the craft on a picture narrower than its wings', () => {
    const camera = chaseCamera(0.3);
    const craft = new THREE.Vector3(4, 9, 0);
    frame(camera, craft);
    expect(Math.abs(shown(camera, craft).x)).toBeLessThan(0.4);
  });
});

describe('frameTitle', () => {
  const place = (width, height) => {
    const camera = chaseCamera(width / height, 46);
    const craft = new THREE.Vector3(0, 7, 0);
    frameTitle(camera, craft, width);
    return shown(camera, craft);
  };

  it('moves further right where the menu takes more of the width', () => {
    expect(place(1280, 720).x).toBeCloseTo(0.17, 1);
    expect(place(640, 360).x).toBeGreaterThan(0.22);
  });

  it('is centred above the menu on upright phones', () => {
    const { x, y } = place(390, 844);
    expect(x).toBeCloseTo(0, 1);
    expect(y).toBeGreaterThan(0.05);
  });
});
