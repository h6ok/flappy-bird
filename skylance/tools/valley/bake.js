/**
 * Bakes the scenery of Spore Valley into `skylance/assets/valley/world/scenery.bin`.
 * Run with `node skylance/tools/valley/bake.js`; the result is the same every time.
 */
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writePack } from '../pack.js';
import { GROWTH, LAMP, PERCH, TRUNKS } from './fungi.js';

const models = { lamp: { mesh: LAMP(1) }, perch: { mesh: PERCH(1) } };
for (const [name, [build, less]] of Object.entries({ ...GROWTH, ...TRUNKS })) {
  models[name] = { mesh: build(1) };
  models[`${name}Far`] = { mesh: build(less) };
}
const path = process.argv[2] ?? fileURLToPath(new URL('../../assets/valley/world/scenery.bin', import.meta.url));
const head = writePack(path, models);
for (const [name, { count, indices }] of Object.entries(head)) console.log(name.padEnd(16), String(count).padStart(6), 'vertices', String(indices / 3).padStart(6), 'triangles');
console.log((statSync(path).size / 1e6).toFixed(2), 'MB');
