/**
 * The sea: a faceted swell that is fixed to the world, so it streams past at the
 * ship's speed, with foam, sun glitter, the ship's shadow and wake, and mirrored
 * obstacles computed in the shader.
 */
import * as THREE from 'three';
import { KEY, LOW_SKY, glslVec3 } from './atmosphere.js';

const CELL = 5; // metres per row; the mesh follows the ship in steps of this
const NEAR_ROWS = 62;
export const MAX_MIRRORS = 6;
export const MAX_SHADOWS = 7;
/** The light version looks at the nearest obstacles and shadows only, and saves texture reads. */
const DETAIL = { full: { mirrors: MAX_MIRRORS, shadows: MAX_SHADOWS }, lite: { mirrors: 2, shadows: 3 } };

/** Fine rows near the camera, wide flat ones out to the horizon. */
export function seaGeometry() {
  const xs = [];
  for (let x = 0; x < 60; x += 5) xs.push(x);
  for (let x = 60, w = 7; x < 900; x += w, w *= 1.28) xs.push(x);
  xs.push(950);
  const columns = [...xs.slice(1).reverse().map((x) => -x), ...xs];
  const rows = [];
  for (let i = -6; i < NEAR_ROWS; i += 1) rows.push(-i * CELL);
  for (let z = NEAR_ROWS * CELL, w = 15; z < 900; z += w, w *= 1.4) rows.push(-z);
  rows.push(-960);
  // Behind the camera too: the title screen looks back.
  for (let z = 40, w = 14; z < 900; z += w, w *= 1.4) rows.unshift(z);
  rows.unshift(960);

  const positions = [];
  const index = [];
  rows.forEach((z, r) => columns.forEach((x, c) => {
    positions.push(x, 0, z);
    if (!r || !c) return;
    const i = r * columns.length + c;
    const [a, b, d, e] = [i - columns.length - 1, i - columns.length, i - 1, i];
    // Alternate the diagonal so facets do not line up.
    if ((r + c) % 2) index.push(a, b, d, b, e, d);
    else index.push(a, b, e, a, e, d);
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Tells a water shader what stands in the water, what flies over it and where the craft is. */
export function createSeaWatch() {
  const own = {
    // Mirrored boxes: centre + visibility, half extents.
    uMirrorAt: { value: Array.from({ length: MAX_MIRRORS }, () => new THREE.Vector4()) },
    uMirrorSize: { value: Array.from({ length: MAX_MIRRORS }, () => new THREE.Vector3()) },
    // Round shadows: x, z, radius, darkness.
    uShadow: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Vector4()) },
    uShip: { value: new THREE.Vector4() }, // x, y, z, bank
    uShipOn: { value: 1 },
  };
  return {
    uniforms: own,
    update(state) {
      const p = state.player;
      own.uShip.value.set(p.x, p.y, p.z, p.yaw * 1.4);
      own.uShipOn.value = state.status === 'over' ? 0 : 1;
      const { obstacles, enemies } = state;
      for (let i = 0; i < MAX_MIRRORS; i += 1) {
        const o = obstacles[i];
        const at = own.uMirrorAt.value[i];
        if (!o) at.w = 0;
        else {
          at.set(o.x, o.y, o.z, 1 - THREE.MathUtils.smoothstep(p.z - o.z, 160, 215));
          own.uMirrorSize.value[i].set(o.hw, o.hh, o.hd);
        }
      }
      // Enemies ahead cast round shadows, softer the higher they fly.
      let used = 0;
      for (let i = 0; i < enemies.length && used < MAX_SHADOWS; i += 1) {
        const e = enemies[i];
        const range = p.z - e.z;
        if (range > 130 || range < -10) continue;
        own.uShadow.value[used].set(e.x, e.z - e.y * 0.5, e.radius * (1.1 + e.y * 0.03), 0.62 * (1 - range / 150));
        used += 1;
      }
      for (; used < MAX_SHADOWS; used += 1) own.uShadow.value[used].w = 0;
    },
  };
}

/** The sea follows the craft in steps that leave its facets where they are. */
export const snapToCells = (z) => Math.round(z / CELL / 2) * CELL * 2;

export function createOcean({ uniforms }, tile) {
  const watch = createSeaWatch();
  const own = { tile: { value: tile }, ...watch.uniforms };
  const createMaterial = ({ mirrors, shadows }, lite) => new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    defines: lite ? { SEA_LITE: '' } : {},
    vertexShader: /* glsl */ `
      uniform float uTime, swell;
      varying vec3 vWorld;
      varying float vCrest;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        float far = 1.0 - smoothstep(150.0, 300.0, abs(cameraPosition.z - p.z));
        // Break the grid up so the facets look hand cut.
        p.xz += far * 1.5 * vec2(sin(p.z * 1.7 + p.x * 0.9), sin(p.x * 2.3 + p.z * 0.6));
        float h = sin(p.z * 0.085 + p.x * 0.035 + uTime * 1.1) * 0.46
                + sin(p.x * 0.16 - p.z * 0.05 - uTime * 1.4) * 0.3
                + sin(p.x * 0.31 + p.z * 0.37 + uTime * 1.9) * 0.24;
        vCrest = h * far;
        p.y += (h * smoothstep(-6.0, 45.0, abs(p.x)) * 0.9 + h * 0.35) * far * swell;
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uMood, fogNear, fogFar, sunPower, uShipOn;
      uniform vec3 horizon, zenith, sun, key, deep, shallow, foam;
      uniform sampler2D tile;
      uniform vec4 uMirrorAt[${MAX_MIRRORS}];
      uniform vec3 uMirrorSize[${MAX_MIRRORS}];
      uniform vec4 uShadow[${MAX_SHADOWS}];
      uniform vec4 uShip;
      varying vec3 vWorld;
      varying float vCrest;
      ${LOW_SKY}
      const vec3 KEY_DIR = ${glslVec3(KEY)};

      // Soft planform of the ship, wider when it banks flat and higher up.
      float shipShadow(vec2 p) {
        float height = max(uShip.y, 0.0);
        // The light sits high behind the ship, so the shadow runs ahead of it into view.
        vec2 d = p - uShip.xz + vec2(0.0, height * 0.95);
        float span = 3.2 * max(abs(cos(uShip.w)), 0.3);
        float soft = 0.35 + height * 0.1;
        float body = 1.0 - smoothstep(0.55 - soft, 0.55 + soft, length(d * vec2(1.0, 0.27)));
        float sweep = abs(d.y - 0.7 - abs(d.x) * 0.35);
        float wing = (1.0 - smoothstep(0.7 - soft * 0.6, 0.7 + soft, sweep))
                   * (1.0 - smoothstep(span - soft, span + soft, abs(d.x)));
        return max(body, wing) * mix(0.8, 0.45, clamp(height / 16.0, 0.0, 1.0));
      }

      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec3 facet = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (facet.y < 0.0) facet = -facet;
        float near = 1.0 - smoothstep(40.0, 260.0, dist);

        vec2 p = vWorld.xz;
        vec4 broad = texture2D(tile, p * vec2(0.021, 0.013) + vec2(uTime * 0.006, uTime * 0.012));
        vec4 fine = texture2D(tile, p * vec2(0.083, 0.052) + vec2(-uTime * 0.021, uTime * 0.013));
        vec2 slope = (broad.rg - 0.5) * 0.5 + (fine.rg - 0.5) * 0.55;
        vec3 n = normalize(vec3(facet.x * 1.1 * near + slope.x * 0.5, 1.0, facet.z * 1.1 * near + slope.y * 0.5));

        // Body colour: deep water, turquoise shoals and lit crests.
        float shoal = smoothstep(0.42, 0.78, broad.a + 0.14 * smoothstep(18.0, 70.0, abs(p.x)));
        vec3 c = mix(deep, shallow, shoal * 0.62 + smoothstep(0.1, 0.9, vCrest) * 0.3);
        c *= 0.72 + 0.9 * max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), facet, 1.6)), normalize(vec3(-0.75, 0.5, 0.35))), 0.0);

        float shade = 0.0;

        // Sky reflection.
        vec3 r = reflect(-view, n);
        r.y = abs(r.y);
        float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, view), 0.0), 4.0);
        vec3 mirrored = mix(lowSky(horizon, r), zenith, smoothstep(0.06, 0.6, r.y));

        // Obstacles reflect as boxes: follow the mirrored ray to their front face. Only the
        // ripples bend it, not the facets, whose borders would tear the image apart.
        vec3 m = reflect(-view, normalize(vec3(slope.x * 0.42, 1.0, slope.y * 0.42)));
        m.y = abs(m.y);
        for (int i = 0; i < ${mirrors}; i++) {
          vec4 at = uMirrorAt[i];
          if (at.w <= 0.0) continue;
          vec3 size = uMirrorSize[i];
          float t = (at.z + size.z - vWorld.z) / min(m.z, -0.05);
          vec3 hit = vWorld + vec3(slope.x * 0.9, 0.0, 0.0) + m * t - at.xyz;
          float blur = 0.5 + max(t, 0.0) * 0.045;
          vec2 edge = 1.0 - smoothstep(vec2(-blur), vec2(blur), abs(hit.xy) - size.xy);
          float seen = edge.x * edge.y * step(0.0, t) * at.w;
          mirrored = mix(mirrored, vec3(0.28, 0.2, 0.17) * (key * 0.8 + 0.2), seen * 0.8);
          fresnel = max(fresnel, seen * 0.42);
          // The same box blocks the key light: a long soft shadow.
          vec3 inv = 1.0 / KEY_DIR;
          vec3 mid = (at.xyz - vWorld) * inv;
          vec3 ext = abs(size * inv);
          float enter = max(max(mid.x - ext.x, mid.y - ext.y), mid.z - ext.z);
          float leave = min(min(mid.x + ext.x, mid.y + ext.y), mid.z + ext.z);
          // The further from its edge the light was stopped, the wider the penumbra.
          float first = max(enter, 0.0);
          float soft = 0.8 + first * 0.16;
          float shut = smoothstep(-soft * 0.4, soft * 1.8, leave - first) * (1.0 - smoothstep(14.0, 52.0, first));
          shade = max(shade, shut * 0.6 * at.w);
          // Surf around the foot of anything that stands in the water.
          if (at.y - size.y < 1.0) {
            vec2 gap = max(abs(p - at.xz) - size.xz, 0.0);
            float ring = length(gap) + (fine.a - 0.5) * 3.0 + sin(uTime * 2.2) * 0.25;
            c = mix(c, foam, (1.0 - smoothstep(0.7, 2.6, ring)) * 0.85 * at.w);
          }
        }
        c = mix(c, mirrored, fresnel * 0.86);

        // Whitecap lace, drawn out along the direction of flight.
        #ifdef SEA_LITE
          float wind = smoothstep(0.5, 0.74, broad.a + uMood * 0.08) * 0.8;
        #else
          float wind = smoothstep(0.5, 0.74, texture2D(tile, p * vec2(0.0061, 0.0037) + 0.2).a + uMood * 0.08);
        #endif
        float froth = texture2D(tile, p * vec2(0.075, 0.021) + vec2(broad.r, broad.g) * 0.12 + uTime * 0.004).b;
        float lace = smoothstep(0.5, 0.9, froth * (0.35 + 0.75 * wind) + vCrest * 0.2 + (fine.a - 0.5) * 0.7);
        c = mix(c, foam * (0.7 + 0.3 * near), lace * (0.12 + 0.68 * wind) * (0.3 + 0.7 * near));

        // Glitter: a sheen below the sun broken into sparks.
        vec3 calm = normalize(vec3(facet.x * 0.45 * near + slope.x * 0.5, 1.0, facet.z * 0.45 * near + slope.y * 0.5));
        float gleam = max(dot(reflect(-view, calm), SUN_DIR), 0.0) * smoothstep(8.0, 38.0, dist);
        float spark = smoothstep(0.52, 0.8, fine.r * 0.6 + broad.g * 0.6);
        c += sun * sunPower * (pow(gleam, 26.0) * 0.014 + pow(gleam, 160.0) * (0.05 + 0.5 * spark));

        // Shadows and wake.
        shade = max(shade, shipShadow(p) * uShipOn);
        for (int i = 0; i < ${shadows}; i++) {
          vec4 s = uShadow[i];
          if (s.w > 0.0) shade = max(shade, s.w * (1.0 - smoothstep(s.z * 0.3, s.z, length((p - s.xy) * vec2(1.0, 0.8)))));
        }
        c *= 1.0 - shade * 0.78;
        float low = (1.0 - smoothstep(2.0, 6.0, uShip.y)) * uShipOn;
        if (low > 0.0) {
          vec2 d = p - uShip.xz;
          float behind = d.y - 1.0;
          // Spray thrown up by the draught: starts under the wings, spreads behind.
          float arm = abs(abs(d.x) - 0.5 - max(behind, 0.0) * 0.3) + (froth - 0.5) * 0.9 + (fine.a - 0.5) * 1.4;
          float wake = (1.0 - smoothstep(0.0, 0.7, arm)) * smoothstep(-2.0, 3.0, behind);
          c = mix(c, foam, wake * low * 0.6);
        }

        c = inHaze(c, horizon, -view, dist, fogNear, fogFar);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const materials = { full: createMaterial(DETAIL.full, false), lite: createMaterial(DETAIL.lite, true) };
  const mesh = new THREE.Mesh(seaGeometry(), materials.full);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7; // hidden by scenery wherever possible, before the sky

  return {
    object: mesh,
    /** Hidden stand-in, so both versions are compiled at start-up (geometry attributes are part of a program). */
    sample: new THREE.Mesh(mesh.geometry, materials.lite),
    dispose() {
      for (const material of Object.values(materials)) material.dispose();
    },
    /** @param {'full' | 'lite'} version */
    setDetail(version) {
      mesh.material = materials[version];
    },
    update(state) {
      mesh.position.z = snapToCells(state.player.z);
      watch.update(state);
    },
  };
}
