/** One posed creature for turntables; the game itself draws them through enemies.js. */
import { Group } from 'three';
import { loadCreature } from './load.js';
import { createBody, createSchool } from './school.js';

/** @param {{ gone?: number, scale?: number, looks?: Record<string, number[]>, pose?: Record<string, { move?: number[], turn?: number[] }> }} [options] */
export async function createShowpiece(kind, { gone = 0, scale = 1, looks = {}, pose = {} } = {}) {
  const group = new Group();
  const creature = await loadCreature(kind);
  const body = createBody(creature);
  body.gone = gone;
  body.seed = 0.3;
  body.scale = scale;
  for (const [part, look] of Object.entries(looks)) body.looks[part].splice(0, 4, ...look);
  for (const [name, { move = [0, 0, 0], turn = [0, 0, 0] }] of Object.entries(pose)) {
    body.bones[name].position.x += move[0];
    body.bones[name].position.y += move[1];
    body.bones[name].position.z += move[2];
    body.bones[name].rotation.fromArray(turn);
  }
  const school = createSchool(group, { [kind]: creature });
  school.begin(0);
  school.draw(kind, body);
  school.end();
  return group;
}
