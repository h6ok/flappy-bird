/** Attack warnings and light blades. */
import * as THREE from 'three';

const MAX_BARS = 160;
const MAX_FILLS = 8;
const DANGER = 0xff3322;
const SAFE = 0x3dffc0;
/** Flashes per second: always the same, and below the three that can trigger a seizure. */
const BLINK = 2.2;

/** Draws `state.warnings` and `state.beams` with a handful of instanced boxes. */
export function createTelegraphs(scene) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const instanced = (material, count) => {
    const mesh = new THREE.InstancedMesh(box, material, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(mesh);
    return mesh;
  };
  const bars = instanced(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false, fog: false, toneMapped: false }), MAX_BARS);
  const fills = instanced(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.07, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), MAX_FILLS);
  const blades = instanced(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.26, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), 6);
  const cores = instanced(new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), 40);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  const forward = new THREE.Vector3(0, 0, 1);

  function put(mesh, x, y, z, sx, sy, sz, hex, angle = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const i = mesh.count++;
    matrix.compose(position.set(x, y, z), rotation.setFromAxisAngle(forward, angle), scale.set(sx, sy, sz));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.setHex(hex));
  }

  /** Corner brackets that close in on the region. */
  function brackets(w, margin, hex, width = 0.28) {
    const hw = w.hw + margin;
    const hh = w.hh + margin;
    const length = Math.min(w.hw, w.hh, 5) * 0.7;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        put(bars, w.x + sx * (hw - length / 2), Math.max(0.6, w.y + sy * hh), w.z, length, width, width, hex);
        put(bars, w.x + sx * hw, Math.max(0.6 + length / 2, w.y + sy * (hh - length / 2)), w.z, width, length, width, hex);
      }
    }
  }

  /** Diagonal stripes that run across the danger zone. */
  function stripes(w, time, hex) {
    const step = 4;
    const offset = (time * 9) % step;
    const low = Math.max(0.8, w.y - w.hh);
    const high = Math.min(19, w.y + w.hh);
    const height = Math.min(high - low, 3.2);
    for (const y of [low + height / 2, high - height / 2]) {
      for (let x = Math.max(-26, w.x - w.hw) + offset; x < Math.min(26, w.x + w.hw); x += step) {
        put(bars, x, y, w.z, 0.3, height, 0.1, hex, -0.5);
      }
    }
  }

  return {
    update(state, time) {
      bars.count = fills.count = blades.count = cores.count = 0;
      for (const w of state.warnings) {
        const age = 1 - w.t / w.duration;
        const margin = Math.max(0, 1 - age * 4) * 6;
        const blink = Math.sin(w.t * BLINK * Math.PI * 2) > -0.4;
        if (w.kind === 'gap') {
          brackets(w, margin, SAFE, 0.36);
          put(fills, w.x, w.y, w.z, w.hw * 2, w.hh * 2, 0.1, SAFE);
        } else if (w.kind === 'dash') {
          if (blink) brackets(w, margin, DANGER);
          put(bars, w.x, w.y, w.z, 0.5, 0.5, 0.5, DANGER, time * 5);
        } else if (w.kind === 'beam' || w.kind === 'lane') {
          brackets(w, margin, DANGER, 0.4);
          if (blink) stripes(w, time, DANGER);
          put(fills, w.x, w.y, w.z, w.hw * 2, w.hh * 2, 0.1, DANGER);
        }
      }
      for (const b of state.beams) {
        if (b.living) continue; // see creatures/breath.js
        const flicker = 0.9 + Math.sin(time * 70) * 0.1;
        const length = b.z + 16 - b.from.z;
        const z = b.from.z + length / 2;
        put(blades, b.x, b.y, z, b.hw * 2 * flicker, b.hh * 2, length, 0xff5a1c);
        // Bright ribs that race towards the ship show where the blade cuts.
        const upright = b.kind === 'vertical';
        for (let i = 0; i < 9; i++) {
          const along = ((i / 9 + time * 1.4) % 1) * length;
          const width = 0.16 + 0.3 * (1 - along / length);
          put(cores, b.x, b.y, b.from.z + along, upright ? width : b.hw * 2, upright ? b.hh * 2 : width, 0.3, i % 3 ? 0xffc27a : 0xfff6dc);
        }
      }
      for (const mesh of [bars, fills, blades, cores]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
