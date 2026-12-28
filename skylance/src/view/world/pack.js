/** Reads the models that `skylance/tools/pack.js` wrote. */
import * as THREE from 'three';

/**
 * @param {ArrayBuffer} buffer
 * @returns {{ names: string[], info: (name: string) => object, build: (name: string) => THREE.BufferGeometry }}
 */
export function openPack(buffer) {
  const bytes = new Uint8Array(buffer);
  const end = bytes.indexOf(10);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end)));
  const start = end + 1;
  return {
    names: Object.keys(head),
    info: (name) => head[name],
    /** Data that is no model. @returns {Uint8Array} a copy */
    raw: (name) => new Uint8Array(buffer.slice(start + head[name].raw, start + head[name].raw + head[name].length)),
    build(name) {
      const { count, min, span, place, shape, tint, life, index, indices, wide } = head[name];
      const packed = new Uint16Array(buffer, start + place, count * 3);
      const position = new Float32Array(count * 3);
      for (let i = 0; i < position.length; i += 1) position[i] = min[i % 3] + (packed[i] / 65535) * span[i % 3];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      // Copies, so that the file itself can be let go.
      geometry.setAttribute('shape', new THREE.BufferAttribute(new Int8Array(buffer.slice(start + shape, start + shape + count * 4)), 4, true));
      geometry.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(buffer.slice(start + tint, start + tint + count * 4)), 4, true));
      geometry.setAttribute('life', new THREE.BufferAttribute(new Uint8Array(buffer.slice(start + life, start + life + count * 4)), 4, true));
      const Index = wide ? Uint32Array : Uint16Array;
      geometry.setIndex(new THREE.BufferAttribute(new Index(buffer.slice(start + index, start + index + indices * Index.BYTES_PER_ELEMENT)), 1));
      return geometry;
    },
  };
}

/**
 * Fetch a file once and report how much has arrived.
 * @param {URL} url @param {(share: number) => void} onProgress
 * @param {number} [about] its size in bytes, for when a server announces only the compressed size; a wrong one costs memory, nothing else
 */
export async function fetchFile(url, onProgress = () => {}, about = 0) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname}: ${response.status}`);
  // GitHub Pages compresses: then the announced size is not that of the bytes that arrive here.
  const whole = response.headers.get('content-encoding') ? 0 : Number(response.headers.get('content-length'));
  const total = whole || about;
  if (!response.body) return response.arrayBuffer();
  let bytes = new Uint8Array(total || 1 << 16);
  let at = 0;
  const reader = response.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    const end = at + part.value.length;
    if (end > bytes.length) {
      const larger = new Uint8Array(Math.max(end, bytes.length * 1.5));
      larger.set(bytes.subarray(0, at));
      bytes = larger;
    }
    bytes.set(part.value, at);
    at = end;
    if (total) onProgress(Math.min(1, at / total));
  }
  if (at < whole) throw new Error(`${url.pathname}: ${at} of ${whole} bytes`);
  // With the right size given, the file is in memory only once.
  return at === bytes.length ? bytes.buffer : bytes.buffer.slice(0, at);
}
