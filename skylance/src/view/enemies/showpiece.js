/** A single posed machine for turntables; the game itself draws them through enemies.js. */
import { Group } from 'three';
import { createRig, createFleet } from './fleet/fleet.js';
import { MODELS } from './models/index.js';

/**
 * @param {string} type
 * @param {{ damage?: number, power?: number, down?: string[], pose?: Record<string, { move?: number[], turn?: number[] }> }} [options]
 *   `down` names the weak points that are wrecked
 */
export function createShowpiece(type, { damage = 0, power = 1, down = [], pose = {} } = {}) {
  const group = new Group();
  const model = MODELS[type]();
  const rig = createRig(model);
  const fleet = createFleet(group, { [type]: model });
  for (const [part, look] of Object.entries(rig.looks)) {
    look[1] = down.includes(part) ? 1 : damage;
    look[2] = power;
  }
  for (const [name, node] of Object.entries(rig.nodes)) {
    const part = name.replace('Wreck', '');
    if (name !== part) node.visible = down.includes(part);
    else if (down.includes(part) && rig.nodes[`${part}Wreck`]) node.visible = false;
    node.position.fromArray(pose[name]?.move ?? [0, 0, 0]);
    node.rotation.fromArray(pose[name]?.turn ?? [0, 0, 0]);
  }
  fleet.begin(0);
  fleet.draw(type, rig);
  fleet.end();
  return group;
}
