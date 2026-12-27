/**
 * Draws all creatures of one kind in a single call. The bones of everybody on
 * screen go into one small texture each frame, where the skin looks them up.
 */
import * as THREE from 'three';
import { TEXELS, WIDTH, createSkinMaterials } from './skin.js';

const HEIGHT = 96;
const CAPACITY = 48; // creatures of one kind

/**
 * A posable copy of a creature. Bones rest unrotated; those without a parent
 * may be placed anywhere, the others turn about their own root.
 * @param {import('./load.js').Creature} creature
 */
export function createBody(creature) {
  const object = new THREE.Object3D();
  const bones = {};
  const looks = {};
  const list = creature.bones.map(({ name, parent, at, part }) => {
    const bone = new THREE.Object3D();
    const from = parent ? bones[parent].userData.at : [0, 0, 0];
    bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    bone.userData.at = at;
    bone.userData.home = bone.position.clone();
    (parent ? bones[parent] : object).add(bone);
    bones[name] = bone;
    looks[part] ??= [0, 0, 1, 0];
    return { bone, at, look: looks[part] };
  });
  return { object, bones, looks, list, gone: 0, seed: Math.random(), scale: 1 };
}

/** @param {Record<string, import('./load.js').Creature>} creatures */
export function createSchool(scene, creatures) {
  const data = new Float32Array(WIDTH * HEIGHT * 4);
  const poses = new THREE.DataTexture(data, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.FloatType);
  const { material, depth, uniforms } = createSkinMaterials(poses);
  let used = 0; // bones

  const batches = {};
  for (const [kind, creature] of Object.entries(creatures)) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(creature.geometry.index);
    for (const [name, attribute] of Object.entries(creature.geometry.attributes)) geometry.setAttribute(name, attribute);
    const being = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('being', being);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    batches[kind] = { mesh, geometry, being };
  }

  return {
    dispose() {
      for (const { mesh, geometry } of Object.values(batches)) {
        scene.remove(mesh);
        geometry.dispose();
      }
      material.dispose();
      depth.dispose();
      poses.dispose();
    },
    begin(time) {
      used = 0;
      uniforms.uTime.value = time;
      for (const kind in batches) batches[kind].geometry.instanceCount = 0;
    },
    draw(kind, body) {
      const { geometry, being } = batches[kind];
      const i = geometry.instanceCount;
      if (i >= CAPACITY || (used + body.list.length) * TEXELS > WIDTH * HEIGHT) return;
      body.object.updateMatrixWorld(true);
      being.setXYZW(i, used, body.gone, body.seed, body.scale);
      geometry.instanceCount = i + 1;
      for (const { bone, at, look } of body.list) {
        const o = used++ * TEXELS * 4;
        const e = bone.matrixWorld.elements;
        for (let row = 0; row < 3; row++) {
          const [a, b, c] = [e[row], e[4 + row], e[8 + row]];
          data[o + row * 4] = a;
          data[o + row * 4 + 1] = b;
          data[o + row * 4 + 2] = c;
          data[o + row * 4 + 3] = e[12 + row] - a * at[0] - b * at[1] - c * at[2];
        }
        for (let k = 0; k < 4; k++) data[o + 12 + k] = look[k];
      }
    },
    end() {
      poses.needsUpdate = true;
      for (const kind in batches) {
        const { mesh, geometry, being } = batches[kind];
        mesh.visible = geometry.instanceCount > 0;
        being.needsUpdate = mesh.visible;
      }
    },
  };
}
