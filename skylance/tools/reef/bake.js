/**
 * Bakes the scenery of the Sunken Reef into `skylance/assets/reef/world/scenery.bin`.
 * Run with `node skylance/tools/reef/bake.js`; the result is the same every time.
 */
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writePack } from '../pack.js';
import { CORALS, cover } from './corals.js';
import { growMaze } from './maze.js';
import { buildRuins } from './ruins.js';
import { WRECKS } from './wrecks.js';

/** One dial for how fine everything is: 1.3 costs 40 % fewer triangles than 1. */
const GRAIN = 1.3;

const models = {};
const add = (name, { near, far }) => {
  models[name] = { mesh: near };
  models[`${name}Far`] = { mesh: far };
};
for (const [name, [build, cell, coarser]] of Object.entries({ ...CORALS, ...WRECKS })) {
  add(name, cover(name, build(cell * GRAIN), build(cell * coarser * GRAIN * 1.2)));
}
for (const [name, versions] of Object.entries(buildRuins())) add(name, versions);
const path = process.argv[2] ?? fileURLToPath(new URL('../../assets/reef/world/scenery.bin', import.meta.url));
const head = writePack(path, models, { ridges: growMaze(256, 9) });
for (const [name, { count, indices }] of Object.entries(head)) if (count) console.log(name.padEnd(16), String(count).padStart(6), 'vertices', String(indices / 3).padStart(6), 'triangles');
console.log((statSync(path).size / 1e6).toFixed(2), 'MB');
