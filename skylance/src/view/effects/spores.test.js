import { Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { createSpores } from './spores.js';

const shot = (id, z) => ({ id, kind: 'laser', x: id % 3, y: 6, z, vx: 0, vy: 0, vz: -272 });

describe('the lanes that shots open in the spores', () => {
  it('stay with their shots, however many are in the air', () => {
    const scene = new Scene();
    const spores = createSpores(scene);
    spores.show(true);
    const { uCourse } = scene.children[0].material.uniforms;
    const player = { x: 0, y: 6, z: 0, vx: 0, vy: 0, rollT: 0, boosting: false };
    const shots = Array.from({ length: 14 }, (_, i) => shot(i + 1, -2 - i));
    const dt = 1 / 60;
    let ages = uCourse.value.map(() => 0);
    let restarts = 0;
    for (let frame = 0; frame < 30; frame++) {
      spores.update({ player, shots, speed: 42, status: 'playing' }, dt);
      const now = uCourse.value.map((course) => course.w);
      if (frame > 0) restarts += now.filter((age, i) => age <= ages[i]).length;
      ages = now;
      for (const s of shots) s.z += s.vz * dt;
      player.z -= 42 * dt;
    }
    expect(restarts).toBe(0);
    expect(Math.min(...ages)).toBeGreaterThan(0.4);
  });

  it('go to new shots once the old ones are gone', () => {
    const scene = new Scene();
    const spores = createSpores(scene);
    spores.show(true);
    const { uLane } = scene.children[0].material.uniforms;
    const player = { x: 0, y: 6, z: 0, vx: 0, vy: 0, rollT: 0, boosting: false };
    const fly = (shots) => spores.update({ player, shots, speed: 42, status: 'playing' }, 1 / 60);
    fly(Array.from({ length: 9 }, (_, i) => shot(i + 1, -2)));
    fly([]);
    fly([{ ...shot(50, -2), x: 9 }]);
    expect(uLane.value.some((lane) => lane.x === 9)).toBe(true);
  });
});
