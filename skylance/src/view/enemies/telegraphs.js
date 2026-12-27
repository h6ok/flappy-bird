/** Attack warnings, light blades and the optional hoops. */
import * as THREE from 'three';
import { GLOW, INK, block, glow, hull, lazy, sculpt, slab } from './kit.js';
import { createEntityPool } from '../entities.js';

const MAX_BARS = 160;
const MAX_FILLS = 8;
const DANGER = 0xff3322;
const SAFE = 0x3dffc0;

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
  const fills = instanced(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.13, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), MAX_FILLS);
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
        const blink = Math.sin(time * (10 + age * 24)) > -0.4;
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

const hoopGeometry = lazy(() => {
  const frame = sculpt();
  const light = sculpt({ shade: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rot = [0, 0, a];
    const at = [-Math.sin(a) * 5, Math.cos(a) * 5, 0];
    frame.add(block(4.6, 0.85, 1.3), INK.steel, { at, rot });
    frame.add(slab([[-0.7, 0], [0.7, 0], [0.35, 1], [-0.35, 1]], 0.8, 0.1), INK.copper, { at: [-Math.sin(a) * 5.3, Math.cos(a) * 5.3, 0], rot });
    light.add(block(3.8, 0.34, 1.5, 0.06), GLOW.white, { at: [-Math.sin(a) * 4.55, Math.cos(a) * 4.55, 0], rot });
  }
  return { frame: frame.done(), light: light.done() };
});

/** Hoops of `state.gates`; the next one to thread glows brightest. */
export function createGates(scene) {
  const tints = {
    open: new THREE.MeshBasicMaterial({ color: 0x2aa89c }),
    next: new THREE.MeshBasicMaterial({ color: new THREE.Color(SAFE).multiplyScalar(2.2) }),
    passed: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8fff8).multiplyScalar(1.6) }),
    missed: new THREE.MeshBasicMaterial({ color: 0x4a5560 }),
  };
  return createEntityPool(scene, {
    create() {
      const { frame, light } = hoopGeometry();
      const group = new THREE.Group();
      const lights = glow(light);
      group.add(hull(frame), lights);
      group.userData.lights = lights;
      return group;
    },
    update(view, gate, nextId, time) {
      const next = gate.id === nextId;
      view.userData.lights.material = tints[gate.state === 'open' && next ? 'next' : gate.state];
      view.rotation.z = gate.state === 'passed' ? time * 6 : Math.sin(time * 0.6 + gate.index) * 0.25;
      view.scale.setScalar(next ? 1 + Math.sin(time * 8) * 0.03 : 1);
    },
  });
}
