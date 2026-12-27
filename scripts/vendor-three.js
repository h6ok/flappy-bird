/**
 * Copy the parts of three.js the game imports into skylance/vendor, so the page
 * also runs unbundled (see the import map in skylance/index.html).
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const three = join(root, 'node_modules/three');
const vendor = join(root, 'skylance/vendor');

const ADDONS = [
  'postprocessing/EffectComposer.js',
  'postprocessing/RenderPass.js',
  'postprocessing/ShaderPass.js',
  'postprocessing/UnrealBloomPass.js',
  'postprocessing/OutputPass.js',
  'utils/BufferGeometryUtils.js',
];

rmSync(vendor, { recursive: true, force: true });
const seen = new Set();

function copy(source, base, target) {
  if (seen.has(source)) return;
  seen.add(source);
  const destination = join(target, relative(base, source));
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
  const code = readFileSync(source, 'utf8');
  for (const [, path] of code.matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) {
    copy(join(dirname(source), path), base, target);
  }
}

copy(join(three, 'build/three.module.js'), join(three, 'build'), vendor);
for (const addon of ADDONS) {
  copy(join(three, 'examples/jsm', addon), join(three, 'examples/jsm'), join(vendor, 'addons'));
}
copyFileSync(join(three, 'LICENSE'), join(vendor, 'LICENSE'));
console.log(`Vendored ${seen.size} three.js files`);
