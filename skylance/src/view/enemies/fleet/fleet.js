/**
 * Draws every machine of one type in a single call. The joints of all machines
 * on screen are written to one small texture each frame; a vertex looks up the
 * joint it belongs to there, and with it how damaged that part is.
 */
import * as THREE from 'three';
import { TEXELS, WIDTH, createFleetMaterials } from './shaders.js';

const HEIGHT = 32;
const CAPACITY = 64; // machines of one type

/**
 * A posable copy of a model.
 * @param {import('../forge.js').Model} model
 * @returns {{ object: THREE.Object3D, nodes: Record<string, THREE.Object3D>, looks: Record<string, number[]> }}
 *   nodes rest at the identity; looks hold flash, damage, lamp power and heat per part
 */
export function createRig(model) {
  const object = new THREE.Object3D();
  const nodes = {};
  const looks = {};
  const joints = model.joints.map(({ name, parent, rest, part }) => {
    // The mount holds the joint in place, the node inside it is free to move.
    const mount = new THREE.Object3D();
    rest.decompose(mount.position, mount.quaternion, mount.scale);
    const node = new THREE.Object3D();
    mount.add(node);
    (parent ? nodes[parent] : object).add(mount);
    nodes[name] = node;
    looks[part] ??= [0, 0, 1, 0];
    return { node, look: looks[part], back: new THREE.Matrix4(), chain: [] };
  });
  object.updateMatrixWorld(true);
  for (const joint of joints) {
    joint.back.copy(joint.node.matrixWorld).invert();
    for (let n = joint.node; n; n = n.parent) joint.chain.push(n);
  }
  return { object, nodes, looks, joints };
}

export function createFleet(scene, models) {
  const data = new Float32Array(WIDTH * HEIGHT * 4);
  const poses = new THREE.DataTexture(data, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.FloatType);
  const { material, depth, uniforms } = createFleetMaterials(poses);
  const matrix = new THREE.Matrix4();
  let used = 0; // joints

  const batches = Object.fromEntries(Object.entries(models).map(([type, model]) => {
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(model.geometry.attributes)) geometry.setAttribute(name, attribute);
    const base = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('base', base);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return [type, { mesh, geometry, base }];
  }));

  return {
    begin(time) {
      used = 0;
      uniforms.uTime.value = time;
      for (const { geometry } of Object.values(batches)) geometry.instanceCount = 0;
    },
    /** Queue a machine for this frame, posed as its nodes are now. */
    draw(type, rig) {
      const { geometry, base } = batches[type];
      if (geometry.instanceCount >= CAPACITY || (used + rig.joints.length) * TEXELS > WIDTH * HEIGHT) return;
      rig.object.updateMatrixWorld(true);
      base.array[geometry.instanceCount++] = used;
      for (const { node, look, back, chain } of rig.joints) {
        const o = used++ * TEXELS * 4;
        let visible = true;
        for (const link of chain) visible &&= link.visible;
        const e = matrix.multiplyMatrices(node.matrixWorld, back).elements;
        for (let row = 0; row < 3; row++) {
          for (let column = 0; column < 3; column++) data[o + row * 4 + column] = visible ? e[column * 4 + row] : 0;
          data[o + row * 4 + 3] = e[12 + row];
        }
        for (let k = 0; k < 4; k++) data[o + 12 + k] = look[k];
      }
    },
    end() {
      poses.needsUpdate = true;
      for (const { mesh, geometry, base } of Object.values(batches)) {
        mesh.visible = geometry.instanceCount > 0;
        base.needsUpdate = mesh.visible;
      }
    },
  };
}
