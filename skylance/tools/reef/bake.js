/**
 * Bakes the scenery of the Sunken Reef into `skylance/assets/reef/world/scenery.bin`.
 * Run with `node skylance/tools/reef/bake.js`; the result is the same every time.
 */
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writePack } from '../pack.js';
import { CORALS } from './corals.js';
import { WRECKS } from './wrecks.js';

/** One dial for how fine everything is: 1.2 costs a third fewer triangles than 1. */
const GRAIN = 1.2;

const models = {};
for (const [name, [build, cell, coarser]] of Object.entries({ ...CORALS, ...WRECKS })) {
  models[name] = { mesh: build(cell * GRAIN) };
  models[`${name}Far`] = { mesh: build(cell * coarser * GRAIN) };
}
const path = process.argv[2] ?? fileURLToPath(new URL('../../assets/reef/world/scenery.bin', import.meta.url));
const head = writePack(path, models);
for (const [name, { count, indices }] of Object.entries(head)) console.log(name.padEnd(16), String(count).padStart(6), 'vertices', String(indices / 3).padStart(6), 'triangles');
console.log((statSync(path).size / 1e6).toFixed(2), 'MB');
