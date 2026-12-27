/**
 * Everything about the machines that is made of light: charges at the muzzles,
 * exhaust flames, search beams, energy shields, and the foam of the skiffs.
 * Four instanced draw calls, filled anew each frame.
 */
import * as THREE from 'three';

/** An instanced mesh with one vec4 or vec3 per copy for each of `fields`. */
function batch(scene, shape, material, fields, capacity, order) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  const attributes = Object.entries(fields).map(([name, size]) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = order;
  geometry.instanceCount = 0;
  scene.add(mesh);
  return {
    begin() { geometry.instanceCount = 0; },
    /** One array or vector per field, in order. */
    put(...values) {
      if (geometry.instanceCount >= capacity) return;
      const i = geometry.instanceCount++;
      attributes.forEach((attribute, k) => {
        const value = values[k];
        if (value.toArray) value.toArray(attribute.array, i * attribute.itemSize);
        else for (let n = 0; n < attribute.itemSize; n++) attribute.array[i * attribute.itemSize + n] = value[n];
      });
    },
    end() {
      mesh.visible = geometry.instanceCount > 0;
      if (mesh.visible) for (const attribute of attributes) attribute.needsUpdate = true;
    },
  };
}

const glowing = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FINISH = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export function createLights(scene) {
  const time = { value: 0 };

  /** Orb with a hot core, a closing ring and thin rays; faces the camera. */
  const orbs = batch(scene, new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...glowing,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 place; // centre, radius
      attribute vec4 state; // rgb, level
      varying vec2 vUv;
      varying vec4 vState;
      void main() {
        vUv = position.xy;
        vState = state;
        vec4 mv = viewMatrix * vec4(place.xyz, 1.0);
        mv.xyz += vec3(position.xy * place.w * 2.6, place.w * 0.6);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec4 vState;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float level = vState.w;
        float a = atan(vUv.y, vUv.x);
        float core = smoothstep(0.34 * level + 0.02, 0.0, r) * 1.6;
        float halo = pow(1.0 - r, 3.0) * level * 0.7;
        // Sparks are drawn in from a ring that closes as the shot gets ready.
        float reach = mix(0.95, 0.3, level);
        float ring = smoothstep(0.05, 0.0, abs(r - reach)) * level;
        float rays = pow(max(0.0, sin(a * 5.0 + uTime * 9.0) * sin(a * 3.0 - uTime * 5.0)), 6.0) * pow(1.0 - r, 1.5) * level;
        vec3 light = vState.rgb * (halo + ring * 0.6 + rays) + (vState.rgb * 0.5 + 0.8) * core * level;
        gl_FragColor = vec4(light * (0.9 + 0.1 * sin(uTime * 47.0)), 1.0);
        ${FINISH}
      }`,
  }), { place: 4, state: 4 }, 96, 6);

  /** Cone of light from z 0 to 1: exhausts and search beams. */
  const tube = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const flames = batch(scene, tube, new THREE.ShaderMaterial({
    ...glowing,
    side: THREE.DoubleSide,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 row0;
      attribute vec4 row1;
      attribute vec4 row2;
      attribute vec4 shape; // radii at both ends, length, raggedness
      attribute vec3 tint;
      varying vec3 vTint;
      varying float vAlong;
      varying float vRagged;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vAlong = position.z;
        vTint = tint;
        vRagged = shape.w;
        vec4 p = vec4(position.xy * mix(shape.x, shape.y, position.z), position.z * shape.z, 1.0);
        vec3 n = vec3(dot(row0.xyz, normal), dot(row1.xyz, normal), dot(row2.xyz, normal));
        vec4 mv = viewMatrix * vec4(dot(row0, p), dot(row1, p), dot(row2, p), 1.0);
        vNormalView = mat3(viewMatrix) * n;
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vTint;
      varying float vAlong;
      varying float vRagged;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        float body = abs(dot(normalize(vNormalView), normalize(vView)));
        float fade = pow(1.0 - vAlong, mix(1.4, 2.2, vRagged));
        float shocks = 1.0 + vRagged * 0.6 * sin(vAlong * 22.0 - uTime * 60.0) * (1.0 - vAlong);
        float glow = pow(body, 1.6) * fade * shocks;
        gl_FragColor = vec4(vTint * glow + vec3(0.9, 0.6, 0.6) * vRagged * pow(body, 5.0) * pow(1.0 - vAlong, 6.0), 1.0);
        ${FINISH}
      }`,
  }), { row0: 4, row1: 4, row2: 4, shape: 4, tint: 3 }, 64, 5);

  /** Bowed pane of hexagonal cells that ripples where it is hit. */
  const bow = new THREE.SphereGeometry(4.3, 28, 10, 0, Math.PI * 2, 0, 0.76).rotateX(Math.PI / 2);
  const shields = batch(scene, bow, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 row0;
      attribute vec4 row1;
      attribute vec4 row2;
      attribute vec4 state; // hit x, hit y, seconds since, phase
      varying vec3 vLocal;
      varying vec4 vState;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vLocal = position;
        vState = state;
        vec4 p = vec4(position, 1.0);
        vec3 n = vec3(dot(row0.xyz, normal), dot(row1.xyz, normal), dot(row2.xyz, normal));
        vec4 mv = viewMatrix * vec4(dot(row0, p), dot(row1, p), dot(row2, p), 1.0);
        vNormalView = mat3(viewMatrix) * n;
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vLocal;
      varying vec4 vState;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vec2 p = vLocal.xy * 1.35;
        const vec2 s = vec2(1.0, 1.7320508);
        vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
        vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
        bool first = dot(h.xy, h.xy) < dot(h.zw, h.zw);
        vec2 q = abs(first ? h.xy : h.zw);
        vec2 cell = first ? c.xy : c.zw + 0.5;
        float gap = 0.5 - max(dot(q, s * 0.5), q.x);
        float line = 1.0 - smoothstep(0.03, 0.09, gap);
        float r = length(vLocal.xy) / 2.96;
        float rim = smoothstep(0.86, 0.95, r);
        float glance = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vView))), 2.0);
        float shimmer = 0.5 + 0.5 * sin(uTime * 3.0 + vState.w + dot(cell, vec2(2.1, 3.7)));
        float scan = pow(0.5 + 0.5 * sin(vLocal.y * 2.2 - uTime * 4.0 + vState.w), 12.0);
        // Rings run outwards from the last hit and light up whole cells.
        float away = distance(cell * s / 1.35, vState.xy);
        float wave = exp(-abs(away - vState.z * 9.0) * 1.6) * exp(-vState.z * 3.5);
        float body = 0.12 + 0.1 * shimmer + 0.3 * glance;
        vec3 light = vec3(1.0, 0.02, 0.26) * (body + line * 0.75 + scan * 0.35);
        light += vec3(1.5, 0.03, 0.46) * rim;
        // Struck cells turn a deep magenta rather than white, which would be lost
        // against the bright sky; the star at the point of impact is all that is hot.
        light += (vec3(1.5, 0.0, 0.42) + vec3(1.4, 0.5, 0.9) * line) * min(wave * 1.6, 1.0);
        vec2 off = vLocal.xy - vState.xy;
        float sinceHit = vState.z;
        float points = pow(abs(cos(atan(off.y, off.x) * 3.5 + vState.w)), 10.0);
        float star = smoothstep(0.35 + 1.5 * points, 0.0, length(off)) * exp(-sinceHit * 7.0);
        light += vec3(3.4, 1.7, 2.4) * star;
        float cover = clamp(0.34 + 0.14 * shimmer + 0.35 * line + rim + wave * 0.9 + star, 0.0, 0.92);
        gl_FragColor = vec4(light, cover);
        ${FINISH}
      }`,
  }), { row0: 4, row1: 4, row2: 4, state: 4 }, 12, 4);

  /** Wakes spreading behind a hull, two arms and a froth in the middle. */
  const wake = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const wakes = batch(scene, wake, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 place; // bow, heading
      attribute vec2 size;
      varying vec2 vUv;
      void main() {
        vUv = vec2(position.x * 2.0, position.z);
        vec2 p = vec2(position.x * size.x, position.z * size.y);
        float c = cos(place.w), s = sin(place.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(place.x + p.x * c + p.y * s, place.y, place.z - p.x * s + p.y * c, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float spread = 0.16 + vUv.y * 0.8;
        float arm = smoothstep(0.16, 0.0, abs(abs(vUv.x) - spread));
        float churn = smoothstep(0.3, 0.0, abs(vUv.x)) * smoothstep(0.12, 0.25, vUv.y);
        vec2 q = vec2(vUv.x * 9.0, vUv.y * 16.0 - uTime * 9.0);
        float froth = 0.55 + 0.25 * sin(q.x * 2.3 + sin(q.y)) + 0.25 * sin(q.y * 1.7 + q.x * 1.3);
        float a = (arm * 0.9 + churn) * froth * pow(1.0 - vUv.y, 1.4);
        gl_FragColor = vec4(vec3(0.82, 0.9, 0.94), clamp(a, 0.0, 0.85));
        ${FINISH}
      }`,
  }), { place: 4, size: 2 }, 16, 2);

  const all = [orbs, flames, shields, wakes];
  const [row0, row1, row2] = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  const rows = ({ elements: e }) => {
    row0.set(e[0], e[4], e[8], e[12]);
    row1.set(e[1], e[5], e[9], e[13]);
    row2.set(e[2], e[6], e[10], e[14]);
  };
  const four = [0, 0, 0, 0];
  const state = [0, 0, 0, 0];
  const two = [0, 0];

  return {
    begin(now) {
      time.value = now % 1000;
      for (const b of all) b.begin();
    },
    end() {
      for (const b of all) b.end();
    },
    /** @param {number} level 0..1 */
    orb({ x, y, z }, radius, [r, g, b], level) {
      four[0] = x; four[1] = y; four[2] = z; four[3] = radius;
      state[0] = r; state[1] = g; state[2] = b; state[3] = level;
      orbs.put(four, state);
    },
    /** Along +z of `matrix`. */
    flame(matrix, from, to, length, ragged, tint) {
      rows(matrix);
      four[0] = from; four[1] = to; four[2] = length; four[3] = ragged;
      flames.put(row0, row1, row2, four, tint);
    },
    shield(matrix, hitX, hitY, since, phase) {
      rows(matrix);
      state[0] = hitX; state[1] = hitY; state[2] = since; state[3] = phase;
      shields.put(row0, row1, row2, state);
    },
    wake(x, y, z, heading, width, length) {
      four[0] = x; four[1] = y; four[2] = z; four[3] = heading;
      two[0] = width; two[1] = length;
      wakes.put(four, two);
    },
  };
}
