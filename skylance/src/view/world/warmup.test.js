import { BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { createWarmUp } from './warmup.js';

describe('warm-up', () => {
  const material = new MeshBasicMaterial();

  it('shows every hidden mesh once, empty, and puts it back', () => {
    const scene = new Scene();
    const plain = new Mesh(new BoxGeometry(), material);
    const copies = new InstancedMesh(new BoxGeometry(), material, 5);
    for (const mesh of [plain, copies]) mesh.visible = false;
    scene.add(plain, new Group().add(copies));
    const warmUp = createWarmUp(scene);
    warmUp.start();
    const seen = [];
    const draw = () => {
      if (plain.visible) seen.push(['plain', plain.geometry.drawRange.count]);
      if (copies.visible) seen.push(['copies', copies.count]);
    };
    for (let frame = 0; frame < 4; frame += 1) warmUp.during(draw);
    expect(seen).toEqual([['plain', 0], ['copies', 0]]);
    expect([plain.visible, copies.visible, copies.count, plain.geometry.drawRange.count]).toEqual([false, false, 5, Infinity]);
  });

  it('never touches a geometry that is on show', () => {
    const scene = new Scene();
    const shared = new BoxGeometry();
    const sample = new Mesh(shared, material);
    sample.visible = false;
    scene.add(sample);
    const warmUp = createWarmUp(scene);
    warmUp.start();
    scene.add(new Mesh(shared, material));
    warmUp.during(() => expect(shared.drawRange.count).toBe(Infinity));
  });
});
