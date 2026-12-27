/** Reads the creatures that `tools/creatures/bake.js` sculpted. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/** Every file by name; the literal URLs let the build find them. */
const FILES = {
  finling: () => new URL('../../../assets/reef/finling.bin', import.meta.url),
  finlingFar: () => new URL('../../../assets/reef/finlingFar.bin', import.meta.url),
  anemone: () => new URL('../../../assets/reef/anemone.bin', import.meta.url),
  anemoneFar: () => new URL('../../../assets/reef/anemoneFar.bin', import.meta.url),
  jelly: () => new URL('../../../assets/reef/jelly.bin', import.meta.url),
  jellyFar: () => new URL('../../../assets/reef/jellyFar.bin', import.meta.url),
  needle: () => new URL('../../../assets/reef/needle.bin', import.meta.url),
  crab: () => new URL('../../../assets/reef/crab.bin', import.meta.url),
  wrecker: () => new URL('../../../assets/reef/wrecker.bin', import.meta.url),
  undertow: () => new URL('../../../assets/reef/undertow.bin', import.meta.url),
  undertowFar: () => new URL('../../../assets/reef/undertowFar.bin', import.meta.url),
  moth: () => new URL('../../../assets/valley/moth.bin', import.meta.url),
  mothFar: () => new URL('../../../assets/valley/mothFar.bin', import.meta.url),
  borer: () => new URL('../../../assets/valley/borer.bin', import.meta.url),
  pod: () => new URL('../../../assets/valley/pod.bin', import.meta.url),
  spinner: () => new URL('../../../assets/valley/spinner.bin', import.meta.url),
  stag: () => new URL('../../../assets/valley/stag.bin', import.meta.url),
  velvet: () => new URL('../../../assets/valley/velvet.bin', import.meta.url),
  velvetFar: () => new URL('../../../assets/valley/velvetFar.bin', import.meta.url),
  shrike: () => new URL('../../../assets/canopy/shrike.bin', import.meta.url),
  shrikeFar: () => new URL('../../../assets/canopy/shrikeFar.bin', import.meta.url),
  lantern: () => new URL('../../../assets/canopy/lantern.bin', import.meta.url),
  lanternFar: () => new URL('../../../assets/canopy/lanternFar.bin', import.meta.url),
  ray: () => new URL('../../../assets/canopy/ray.bin', import.meta.url),
  eel: () => new URL('../../../assets/canopy/eel.bin', import.meta.url),
  mantle: () => new URL('../../../assets/canopy/mantle.bin', import.meta.url),
  nimbus: () => new URL('../../../assets/canopy/nimbus.bin', import.meta.url),
  nimbusFar: () => new URL('../../../assets/canopy/nimbusFar.bin', import.meta.url),
};

/**
 * @typedef {{ name: string, parent: string|null, at: number[], part: string }} Bone
 * @typedef {{ geometry: BufferGeometry, bones: Bone[] }} Creature
 */

/** @param {ArrayBuffer} buffer @returns {Creature} */
export function parseCreature(buffer) {
  const headEnd = 4 + new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headEnd - 4)));
  const { bones, min, max, wide } = head;
  let offset = headEnd;
  const read = (name, Type) => {
    const array = new Type(buffer, offset, head.arrays[name]);
    offset += Math.ceil(array.byteLength / 4) * 4;
    return array;
  };
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(read('index', wide ? Uint32Array : Uint16Array), 1));
  const packed = read('position', Uint16Array);
  const position = new Float32Array(packed.length);
  for (let i = 0; i < packed.length; i++) position[i] = min[i % 3] + (packed[i] / 65535) * (max[i % 3] - min[i % 3]);
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(read('normal', Int16Array), 3, true));
  geometry.setAttribute('uv', new BufferAttribute(read('uv', Uint16Array), 2, true));
  geometry.setAttribute('tint', new BufferAttribute(read('color', Uint8Array), 4, true));
  geometry.setAttribute('surface', new BufferAttribute(read('surface', Uint8Array), 4));
  geometry.setAttribute('joints', new BufferAttribute(read('joints', Uint8Array), 4));
  geometry.setAttribute('weights', new BufferAttribute(read('weights', Uint8Array), 4, true));
  geometry.boundingBox = null;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, bones, size: new Vector3().subVectors(geometry.boundingBox.max, geometry.boundingBox.min) };
}

/** @param {string} name @returns {Promise<Creature>} */
export async function loadCreature(name) {
  const response = await fetch(FILES[name]());
  if (!response.ok) throw new Error(`creature ${name}: HTTP ${response.status}`);
  return parseCreature(await response.arrayBuffer());
}
