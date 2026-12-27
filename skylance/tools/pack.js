/**
 * Writes models into one file: a line of JSON that says where everything is, then
 * the numbers. `src/view/world/pack.js` reads it. 18 bytes per vertex.
 */
import { writeFileSync } from 'node:fs';
import { fbm } from './sculpt.js';

/** Order vertices as the triangles use them, which is what graphics chips like. */
function tidy(mesh) {
  const order = new Int32Array(mesh.position.length / 3).fill(-1);
  const used = [];
  const index = mesh.index.map((i) => {
    if (order[i] < 0) order[i] = used.push(i) - 1;
    return order[i];
  });
  return { used, index };
}

/** @param {string} path @param {Record<string, { mesh: object, [key: string]: unknown }>} models anything besides `mesh` is kept as it is
 * @param {Record<string, Uint8Array>} [raw] other data */
export function writePack(path, models, raw = {}) {
  const chunks = [];
  let size = 0;
  const add = (array) => {
    const at = size;
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    chunks.push(bytes, Buffer.alloc(pad));
    size += bytes.length + pad;
    return at;
  };
  const head = {};
  for (const [name, { mesh, ...rest }] of Object.entries(models)) {
    const { used, index } = tidy(mesh);
    const count = used.length;
    const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (const i of used) {
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], mesh.position[i * 3 + c]);
        max[c] = Math.max(max[c], mesh.position[i * 3 + c]);
      }
    }
    const span = max.map((v, c) => v - min[c] || 1);
    const place = new Uint16Array(count * 3);
    const shape = new Int8Array(count * 4);
    const tint = new Uint8Array(count * 4);
    const life = new Uint8Array(count * 4);
    const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
    used.forEach((i, o) => {
      for (let c = 0; c < 3; c += 1) {
        place[o * 3 + c] = Math.round(((mesh.position[i * 3 + c] - min[c]) / span[c]) * 65535);
        shape[o * 4 + c] = Math.round(mesh.normal[i * 3 + c] * 127);
        tint[o * 4 + c] = byte(Math.sqrt(mesh.color[i * 3 + c]));
      }
      shape[o * 4 + 3] = Math.round(mesh.thin[i] * 127);
      tint[o * 4 + 3] = byte(mesh.shade[i]);
      life[o * 4] = byte(mesh.glow[i]);
      life[o * 4 + 1] = byte(mesh.sway[i]);
      life[o * 4 + 2] = byte(mesh.amber[i]);
      // Where one species ends and another begins, unless the model says so itself.
      const [x, y, z] = [mesh.position[i * 3], mesh.position[i * 3 + 1], mesh.position[i * 3 + 2]];
      life[o * 4 + 3] = byte(mesh.field ? mesh.field[i] : (fbm(x * 0.085 + 7, y * 0.085, z * 0.085) - 0.5) * 2.2 + 0.5);
    });
    head[name] = {
      ...rest, count, min: min.map((v) => +v.toFixed(3)), span: span.map((v) => +v.toFixed(3)),
      place: add(place), shape: add(shape), tint: add(tint), life: add(life),
      index: add(count < 65536 ? Uint16Array.from(index) : Uint32Array.from(index)), indices: index.length, wide: count >= 65536,
    };
  }
  for (const [name, bytes] of Object.entries(raw)) head[name] = { raw: add(bytes), length: bytes.length };
  let text = JSON.stringify(head);
  text += ' '.repeat((4 - ((Buffer.byteLength(text) + 1) % 4)) % 4);
  writeFileSync(path, Buffer.concat([Buffer.from(`${text}\n`), ...chunks]));
  return head;
}
