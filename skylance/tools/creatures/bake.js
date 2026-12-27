/**
 * Sculpt the creatures and write them to skylance/assets/<stage>/<name>.bin.
 * Usage: node skylance/tools/creatures/bake.js [name …] [--out=dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Name of the file: stage, sculptor and how fine it is. */
const CREATURES = {
  finling: ['reef', 'finling', 0.85],
  finlingFar: ['reef', 'finling', 0.42],
  anemone: ['reef', 'anemone', 1],
  anemoneFar: ['reef', 'anemone', 0.45],
  jelly: ['reef', 'jelly', 1],
  jellyFar: ['reef', 'jelly', 0.4],
  needle: ['reef', 'needle', 1],
  crab: ['reef', 'crab', 0.85],
  wrecker: ['reef', 'wrecker', 1],
  undertow: ['reef', 'undertow', 1],
  undertowFar: ['reef', 'undertow', 0.5],
  moth: ['valley', 'moth', 1],
  mothFar: ['valley', 'moth', 0.5],
  borer: ['valley', 'borer', 1],
  pod: ['valley', 'pod', 1],
  spinner: ['valley', 'spinner', 1],
  stag: ['valley', 'stag', 1],
  velvet: ['valley', 'velvet', 1],
  velvetFar: ['valley', 'velvet', 0.5],
  shrike: ['canopy', 'shrike', 1],
  shrikeFar: ['canopy', 'shrike', 0.5],
  lantern: ['canopy', 'lantern', 1],
  lanternFar: ['canopy', 'lantern', 0.45],
  ray: ['canopy', 'ray', 1],
  eel: ['canopy', 'eel', 1],
  mantle: ['canopy', 'mantle', 1],
  nimbus: ['canopy', 'nimbus', 1],
  nimbusFar: ['canopy', 'nimbus', 0.55],
};

const names = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const out = process.argv.find((arg) => arg.startsWith('--out='))?.slice(6);
for (const [name, [stage, sculptor, fine]] of Object.entries(CREATURES)) {
  if (names.length && !names.includes(name)) continue;
  const started = performance.now();
  const { default: sculpt } = await import(`./${sculptor}.js`);
  const { bytes, head } = sculpt(fine).pack();
  const dir = out ?? fileURLToPath(new URL(`../../assets/${stage}/`, import.meta.url));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.bin`), bytes);
  console.log(`${name}: ${head.vertices} vertices, ${head.triangles} triangles, ${head.bones.length} bones, ${(bytes.length / 1024).toFixed(0)} kB, ${((performance.now() - started) / 1000).toFixed(1)} s`);
}
