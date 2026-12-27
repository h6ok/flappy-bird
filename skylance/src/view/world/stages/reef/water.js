/**
 * Clear water: what lies below shows through where one looks down into it, and
 * the sky lies on it towards the horizon. At night it answers whatever touches it.
 */
import * as THREE from 'three';
import { MAX_MIRRORS, MAX_SHADOWS, createSeaWatch, seaGeometry, snapToCells } from '../../ocean.js';
import { BEAST, PULSES, REEF_HEAD, REEF_TAIL } from './light.js';
import { REEF_SKY } from './sky.js';

export function createWater(uniforms) {
  const watch = createSeaWatch();
  // `uShip` means something else to the reef: how much it notices the craft.
  const { uShip: uCraft, ...others } = watch.uniforms;
  const own = { uCraft, ...others };
  const createMaterial = (lite) => new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    defines: lite ? { SEA_LITE: '' } : {},
    transparent: true,
    premultipliedAlpha: true, // so light can be added and water laid over the floor in one go
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uTime, swell;
      varying vec3 vWorld;
      varying float vCrest;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        float far = 1.0 - smoothstep(150.0, 300.0, abs(cameraPosition.z - p.z));
        p.xz += far * 1.5 * vec2(sin(p.z * 1.7 + p.x * 0.9), sin(p.x * 2.3 + p.z * 0.6));
        float h = sin(p.z * 0.07 + p.x * 0.03 + uTime * 0.9) * 0.5 + sin(p.x * 0.12 - p.z * 0.045 - uTime * 1.1) * 0.35;
        vCrest = h * far;
        p.y += h * (0.25 + 0.75 * smoothstep(0.0, 45.0, abs(p.x))) * far * swell;
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${REEF_HEAD}
      ${REEF_SKY}
      uniform float uShipOn;
      uniform vec4 uCraft;
      uniform vec4 uMirrorAt[${MAX_MIRRORS}];
      uniform vec3 uMirrorSize[${MAX_MIRRORS}];
      uniform vec4 uShadow[${MAX_SHADOWS}];
      uniform vec4 uBeast[${BEAST}];
      varying vec3 vWorld;
      varying float vCrest;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec2 p = vWorld.xz;
        float near = 1.0 - smoothstep(50.0, 260.0, dist);
        vec4 broad = texture2D(tile, p * vec2(0.017, 0.011) + vec2(uTime * 0.005, uTime * 0.01));
        vec4 fine = texture2D(tile, p * vec2(0.073, 0.047) + vec2(-uTime * 0.018, uTime * 0.012));
        vec2 slope = (broad.rg - 0.5) * 0.42 + (fine.rg - 0.5) * 0.5;
        #ifndef SEA_LITE
          vec4 small = texture2D(tile, p * vec2(0.29, 0.21) + vec2(uTime * 0.05, -uTime * 0.04));
          slope += (small.rg - 0.5) * 0.34 * near;
        #endif
        vec3 n = normalize(vec3(slope.x * 0.62, 1.0, slope.y * 0.62));

        vec3 r = reflect(-view, n);
        r.y = abs(r.y);
        float mirror = 0.025 + 0.975 * pow(1.0 - max(dot(n, view), 0.0), 4.6);
        vec3 seen = openSky(r);
        float cover = 0.0; // foam
        float dark = 0.0;
        // What stands in the water shows in it, and has surf around its foot.
        vec3 m = reflect(-view, normalize(vec3(slope.x * 0.36, 1.0, slope.y * 0.36)));
        m.y = abs(m.y);
        #ifdef SEA_LITE
        for (int i = 0; i < 2; i++) {
        #else
        for (int i = 0; i < ${MAX_MIRRORS}; i++) {
        #endif
          vec4 at = uMirrorAt[i];
          if (at.w <= 0.0) continue;
          vec3 size = uMirrorSize[i];
          float t = (at.z + size.z - vWorld.z) / min(m.z, -0.05);
          vec3 hit = vWorld + vec3(slope.x * 0.9, 0.0, 0.0) + m * t - at.xyz;
          float blur = 0.5 + max(t, 0.0) * 0.045;
          vec2 edge = 1.0 - smoothstep(vec2(-blur), vec2(blur), abs(hit.xy) - size.xy);
          float there = edge.x * edge.y * step(0.0, t) * at.w;
          seen = mix(seen, vec3(0.24, 0.17, 0.15) * (key * 0.8 + 0.2), there * 0.85);
          mirror = max(mirror, there * 0.4);
          if (at.y - size.y < 1.0) {
            vec2 gap = max(abs(p - at.xz) - size.xz, 0.0);
            float ring = length(gap) + (fine.a - 0.5) * 3.0 + sin(uTime * 2.2) * 0.25;
            cover = max(cover, (1.0 - smoothstep(0.7, 2.4, ring)) * 0.85 * at.w);
          }
        }

        // Small crests, few in this sheltered water.
        float froth = texture2D(tile, p * vec2(0.075, 0.021) + slope * 0.1 + uTime * 0.004).b;
        cover = max(cover, smoothstep(0.62, 0.95, froth * (0.4 + 0.6 * smoothstep(0.5, 0.74, broad.a)) + vCrest * 0.14 + (fine.a - 0.5) * 0.6) * 0.5 * (0.25 + 0.75 * near) * (1.0 - 0.75 * uNight));

        // Shadows of whatever flies above.
        #ifdef SEA_LITE
        for (int i = 0; i < 3; i++) {
        #else
        for (int i = 0; i < ${MAX_SHADOWS}; i++) {
        #endif
          vec4 s = uShadow[i];
          if (s.w > 0.0) dark = max(dark, s.w * (1.0 - smoothstep(s.z * 0.3, s.z, length((p - s.xy) * vec2(1.0, 0.8)))));
        }
        vec2 craft = (p - uCraft.xz + vec2(0.0, max(uCraft.y, 0.0) * 0.95)) * vec2(1.0, 0.62);
        float height = clamp(uCraft.y / 16.0, 0.0, 1.0);
        dark = max(dark, (1.0 - smoothstep(0.5, 2.6 + height * 2.0, length(craft))) * mix(0.75, 0.4, height) * uShipOn);

        // The water itself is only a tint; far out there is too much of it to see through.
        float murk = smoothstep(70.0, 210.0, dist);
        float solid = max(1.0 - (1.0 - mirror) * (1.0 - murk), dark * 0.5);
        vec3 body = mix(shallow, deep, 0.45 + 0.4 * broad.a);
        vec3 c = seen * mirror + body * (solid - mirror) * (1.0 - dark);
        c *= 1.0 - dark * 0.5;
        float a = solid;
        c = mix(c, foam * (key * keyPower * 0.2 + fillSky * fillPower * 0.18), cover);
        a = mix(a, 1.0, cover);

        // A path of light below the sun, and one below the moon.
        vec3 calm = normalize(vec3(slope.x * 0.7, 1.0, slope.y * 0.7));
        vec3 ray = reflect(-view, calm);
        float spark = smoothstep(0.52, 0.8, fine.r * 0.6 + broad.g * 0.6);
        float day = 1.0 - smoothstep(0.35, 0.65, uNight);
        float gleam = max(dot(ray, normalize(vec3(SUN_DIR.x, 0.1, SUN_DIR.z))), 0.0) * smoothstep(8.0, 38.0, dist);
        c += sun * sunPower * (pow(gleam, 30.0) * 0.03 + pow(gleam, 190.0) * (0.06 + 0.5 * spark)) * day;
        float silver = max(dot(ray, MOON_DIR), 0.0) * smoothstep(8.0, 38.0, dist);
        c += vec3(0.62, 0.8, 1.0) * (pow(silver, 34.0) * 0.05 + pow(silver, 210.0) * (0.12 + 0.9 * spark)) * smoothstep(0.45, 0.85, uNight);

        // Plankton lights up in the crests, around the craft, and where something fell.
        float dust = texture2D(tile, p * vec2(0.47, 0.39) - slope * 0.05).b;
        float grains = smoothstep(0.45, 0.95, dust) * smoothstep(0.36, 0.7, fine.a) * 1.4;
        float wave = 0.05 + smoothstep(0.15, 0.8, vCrest) * 0.35;
        float stir = (1.0 - smoothstep(2.0, 17.0, length((p - uCraft.xz) * vec2(1.0, 0.7)))) * (1.0 - smoothstep(3.0, 13.0, uCraft.y)) * uShipOn;
        float rings = 0.0;
        for (int i = 0; i < ${PULSES}; i++) {
          vec4 pulse = uPulse[i];
          if (pulse.w <= 0.0) continue;
          float off = length(p - pulse.xy) - pulse.z;
          rings += (exp(-off * off * 0.35) + 0.35 * exp(-max(-off, 0.0) * 0.09) * step(off, 0.0)) * pulse.w;
        }
        // Around the serpent the water glows, so its body is a shadow in the light.
        float halo = 0.0;
        float body0 = 0.0;
        for (int i = 0; i < ${BEAST - 1}; i++) {
          vec4 a0 = uBeast[i];
          vec4 b0 = uBeast[i + 1];
          if (a0.w + b0.w <= 0.0) continue;
          vec2 ab = b0.xy - a0.xy;
          float k = clamp(dot(p - a0.xy, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
          vec4 at = mix(a0, b0, k);
          float off = length(p - at.xy) - at.z + (fine.a - 0.5) * 2.5;
          halo = max(halo, at.w * exp(-max(off, 0.0) * 0.13));
          body0 = max(body0, at.w * (1.0 - smoothstep(-1.5, 1.0, off)));
        }
        halo *= 1.0 - body0;
        c *= 1.0 - 0.8 * body0;
        a = mix(a, 1.0, body0 * 0.6);
        vec3 living = mix(vec3(0.02, 0.85, 0.72), vec3(0.16, 0.42, 1.0), smoothstep(0.4, 0.62, broad.a));
        c += living * ((wave + stir * 0.45 + rings + halo * 2.0) * (0.3 + 0.9 * grains)) * (0.06 + 0.94 * uNight) * near * 0.75;

        // Haze takes water and floor alike, so it only goes over the water's own share.
        c = mix(c, inHaze(c / max(a, 0.02), horizon, -view, dist, fogNear, fogFar) * a, step(0.02, a));
        gl_FragColor = vec4(c, a);
        ${REEF_TAIL}
      }`,
  });
  const materials = { full: createMaterial(false), lite: createMaterial(true) };
  const mesh = new THREE.Mesh(seaGeometry(), materials.full);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5; // over the solid world and the sky, below shots and explosions
  // Hidden stand-in, so both versions are compiled ahead (geometry attributes are part of a program).
  const sample = new THREE.Mesh(mesh.geometry, materials.lite);
  sample.visible = false;
  return {
    objects: [mesh, sample],
    /** @param {'full' | 'lite'} version */
    setDetail(version) {
      mesh.material = materials[version];
      sample.material = materials[version === 'full' ? 'lite' : 'full'];
    },
    update(state) {
      mesh.position.z = snapToCells(state.player.z);
      watch.update(state);
    },
    dispose() {
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
