/** Chase camera: trails the ship, banks with it and shakes on impacts. */
import { damp } from '../core/math.js';

export function createCameraRig(camera) {
  let shake = 0;
  let x = 0;
  let y = 8;
  return {
    update(state, dt, time) {
      const p = state.player;
      x = damp(x, p.x * 0.72, 6, dt);
      y = damp(y, p.y * 0.72 + 3.1, 6, dt);
      shake = damp(shake, 0, 5, dt);
      camera.position.set(
        x + Math.sin(time * 61) * shake,
        y + Math.sin(time * 73) * shake,
        p.z + 12,
      );
      camera.lookAt(p.x * 0.8, p.y * 0.8 + 1.4, p.z - 30);
      camera.rotateZ(-p.yaw * 0.12);
      const fov = p.boosting ? 74 : p.braking ? 54 : 62;
      camera.fov = damp(camera.fov, fov, 5, dt);
      camera.updateProjectionMatrix();
    },
    onEvent(event) {
      if (event.type === 'playerHit') shake = 0.6;
      else if (event.type === 'bomb' || event.type === 'playerDown') shake = 0.9;
    },
  };
}
